import { Players, RunService, Workspace } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import { hinge, ring } from 'game/shared/appearances/road/Sedan';
import { ROAD } from 'game/shared/Config';
import { carFrame, type Driver, type Shared } from 'game/shared/road/Journey';
import { DriverPose, performanceAt, smooth, type Take } from './DriverPose';

const c = ROAD.car;

class MovingParts {
  private readonly parts = new Map<BasePart, CFrame>();
  private added?: RBXScriptConnection;
  private parent?: Instance;

  release() {
    this.added?.Disconnect();
    this.parent = undefined;
    this.parts.clear();
  }

  move(parent: Instance | undefined, home: CFrame, cf: CFrame) {
    if (parent !== this.parent) {
      this.release();
      this.parent = parent;
      if (!parent) return;
      const add = (part: Instance) => {
        if (part.IsA('BasePart')) this.parts.set(part, home.ToObjectSpace(part.CFrame));
      };
      this.added = parent.ChildAdded.Connect(add);
      for (const part of parent.GetChildren()) add(part);
    }
    for (const [part, offset] of this.parts) if (part.Parent) part.CFrame = cf.mul(offset);
  }
}

export class DriverScene {
  private driver?: Driver;
  private pose?: DriverPose;
  private take?: Take;
  private readonly door = new MovingParts();
  private readonly keys = new MovingParts();
  private previous?: CFrame;
  private angle = 0;
  private last = 0;

  start() {
    // Después de la marcha del Animator y antes de que Roblox aplique Motor6D.
    RunService.PreSimulation.Connect(() => {
      if (this.driver && this.take) this.pose?.apply(this.driver, this.take);
    });
  }

  private shell?: Instance;
  private opened = false;

  private body(car: Instance, opened: boolean) {
    const shell = car.FindFirstChild('OpenBody');
    if (shell && (shell !== this.shell || opened !== this.opened)) {
      this.shell = shell;
      this.opened = opened;
      for (const part of shell.GetDescendants()) {
        if (!part.IsA('BasePart')) continue;
        part.Transparency = opened ? (part.GetAttribute('OpenAlpha') as number) : 1;
        part.CastShadow = opened;
      }
      const fbx = car.FindFirstChild('FBX');
      for (const name of ['Cuerpo_001', 'Cristal_001']) {
        const part = fbx?.FindFirstChild(name);
        if (part?.IsA('BasePart')) part.LocalTransparencyModifier = opened ? 1 : 0;
      }
    }
    return shell ?? car;
  }

  private lights(car: Instance, f: number) {
    const lit = f >= c.lights && f < c.dark;
    const crank = (f >= c.crank && f < 384) || (f >= 391 && f < c.failed);
    for (const name of ['Dome', 'Piloto.002', 'Piloto.003', 'Tablero']) {
      const part = car.FindFirstChild(name, true);
      const lamp = part?.FindFirstChildOfClass('PointLight');
      if (!lamp || !part?.IsA('BasePart')) continue;
      if (name === 'Tablero') lamp.Brightness = crank ? 1.4 + 0.85 * math.sin(1.7 * f) : 0;
      else {
        lamp.Brightness = lit ? 4 : 0;
        part.Material = lit ? Enum.Material.Neon : Enum.Material.SmoothPlastic;
      }
    }
  }

  private props(world: Instance, take?: Take) {
    const car = world.FindFirstChild('Wake')?.FindFirstChild('Car');
    if (car) {
      this.door.move(
        this.body(car, math.abs(take?.door ?? 0) > 0.001).FindFirstChild('DriverDoor'),
        hinge,
        hinge.mul(CFrame.Angles(0, take?.door ?? 0, 0)),
      );
      this.lights(car, take?.frame ?? 0);
    }
    this.keys.move(world.FindFirstChild('Sun'), ring, take?.key ?? ring);
  }

  update(world: Instance, shared: Shared) {
    const driver = shared.driver;
    if (!driver && !this.driver) return;
    const f = driver && carFrame(driver, Workspace.GetServerTimeNow());
    this.take = f === undefined ? undefined : performanceAt(f);
    const isDriver = driver?.id === Players.LocalPlayer.UserId;
    const avatar = isDriver
      ? Players.LocalPlayer.Character
      : driver
        ? Players.GetPlayerByUserId(driver.id)?.Character
        : undefined;
    if (this.pose?.avatar !== avatar) {
      this.pose?.release();
      this.pose = avatar ? new DriverPose(avatar) : undefined;
    }
    this.props(world, this.take);
    if (!driver) {
      this.shell = undefined;
      this.door.release();
      this.keys.release();
    }
    if (isDriver && f !== undefined) {
      for (const event of [c.lights, c.dark])
        if (this.last < event && event <= f && f - event < 5) Sfx.play('switch');
    }
    this.last = f ?? 0;
    this.driver = driver;
    return isDriver ? this.take : undefined;
  }

  view(cam: Camera, take?: Take) {
    if (!take) {
      if (this.previous) {
        cam.FieldOfView = this.angle;
        cam.CameraType = Enum.CameraType.Custom;
        this.previous = undefined;
      }
      return;
    }
    if (!this.previous) {
      this.previous = cam.CFrame;
      this.angle = cam.FieldOfView;
    }
    const enter = smooth((take.frame - 1) / 11);
    const leave = smooth((c.end - take.frame) / 14);
    const aspect = math.clamp(cam.ViewportSize.X / math.max(1, cam.ViewportSize.Y), 0.65, 16 / 9);
    const vertical = math.deg(2 * math.atan(18 / 19.7 / aspect));
    cam.CameraType = Enum.CameraType.Scriptable;
    cam.FieldOfView = this.angle + (vertical - this.angle) * enter * leave;
    cam.CFrame = this.previous.Lerp(take.eyes, enter);
    cam.Focus = cam.CFrame.mul(new CFrame(0, 0, -2.5));
  }
}
