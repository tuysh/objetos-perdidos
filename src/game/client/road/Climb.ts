import { GuiService, Players, RunService, VRService, Workspace } from '@rbxts/services';
import * as Foley from 'common/client/Foley';
import * as Sfx from 'common/shared/Sfx';
import { Fracture } from 'game/shared/appearances/road/Fracture';
import { ROAD } from 'game/shared/Config';
import { catchHeight, climbPosition, gripTime, ladder, smooth } from 'game/shared/road/Ascent';
import type { Ascent, Shared } from 'game/shared/road/Journey';
import { point } from 'game/shared/road/Route';
import { ascent } from './baked/Ascent';
import { DriverPose } from './DriverPose';

const frames: number[][] = [];

function frameAt(a: Ascent, height: number, now: number) {
  if (a.phase === 'drop') return 56;
  if (a.phase === 'crest') return 202 + 180 * math.clamp((now - a.at) / ROAD.crest, 0, 1);
  if (a.phase === 'pull') {
    const t = now - a.at - ROAD.gripInterval;
    if (t < 0) return 140 + 12 * smooth(1 + t / ROAD.gripInterval);
    return 153 + 48 * math.clamp(t / ROAD.pull, 0, 1);
  }
  if (a.phase === 'hang') {
    const t = gripTime(a, now);
    if (t < 0) return 26 + 29 * math.clamp(1 + t / ROAD.slip, 0, 1);
    return 56 + 12 * math.max(0, a.grips - 1 + smooth((now - a.at) / ROAD.gripInterval));
  }
  // Un ciclo recorre exactamente dos peldaños. Parar conserva el apoyo.
  const steps = (height - catchHeight) / ROAD.rung;
  return 1 + 12 * (steps - 2 * math.floor(steps / 2));
}

export function sampleClimb(a: Ascent, now: number) {
  if (frames.isEmpty())
    for (const line of ascent.split('\n')) frames.push(line.split(' ').map((v) => tonumber(v)!));
  const origin = climbPosition(a, now);
  const height = origin.Y - ladder.Y;
  const f = frameAt(a, height, now) - 1;
  const i = math.floor(f);
  const following = frames[math.min(i + 1, frames.size() - 1)];
  const v = frames[i].map((n, j) => n + (following[j] - n) * (f - i));
  const strain = a.phase === 'hang' ? smooth(gripTime(a, now) * 4) : 0;
  const breath = strain * (0.037 * math.sin(now * 6) + 0.012 * math.sin(now * 27));
  const eyes = new CFrame(origin.add(point(v[0], v[1], v[2] + breath)))
    .mul(CFrame.Angles(0, v[5], 0))
    .mul(CFrame.Angles(0, 0, v[4] + breath * 0.42))
    .mul(CFrame.Angles(v[3] + breath * 0.6, 0, 0));
  const limb = (j: number) => ({
    palm: new CFrame(origin.add(point(v[j], v[j + 1], v[j + 2]))),
    arm: v[j + 3],
    elbow: v[j + 4],
    hip: v[j + 5],
    knee: v[j + 6],
  });
  const finish = a.phase === 'crest' ? smooth(((now - a.at) / ROAD.crest - 0.78) / 0.22) : 0;
  return {
    finish,
    falling: a.phase === 'drop',
    eyes,
    origin,
    height,
    left: limb(10),
    right: limb(17),
    bob: v[6] + breath,
    lean: v[7],
    bank: -v[8],
    turn: v[9],
    pitch: v[3],
  };
}
export type ClimbTake = ReturnType<typeof sampleClimb>;

export class Climb {
  private readonly actors = new Map<string, { pose: DriverPose; take: ClimbTake }>();
  private readonly fracture = new Fracture();
  private angle?: number;
  private step?: number;
  private brokenAt?: number;
  private grips = 0;

  start() {
    RunService.PreSimulation.Connect(() => {
      for (const [, actor] of this.actors) actor.pose.climb(actor.take);
    });
  }

  update(world: Instance, shared: Shared) {
    const now = Workspace.GetServerTimeNow();
    for (const [id, actor] of this.actors) {
      if (shared.climbers[id] && actor.pose.avatar.Parent) continue;
      actor.pose.release();
      this.actors.delete(id);
    }
    const key = tostring(Players.LocalPlayer.UserId);
    for (const [id, a] of pairs(shared.climbers)) {
      if (!a) continue;
      const avatar =
        id === key ? Players.LocalPlayer.Character : Players.GetPlayerByUserId(tonumber(id)!)?.Character;
      let actor = this.actors.get(id);
      if (actor && actor.pose.avatar !== avatar) {
        actor.pose.release();
        this.actors.delete(id);
        actor = undefined;
      }
      if (!avatar) continue;
      const take = sampleClimb(a, now);
      if (actor) actor.take = take;
      else this.actors.set(id, { pose: new DriverPose(avatar), take });
    }
    const a = shared.climbers[key];
    const take = this.actors.get(key)?.take;
    const broke = a?.brokenAt;
    const section = broke !== undefined ? world.FindFirstChild('Wall')?.FindFirstChild('Ladder') : undefined;
    this.fracture.update(section, now - (broke ?? now));
    const step =
      a?.phase === 'climb' && take ? math.floor((take.height - catchHeight) / ROAD.rung) : undefined;
    if (step !== undefined && this.step !== undefined && step !== this.step)
      Sfx.play(Foley.sound('foley.wood', 'step.wood'), { volume: 0.16, speed: 0.86, vary: 0.12 });
    // Los apoyos de las manos solo se oyen cuando los acepta el servidor.
    if (a && broke !== undefined && this.brokenAt !== broke && now - broke < ROAD.slip) {
      Sfx.play(Foley.sound('foley.strain', 'door.open'), { volume: 0.34, speed: 1.22 });
      if (Foley.ready()) Sfx.play('foley.knock', { volume: 0.23, speed: 0.72 });
    }
    if (a && a.grips > this.grips && this.brokenAt === broke && now - a.at < ROAD.slip) {
      Sfx.play(Foley.sound('foley.wood', 'step.wood'), { volume: 0.19, speed: 1.23, vary: 0.08 });
    }
    this.brokenAt = broke;
    this.grips = a?.grips ?? 0;
    this.step = step;
    return take;
  }

  view(cam: Camera, take?: ClimbTake) {
    if (!take) {
      if (this.angle !== undefined) {
        cam.FieldOfView = this.angle;
        cam.CameraType = Enum.CameraType.Custom;
        this.angle = undefined;
      }
      return false;
    }
    this.angle ??= cam.FieldOfView;
    cam.CameraType = Enum.CameraType.Scriptable;
    const aspect = cam.ViewportSize.X / math.max(1, cam.ViewportSize.Y);
    const wide = math.clamp(80 + (1.25 - aspect) * 43, 80, 112);
    if (!VRService.VREnabled) cam.FieldOfView = wide + (this.angle - wide) * take.finish;
    cam.CFrame =
      GuiService.ReducedMotionEnabled || VRService.VREnabled
        ? new CFrame(take.origin.add(point(0, 0.25, 1.55))).mul(
            CFrame.Angles(0.275 - 0.33 * take.finish, 0, 0),
          )
        : take.eyes;
    cam.Focus = cam.CFrame.mul(new CFrame(0, 0, -3));
    return true;
  }
}
