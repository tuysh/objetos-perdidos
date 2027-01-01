import { Players, RunService, Workspace } from '@rbxts/services';
import * as Foley from 'common/client/Foley';
import * as Sfx from 'common/shared/Sfx';
import { ROAD } from 'game/shared/Config';
import type { Shared } from 'game/shared/road/Journey';
import { stopAt, stopFrame, type StopSample } from 'game/shared/road/Stop';
import { AvatarJoints } from './AvatarJoints';

export class PassengerPose extends AvatarJoints {
  private joint(name: string, rotation: CFrame, classic: boolean) {
    const motor = this.bones.get(name);
    if (!motor) return;
    // Los ejes locales de los motores R6 no coinciden con los del cuerpo.
    if (!classic) {
      motor.Transform = rotation;
      return;
    }
    const axes = motor.C0.Rotation;
    motor.Transform = axes.Inverse().mul(rotation).mul(axes);
  }

  apply({ origin, angle }: StopSample) {
    const root = this.avatar.FindFirstChild('HumanoidRootPart');
    const body = this.avatar.FindFirstChildOfClass('Humanoid');
    if (!root?.IsA('BasePart') || !body || body.Health <= 0) return;
    const classic = body.RigType === Enum.HumanoidRigType.R6;
    const base = this.bones.get('Root') ?? this.bones.get('RootJoint');
    if (!base) return;
    // Compensar la actualización discreta del servidor con la misma curva continua.
    const height = classic ? 3 : body.HipHeight + root.Size.Y / 2;
    const lift = (height - 3) * math.clamp((origin.Y - 0.6) / 2.4, 0, 1);
    // El orden ZYX de Blender corresponde a X, Z, Y al pasar al mundo de Roblox.
    // En R6 la cintura mueve el torso entero y las caderas compensan ese giro.
    const waist = CFrame.Angles(angle(6), angle(32), 0);
    const hips = new CFrame(origin.Position.add(new Vector3(0, lift, 0)))
      .mul(CFrame.Angles(angle(3), 0, angle(5)))
      .mul(origin.Rotation);
    const pelvis = classic ? hips.mul(waist) : hips;
    base.Transform = root.CFrame.mul(base.C0).ToObjectSpace(pelvis.mul(base.C0));
    this.joint('Waist', waist, false);
    this.joint('Neck', CFrame.Angles(angle(7), angle(8), 0), classic);
    for (const side of ['Left', 'Right']) {
      const i = side === 'Left' ? 9 : 16;
      const thigh = CFrame.Angles(angle(i), 0, angle(side === 'Left' ? 33 : 34));
      const shoulder = CFrame.Angles(angle(i + 3), 0, angle(i + 4));
      this.joint(side + (classic ? ' Hip' : 'Hip'), classic ? waist.Inverse().mul(thigh) : thigh, classic);
      this.joint(side + (classic ? ' Shoulder' : 'Shoulder'), shoulder, classic);
      this.joint(side + 'Knee', CFrame.Angles(angle(i + 1), 0, 0), false);
      this.joint(side + 'Ankle', CFrame.Angles(angle(i + 2), 0, 0), false);
      this.joint(side + 'Elbow', CFrame.Angles(angle(i + 5), 0, 0), false);
      this.joint(side + 'Wrist', CFrame.Angles(angle(i + 6), 0, 0), false);
    }
  }
}

// La pasada alcanza su máximo al cruzar el capó, en el mismo reloj del golpe.
// No arrancar de cero si el modelo se replica tarde (no está en el anexo).
const PASS_PEAK = 3.36;
const LATE_FRAMES = 12;

export class PassengerScene {
  private passStart?: number;
  private pose?: PassengerPose;
  private take?: StopSample;

  start() {
    return RunService.PreSimulation.Connect(() => {
      if (this.take) this.pose?.apply(this.take);
    });
  }

  update(world: Instance | undefined, shared: Shared, crossing?: StopSample) {
    const passenger = shared.passenger;
    if (!passenger && !this.take) return;
    const player =
      passenger?.id === Players.LocalPlayer.UserId
        ? Players.LocalPlayer
        : passenger
          ? Players.GetPlayerByUserId(passenger.id)
          : undefined;
    if (this.pose?.avatar !== player?.Character) {
      this.pose?.release();
      this.pose = player?.Character ? new PassengerPose(player.Character) : undefined;
    }
    this.take = passenger
      ? (crossing ??
        stopAt(passenger.start === undefined ? 0 : stopFrame(passenger.start, Workspace.GetServerTimeNow())))
      : undefined;
    if (this.take && passenger?.start !== undefined) {
      const vehicle = world?.FindFirstChild('PassingSedan');
      if (!vehicle?.IsA('Model')) return;
      vehicle.PivotTo(this.take.vehicle);
      const frame = this.take.frame;
      if (this.passStart !== passenger.start && frame < LATE_FRAMES && vehicle.PrimaryPart && Foley.ready()) {
        this.passStart = passenger.start;
        Sfx.at(vehicle.PrimaryPart, 'foley.bus', {
          speed: (PASS_PEAK * ROAD.stop.fps) / (ROAD.stop.hit - frame),
          volume: 0.32,
          minDistance: 17,
          maxDistance: 145,
        });
      }
    }
  }
}
