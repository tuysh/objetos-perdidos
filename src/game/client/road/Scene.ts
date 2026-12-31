import { screenGui } from 'common/client/ui';
import { Sunlight } from 'game/shared/appearances/road/Sunlight';
import { Lighting, TweenService, Workspace } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import { Sky } from 'game/shared/appearances/road/Sky';
import { ROAD } from 'game/shared/Config';
import { Chase } from './Chase';
import { ChaseMotion, type Gesture } from './ChaseMotion';
import {
  chasing,
  resting,
  pursuit,
  type Effect,
  type Message,
  type Personal,
} from 'game/shared/road/Journey';
import { distance, point, roomOffset, stageAt, type Stage } from 'game/shared/road/Route';

import type { StopSample } from 'game/shared/road/Stop';
import { PassengerScene } from './Passenger';
import { DriverScene } from './Driver';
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
  private readonly passenger = new PassengerScene();
  private readonly driver = new DriverScene();
  private readonly motion = new ChaseMotion();
  private readonly firstPerson = new FirstPerson();
  private readonly film = new Film();
  private readonly reflection = new Reflection();
  private readonly chase = new Chase();
  private readonly detail = new Detail();
  private readonly sunlight = new Sunlight();
  private readonly sky = new Sky(screenGui('Redaction', true));
  private readonly clouds = new Tile(1024, vapor);
  private readonly reveal = new Reveal();
  private readonly mirage = new Mirage();
  private stage?: Stage;
  private panorama = false;
  private running = false;
  private next = 0;
  readonly lens = new Lens();
  private boat?: { mark: Model; home: CFrame };
  private world?: Instance;
  private nextClack = 0;
  private readonly blades = new Map<BasePart, CFrame>();

  start() {
    this.firstPerson.start();
    this.driver.start();
    this.passenger.start();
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

  private view(
    s: Personal,
    root: BasePart,
    now: number,
    shared: Message['shared'],
    crossing?: StopSample,
    gesture?: Gesture,
  ) {
    const cam = Workspace.CurrentCamera;
    if (!cam) return;
    this.passenger.update(this.world, shared, crossing);
    const take = this.world ? this.driver.update(this.world, shared) : undefined;
    const fixed = this.lens.update(cam, s, root, now, crossing) || take !== undefined;
    this.driver.view(cam, take);
    this.firstPerson.follow(cam, root, s.phase, fixed, take, crossing?.frame, gesture);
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

  update(message: Message, root: BasePart, now: number, crossing?: StopSample) {
    const s = message.self;
    const pos = root.Position;
    const d = distance(pos);
    const active = chasing(s);
    const clock = Workspace.GetServerTimeNow();
    const stage = s.cp < 0 ? 'Room' : stageAt(d);
    // En la toma de Despertar las cortinas permanecen cerradas.
    this.sunlight.update(stage, s.slot, false, pos.Y);
    this.reveal.update(d < CROSSING ? this.world?.FindFirstChild('Wall') : undefined);
    if (this.world)
      this.detail.update(this.world, s.slot, stage === 'Room', d, pos, now, active && !s.repaired);
    const gesture = this.motion.update(s, d, clock);
    this.view(s, root, now, message.shared, crossing, gesture);
    const panorama = this.lens.observing();
    this.sky.cloudsAt(now, stage === 'Room' ? undefined : Workspace.CurrentCamera?.CFrame.Position, panorama);
    const stopped = this.running && !active;
    if (this.panorama !== panorama || stage !== this.stage || stopped) {
      if (stage !== this.stage || stopped) this.film.enter(stage, this.stage === undefined);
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
    this.running = active;
    this.chase.update(this.world, s, d, clock);
    const visible = active && !resting(s, clock, d);
    this.sky.figure(visible ? pursuit(s, clock) : undefined, d);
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
    if (stage !== 'Room') mist(d, pos.Y, panorama, immersion, gesture?.disperse);
    this.film.immerse(immersion, now);
    return stage;
  }
}
