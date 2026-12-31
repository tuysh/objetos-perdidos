import { screenGui } from 'common/client/ui';
import { Sunlight } from 'game/shared/appearances/road/Sunlight';
import { Lighting, Players, TweenService, Workspace } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import { Colors } from 'common/shared/Theme';
import { Sky } from 'game/shared/appearances/road/Sky';
import { ROAD } from 'game/shared/Config';
import { pursuit, type Effect, type Message, type Personal } from 'game/shared/road/Journey';
import { distance, point, roomOffset, stageAt, type Stage } from 'game/shared/road/Route';

import { Detail } from './Detail';
import { Film } from './Film';
import { FirstPerson } from './FirstPerson';
import { Lens } from './Lens';
import { Mirage } from './Mirage';
import { CROSSING, mist, Reveal } from './Mist';
import { Reflection } from './Reflection';
import { installDaylight, Tile } from './Resources';
import { vapor } from './baked/Vapor';

export class Scene {
  private readonly firstPerson = new FirstPerson();
  private readonly film = new Film();
  private readonly reflection = new Reflection();
  private readonly detail = new Detail();
  private readonly sunlight = new Sunlight();
  private readonly sky = new Sky(screenGui('Redaction', true));
  private readonly clouds = new Tile(1024, vapor);
  private readonly reveal = new Reveal();
  private readonly mirage = new Mirage();
  private stage?: Stage;
  private panorama = false;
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
    this.firstPerson.start();
    this.world = Workspace.WaitForChild('CincoMinutos');
    Lighting.FindFirstChildOfClass('Atmosphere')?.Destroy();
    this.sky.build();
    task.defer(() => {
      // Cada recurso tiene su propia alternativa si el dispositivo rechaza la imagen.
      const daylight = installDaylight();
      this.sky.installClouds(daylight, this.clouds.acquire());
    });
    this.film.start();
    Lighting.ShadowSoftness = 0.34;
  }

  effect(id: Effect) {
    this.sky.event(id);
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
    // Ajustes de iluminación (no está en el anexo).
    // El sol de la toma 5 está al frente (-Z), bajo en el horizonte.
    // La ventana del dormitorio, en cambio, da al este (+X).
    Lighting.GeographicLatitude = inside ? 61 : -48;
    Lighting.ClockTime = inside ? 7.1 : 11.5;
    Lighting.Brightness = inside ? 0.52 : 3.35;
    Lighting.Ambient = inside ? Color3.fromRGB(48, 44, 51) : Color3.fromRGB(82, 89, 108);
    Lighting.OutdoorAmbient = inside ? Color3.fromRGB(113, 118, 132) : Color3.fromRGB(143, 149, 157);
    Lighting.EnvironmentSpecularScale = inside ? 0.26 : 0.45;
    Lighting.EnvironmentDiffuseScale = inside ? 0.23 : 0.51;
    if (inside) {
      Lighting.FogStart = 40;
      Lighting.FogEnd = 185;
    }
    if (this.panorama) {
      // La vista elevada ya lleva la sombra de Cycles. La luz rasante
      // proyectaba rectángulos sobre el prado al cambiar el nivel de detalle.
      Lighting.Brightness = 0;
      Lighting.Ambient = Color3.fromRGB(186, 189, 193);
      Lighting.OutdoorAmbient = Lighting.Ambient;
    }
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
    this.firstPerson.follow(cam, root, s.phase, fixed);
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

  update(message: Message, root: BasePart, now: number) {
    const s = message.self;
    const pos = root.Position;
    const d = distance(pos);
    const stage = s.cp < 0 ? 'Room' : stageAt(d);
    this.sunlight.update(stage, s.slot, s.curtains, pos.Y);
    this.reveal.update(d < CROSSING ? this.world?.FindFirstChild('Wall') : undefined);
    if (this.world) this.detail.update(this.world, s.slot, stage === 'Room', d, pos, now);
    this.view(s, root, now);
    const panorama = this.lens.observing();
    this.sky.cloudsAt(now, stage === 'Room' ? undefined : Workspace.CurrentCamera?.CFrame.Position, panorama);
    if (this.panorama !== panorama || stage !== this.stage) {
      if (stage !== this.stage) this.film.enter(stage, this.stage === undefined);
      this.panorama = panorama;
      this.stage = stage;
      this.light(stage);
      this.next = 0;
    }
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
    this.sky.figure(chase ? pursuit(s, Workspace.GetServerTimeNow()) : undefined, d);
    if (s.phase === 'climb' && now > this.nextClack) {
      Sfx.play('step.wood', { volume: 0.14, speed: 0.86, vary: 0.16 });
      this.nextClack = now + 0.59;
    }
    if (now > this.next) {
      this.next = now + 0.075;
      this.reflection.update(stage === 'Crash' ? this.world?.FindFirstChild('Mirror') : undefined);
      this.sky.driftAt(now, stage === 'Bridge');
      this.mirage.update(d > ROAD.wall - 205 && pos.Y < 318, s.cp >= 7 && pos.Y < 305, pos, panorama);
    }
    const returning = s.cp === 0 && s.phase === 'walk';
    const immersion = this.sky.loop.update(now, d, pos, returning, message.shared.route);
    if (stage !== 'Room') mist(d, pos.Y, panorama, immersion);
    this.film.immerse(immersion, now);
    return stage;
  }
}
