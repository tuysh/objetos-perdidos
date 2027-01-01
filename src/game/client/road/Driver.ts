import { GuiService, Players, RunService, VRService, Workspace } from '@rbxts/services';
import * as Foley from 'common/client/Foley';
import type { FoleyName } from 'common/shared/PaisajeAtlas';
import * as Sfx from 'common/shared/Sfx';
import { hinge, ring } from 'game/shared/appearances/road/Sedan';
import { ROAD } from 'game/shared/Config';
import { carFrame, type Driver, type Shared } from 'game/shared/road/Journey';
import { point } from 'game/shared/road/Route';
import { DriverPose, driverTake, performanceAt, smooth, type Take } from './DriverPose';

const c = ROAD.car;
// Óptica de Mirada y acercamiento al detalle en milímetros (no está en el anexo).
const LENS = 19.7;
const DETAIL = 24;
const EXIT_FRAMES = 14;

// Contactos del montaje de El último intento, a 24 Hz (no está en el anexo).
const SECOND_CRANK = 391;
const DOOR = point(3.29, 25.9, 1.95);
const DASH = point(5.94, 25.15, 2.52);
const HOOD = point(6, 28, 2);
const CUES: [number, Vector3, FoleyName, string, number, number][] = [
  [19, DOOR, 'foley.handle', 'switch', 0.31, 1],
  [c.seated, DASH, 'foley.quilt', 'bandage', 0.13, 1.22],
  [93, DOOR, 'foley.shut', 'hammer', 0.42, 0.9],
  [c.grip, DASH, 'foley.keys', 'ui.coin', 0.3, 1],
  [299, DASH, 'foley.latch', 'switch', 0.26, 1.18],
  [c.crank, HOOD, 'foley.crank', 'lamp.buzz', 0.36, 0.91],
  [SECOND_CRANK, HOOD, 'foley.stall', 'lamp.buzz', 0.33, 0.89],
  [449, DOOR, 'foley.handle', 'switch', 0.29, 0.94],
  [531, DOOR, 'foley.shut', 'hammer', 0.4, 1],
];

class MovingParts {
  private readonly parts = new Map<BasePart, CFrame>();
  private added?: RBXScriptConnection;
  private parent?: Instance;
  private current?: CFrame;

  release() {
    this.added?.Disconnect();
    this.parent = undefined;
    this.current = undefined;
    this.parts.clear();
  }

  move(parent: Instance | undefined, home: CFrame, cf: CFrame) {
    if (parent !== this.parent) {
      this.release();
      this.parent = parent;
      if (!parent) return;
      const add = (part: Instance) => {
        if (!part.IsA('BasePart')) return;
        const offset = home.ToObjectSpace(part.CFrame);
        this.parts.set(part, offset);
        if (this.current) part.CFrame = this.current.mul(offset);
      };
      this.added = parent.ChildAdded.Connect(add);
      for (const part of parent.GetChildren()) add(part);
    }
    if (this.current === cf) return;
    this.current = cf;
    for (const [part, offset] of this.parts) if (part.Parent) part.CFrame = cf.mul(offset);
  }
}

export class DriverScene {
  private driver?: Driver;
  private pose?: DriverPose;
  private take?: Take;
  private readonly door = new MovingParts();
  private readonly keys = new MovingParts();
  private inLock?: CFrame;
  private previous?: CFrame;
  private eyeHeight = 0;
  private angle = 0;
  private last = 0;

  start() {
    // Después de la marcha del Animator y antes de que Roblox aplique Motor6D.
    return RunService.PreSimulation.Connect(() => {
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
    const crank = (f >= c.crank && f < 384) || (f >= SECOND_CRANK && f < c.failed);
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
  }

  update(world: Instance, shared: Shared) {
    const driver = shared.driver;
    // También al llegar tarde, antes de que se replique el modelo del llavero.
    if (shared.engine) this.inLock ??= performanceAt(c.wheel).key;
    if (!driver && this.inLock) this.keys.move(world.FindFirstChild('Sun'), ring, this.inLock);
    if (!driver && !this.driver) return;
    const f = driver && carFrame(driver, Workspace.GetServerTimeNow());
    const isDriver = driver?.id === Players.LocalPlayer.UserId;
    const reduced = isDriver && (GuiService.ReducedMotionEnabled || VRService.VREnabled);
    this.take = driver && f !== undefined ? driverTake(f, driver, reduced) : undefined;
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
    if (driver && this.take) {
      const parked = driver.inserted && driver.phase === 'car' && this.inLock;
      this.keys.move(world.FindFirstChild('Sun'), ring, parked || this.take.key);
    } else {
      this.shell = undefined;
      this.door.release();
      if (!this.inLock) {
        this.keys.move(world.FindFirstChild('Sun'), ring, ring);
        this.keys.release();
      }
    }
    if (driver && f !== undefined) {
      // Quien se une tarde no debe oír de golpe todos los gestos anteriores.
      for (const [event, source, name, fallback, volume, speed] of CUES) {
        if (driver.inserted && event >= c.grip && event <= c.dark) continue;
        if (this.last < event && event <= f && f - event < 5) {
          // El zumbido sintético de respaldo tiene más energía que el arranque real.
          const gain = fallback === 'lamp.buzz' && !Foley.ready() ? 0.25 : 1;
          Sfx.at(source, Foley.sound(name, fallback), { volume: volume * gain, speed, maxDistance: 54 });
        }
      }
      if (!driver.inserted)
        for (const event of [c.lights, c.dark])
          if (this.last < event && event <= f && f - event < 5)
            Sfx.at(DASH, 'switch', { volume: 0.34, maxDistance: 19 });
    }
    this.last = f ?? 0;
    this.driver = driver;
    return isDriver ? this.take : undefined;
  }

  view(cam: Camera, root: BasePart, take?: Take) {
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
      this.eyeHeight = cam.CFrame.Y - root.Position.Y;
    }
    const enter = smooth((take.frame - 1) / 11);
    const leave = smooth((c.end - take.frame) / EXIT_FRAMES);
    // Conservar las dos manos en el segundo intento incluso a 2:5.
    // El límite inferior deja la óptica por debajo de 120 grados (no está en el anexo).
    const aspect = math.clamp(cam.ViewportSize.X / math.max(1, cam.ViewportSize.Y), 0.54, 16 / 9);
    const lens = LENS + (DETAIL - LENS) * take.attention;
    const vertical = math.deg(2 * math.atan(18 / lens / aspect));
    cam.CameraType = Enum.CameraType.Scriptable;
    cam.FieldOfView = this.angle + (vertical - this.angle) * enter * leave;
    const view = this.previous.Lerp(take.eyes, enter);
    // Al cerrar la puerta, devolver la mirada a la altura con la que se subió.
    const settle = (root.Position.Y + this.eyeHeight - view.Y) * (1 - leave);
    cam.CFrame = view.add(new Vector3(0, settle, 0));
    const distance = take.key.Position.sub(cam.CFrame.Position).Magnitude;
    cam.Focus = cam.CFrame.mul(new CFrame(0, 0, -2.5 - (distance - 2.5) * take.attention));
  }
}
