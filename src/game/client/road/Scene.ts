import { Lighting, Players, TweenService, Workspace } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import { Colors } from 'common/shared/Theme';
import { Sky } from 'game/shared/appearances/road/Sky';
import { ROAD } from 'game/shared/Config';
import { pursuit, type Effect, type Personal } from 'game/shared/road/Journey';
import { distance, point, roomOffset, stageAt, type Stage } from 'game/shared/road/Route';

import { Detail } from './Detail';
import { Lens } from './Lens';
import { Mirage } from './Mirage';
import { Reflection } from './Reflection';
import { installDaylight } from './Resources';

export class Scene {
  private readonly reflection = new Reflection();
  private readonly detail = new Detail();
  private readonly sky = new Sky();
  private readonly mirage = new Mirage();
  private readonly blur = new Instance('BlurEffect');
  private stage?: Stage;
  private next = 0;
  readonly lens = new Lens();
  private hiding?: Model;
  private added?: RBXScriptConnection;
  private readonly hidden = new Map<BasePart, number>();
  private boat?: { mark: Model; home: CFrame };
  private world?: Instance;
  private nextClack = 0;
  private readonly blades = new Map<BasePart, CFrame>();

  start() {
    Players.LocalPlayer.CameraMode = Enum.CameraMode.LockFirstPerson;
    this.world = Workspace.WaitForChild('CincoMinutos');
    Lighting.FindFirstChildOfClass('Atmosphere')?.Destroy();
    this.sky.build();
    task.defer(() => {
      if (installDaylight()) this.sky.usePanorama();
      else this.sky.useClouds();
    });
    this.blur.Size = 0;
    this.blur.Parent = Lighting;
    const grade = new Instance('ColorCorrectionEffect');
    grade.Saturation = 0.12;
    grade.Contrast = 0.045;
    grade.TintColor = Color3.fromRGB(255, 247, 249);
    grade.Parent = Lighting;
    const glow = new Instance('BloomEffect');
    glow.Size = 27;
    glow.Threshold = 1.48;
    glow.Intensity = 0.11;
    glow.Parent = Lighting;
    const rays = new Instance('SunRaysEffect');
    rays.Intensity = 0.043;
    rays.Spread = 0.76;
    rays.Parent = Lighting;
    Lighting.GeographicLatitude = 61;
    Lighting.FogColor = Color3.fromRGB(211, 227, 251);
    Lighting.ShadowSoftness = 0.34;
    Lighting.EnvironmentSpecularScale = 0.47;
    Lighting.EnvironmentDiffuseScale = 0.54;
  }

  effect(id: Effect) {
    this.sky.event(id);
    if (id === 'sleep') {
      task.delay(1.94, () => {
        this.blur.Size = 25;
        TweenService.Create(this.blur, new TweenInfo(2.6), { Size: 0 }).Play();
      });
    }
    if (id === 'loop' || id === 'motor') {
      const cam = Workspace.CurrentCamera;
      if (cam) {
        const eye = cam.CFrame.Position;
        const focus = id === 'loop' ? point(50, 455, 1) : point(6.5, 24, 3);
        if (eye.sub(focus).Magnitude > 1) cam.CFrame = CFrame.lookAt(eye, focus);
      }
    }
    if (id === 'engine' || id === 'motor') {
      this.lens.ignition();
      const dash = this.world?.FindFirstChild('Wake')?.FindFirstChild('Car')?.FindFirstChild('Tablero');
      if (!dash?.IsA('BasePart')) return;
      const bulb = new Instance('PointLight');
      bulb.Range = 7;
      bulb.Color = Colors.butter;
      bulb.Brightness = 2;
      bulb.Parent = dash;
      task.delay(0.45, () => {
        bulb.Enabled = false;
      });
      task.delay(0.7, () => {
        bulb.Enabled = true;
      });
      task.delay(1.45, () => bulb.Destroy());
    }
    if (id === 'ring') {
      const number = this.world?.FindFirstChild('Número.002', true);
      if (!number?.IsA('BasePart')) return;
      const home = number.CFrame;
      const shake = TweenService.Create(
        number,
        new TweenInfo(0.55, Enum.EasingStyle.Sine, Enum.EasingDirection.InOut, 3, true),
        {
          CFrame: home.mul(CFrame.Angles(0, 0, 0.18)),
        },
      );
      shake.Play();
    }
  }

  private light(stage: Stage) {
    const inside = stage === 'Room';
    Lighting.ClockTime = inside ? 7.1 : 11.83;
    Lighting.Brightness = inside ? 0.85 : 2.45;
    Lighting.ExposureCompensation = inside ? -0.085 : 0.025;
    Lighting.Ambient = inside ? Color3.fromRGB(76, 64, 68) : Color3.fromRGB(100, 106, 134);
    Lighting.OutdoorAmbient = inside ? Colors.peach : Color3.fromRGB(149, 166, 193);
    Lighting.FogStart = inside ? 40 : 165;
    Lighting.FogEnd = inside ? 185 : 510;
  }

  private hideLocal(avatar?: Model) {
    if (avatar === this.hiding) return;
    this.hiding = avatar;
    this.added?.Disconnect();
    for (const [part, alpha] of this.hidden) if (part.Parent) part.LocalTransparencyModifier = alpha;
    this.hidden.clear();
    if (!avatar) return;
    const hide = (item: Instance) => {
      if (!item.IsA('BasePart')) return;
      this.hidden.set(item, item.LocalTransparencyModifier);
      item.LocalTransparencyModifier = 1;
    };
    for (const part of avatar.GetDescendants()) hide(part);
    this.added = avatar.DescendantAdded.Connect(hide);
  }

  private view(s: Personal, root: BasePart, now: number) {
    const cam = Workspace.CurrentCamera;
    if (!cam) return;
    const fixed = this.lens.update(cam, s, root, now);
    this.hideLocal(fixed ? Players.LocalPlayer.Character : undefined);
  }

  private room(s: Personal, t: number) {
    if (this.blades.isEmpty()) {
      const room = this.world?.FindFirstChild('Room' + s.slot);
      if (room)
        for (const p of room.GetChildren()) {
          if (p.IsA('BasePart') && p.Name.sub(1, 4) === 'Aspa') this.blades.set(p, p.CFrame);
        }
    }
    const pivot = new CFrame(point(-580, 185, 100.7).add(roomOffset(s.slot)));
    const turn = pivot.mul(CFrame.Angles(0, t * 1.75, 0));
    for (const [part, cf] of this.blades) if (part.Parent) part.CFrame = turn.mul(pivot.ToObjectSpace(cf));
  }

  update(s: Personal, root: BasePart, now: number) {
    const pos = root.Position;
    const d = distance(pos);
    const stage = s.cp < 0 ? 'Room' : stageAt(d);
    if (stage !== this.stage) {
      this.stage = stage;
      this.light(stage);
    }
    if (this.world) this.detail.update(this.world, s.slot, stage === 'Room', d, pos, now);
    this.view(s, root, now);
    if (stage === 'Rest') {
      if (!this.boat) {
        const mark = this.world?.FindFirstChild('Rest')?.FindFirstChild('WakeOnTable');
        if (mark?.IsA('Model')) this.boat = { mark, home: mark.GetPivot() };
      }
      if (this.boat?.mark.Parent) {
        const { mark, home } = this.boat;
        mark.PivotTo(
          home
            .mul(new CFrame(0.23 * math.sin(now * 1.3), 0, 0))
            .mul(CFrame.Angles(0, 0.12 * math.cos(now * 1.3), 0)),
        );
      }
    }
    if (stage === 'Room') this.room(s, now);
    else this.blades.clear();
    const chase = s.phase === 'warning' || s.phase === 'run';
    this.sky.figure(chase ? pursuit(s, Workspace.GetServerTimeNow()) : undefined);
    if (s.phase === 'climb' && now > this.nextClack) {
      Sfx.play('step.wood', { volume: 0.14, speed: 0.86, vary: 0.16 });
      this.nextClack = now + 0.59;
    }
    if (now > this.next) {
      this.next = now + 0.075;
      this.reflection.update(stage === 'Crash' ? this.world?.FindFirstChild('Mirror') : undefined);
      const panorama = this.lens.observing();
      this.sky.driftAt(now, stage === 'Bridge', pos.Y, panorama);
      this.mirage.update(d > ROAD.wall - 205 && pos.Y < 318, s.cp >= 7 && pos.Y < 305, pos);
      if (stage !== 'Room') {
        const fog = panorama ? 0 : math.max(0, 1 - math.abs(d - (ROAD.wall - 20)) / 80);
        const high = math.clamp((pos.Y - 276) / 32, 0, 1) * math.clamp((415 - pos.Y) / 70, 0, 1);
        const weight = math.max(fog, high);
        const through = math.clamp((d - ROAD.wall) / 45, 0, 1);
        const horizon = 505 - 300 * math.clamp((d - 2050) / 210, 0, 1) + 540 * through;
        // El porche queda a más de 550 studs de la cámara elevada.
        // Después del banco de niebla la sombra del prado debe seguir legible.
        Lighting.FogStart = panorama ? 620 : (138 + 365 * through) * (1 - weight);
        Lighting.FogEnd = horizon * (1 - weight) + 24 * weight;
      }
    }
    return stage;
  }
}
