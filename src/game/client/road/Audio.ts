import { SoundService, TweenService, Workspace } from '@rbxts/services';
import * as Foley from 'common/client/Foley';
import type { FoleyName } from 'common/shared/PaisajeAtlas';
import * as Sfx from 'common/shared/Sfx';
import { ROAD } from 'game/shared/Config';
import {
  pursuit,
  resting,
  shadows,
  type Effect,
  type Message,
  type Personal,
  type Shadow,
} from 'game/shared/road/Journey';
import { tracks } from 'game/shared/road/Music';
import { distance, point, road, type Stage } from 'game/shared/road/Route';
import { Soundscape } from './Soundscape';

// Posiciones del plano y niveles de mezcla (no está en el anexo).
// El pliegue pasa junto a la escalera a los 2,5 s.
const PAPER_DELAY = 1.1;
const BENCH = point(50, 456, 2.66);
const PHONE = point(-56, 878, 5);
const GATE = point(-18.87, 982.22, 3.25);
const RESTORED: Record<Shadow, FoleyName> = {
  Sun: 'foley.keys',
  Boat: 'foley.paper',
  Mirror: 'foley.glass',
  First: 'foley.span',
  Second: 'foley.span',
};

function fade(sound: Sound, volume: number, time = 1) {
  TweenService.Create(sound, new TweenInfo(time), { Volume: volume }).Play();
}

// Instantes de contacto de las ocho palmas medidos en Vigilia_Walk.
// Los apoyos alternan de lado y la segunda vuelta empieza a los doce segundos.
const contacts = [4.3, 4.4, 4.6, 5.1, 10, 10.4, 10.9, 11.1, 16.3, 16.4, 16.6, 17.1];

export class Audio {
  private elapsed = -1;

  private footsteps(at?: number) {
    const t = at === undefined ? -1 : Workspace.GetServerTimeNow() - at;
    if (t >= 0) {
      for (const stamp of contacts) {
        if (stamp > this.elapsed && stamp <= t && t - stamp < 0.16) {
          const near = stamp >= 10 && stamp < 12;
          Sfx.play('son.step', { speed: near ? 0.57 : 0.48, volume: near ? 0.64 : 0.23, vary: 0.08 });
          break;
        }
      }
      if (this.elapsed < 10.75 && t >= 10.75 && t < 11.2) Sfx.play('son.jaw', { speed: 0.47, volume: 0.36 });
    }
    this.elapsed = t;
  }

  private readonly scene = new Soundscape();
  private readonly pulse = Sfx.loop('heartbeat', SoundService, { volume: 0 });
  private alarm?: Sound;
  private music?: Sound;
  private last?: Stage;
  private active = false;
  private ended = false;
  private next = 0;
  private lastFrame = -1;
  private readonly horn: Sound[] = [];
  private ringing?: Sound;

  private silenceHorn() {
    for (const sound of this.horn) sound.Destroy();
    this.horn.clear();
  }

  private crossing(f?: number) {
    const c = ROAD.stop;
    if (f === undefined) {
      if (this.lastFrame < 0) return;
      this.lastFrame = -1;
      this.silenceHorn();
      this.ringing?.Destroy();
      this.ringing = undefined;
      if (this.music) fade(this.music, 0.28);
      return;
    }
    const previous = this.lastFrame;
    const crossed = (cue: number) => previous < cue && f >= cue;
    this.lastFrame = f;
    for (const step of [25, 35, 45, 55, 65]) {
      if (!crossed(step) || f - step >= 5) continue;
      // Las cinco huellas de La parada cruzan la base de césped, el arcén y el carril.
      const surface = step === 25 ? 'foley.grass' : step === 35 ? 'foley.gravel' : 'foley.asphalt';
      Sfx.play(Foley.sound(surface, 'step.tile'), { volume: 0.26 });
    }
    // El zumbido del atlas contiene una fundamental de 100 Hz.
    if (crossed(c.horn) && f < c.hit) {
      for (const speed of [4.05, 5.1])
        this.horn.push(Sfx.loop('amb.hum', SoundService, { speed, volume: 0.28 }));
    }
    if (crossed(c.hit)) {
      this.silenceHorn();
      if (f < c.ground) {
        Sfx.play('hammer', { speed: 0.56, volume: 0.74 });
        Sfx.play('dig.hit', { speed: 0.72, volume: 0.62 });
      }
      if (this.music) fade(this.music, 0.02, 0.18);
    }
    if (crossed(c.ground)) {
      if (f - c.ground < 8) Sfx.play('dig.hit', { speed: 0.64, volume: 0.58 });
      this.ringing = Sfx.loop('amb.hum', SoundService, { speed: 12, volume: 0 });
    }
    if (this.ringing) {
      const decay = math.clamp((c.stand - f) / (c.stand - c.ground), 0, 1);
      this.ringing.Volume = 0.058 * decay * math.min(1, (f - c.ground) / 5);
      this.ringing.PlaybackSpeed = 11.8 + 0.45 * decay;
    }
    for (const contact of [c.push, c.knee, c.foot, c.stand]) {
      if (crossed(contact) && f - contact < 5)
        Sfx.play(contact < c.foot ? 'dig.hit' : Foley.sound('foley.asphalt', 'step.tile'), {
          speed: 0.82,
          volume: 0.16,
        });
    }
  }

  update(stage: Stage, s: Personal, pos: Vector3, now: number, closed: boolean, frame?: number) {
    if (this.ended) return;
    const clock = Workspace.GetServerTimeNow();
    // La alarma sigue a la mano incluso con avisos tardíos del servidor.
    const pressed = s.quiet || (s.introAt !== undefined && clock >= s.introAt + ROAD.press);
    if (s.phase === 'bed' && s.introAt !== undefined && !pressed && clock >= s.introAt + ROAD.alarm) {
      this.alarm ??= Sfx.loop('alarm', SoundService, { volume: 0.086 });
    } else if (this.alarm) {
      if (pressed) Sfx.play('switch');
      this.alarm.Destroy();
      this.alarm = undefined;
    }
    this.crossing(frame);
    if (s.phase === 'done') {
      this.ended = true;
      this.pulse.Destroy();
      this.scene.finish();
      this.fadeMusic();
      return;
    }
    this.footsteps(s.overlookAt);
    const calm = resting(s, clock, distance(pos));
    this.scene.update(stage, s, pos, now, closed, calm, frame);
    this.chase(s, pos, now, calm);
    if (stage !== this.last) {
      this.last = stage;
      this.changeMusic(stage);
    }
  }

  private chase(s: Personal, pos: Vector3, now: number, calm: boolean) {
    const running = (s.phase === 'run' || s.phase === 'down') && !calm;
    if (this.active !== running) {
      this.active = running;
      this.next = now;
      if (!running) fade(this.pulse, 0, 0.6);
    }
    if (!running || now < this.next) return;
    const behind = pursuit(s, Workspace.GetServerTimeNow());
    const gap = distance(pos) - behind;
    const pressure = math.clamp(1 - gap / ROAD.lead, 0, 1);
    this.next = now + 0.67 - 0.4 * pressure;
    fade(this.pulse, 0.17 + pressure * 0.14, 0.24);
    // La posición sigue al perseguidor incluso al girarse. El latido sigue dentro.
    Sfx.at(road(behind).Position, 'son.step', {
      speed: 0.76 + 0.25 * pressure,
      volume: 0.105 + 0.15 * pressure,
      vary: 0.08,
      minDistance: ROAD.lead,
      maxDistance: 2 * (ROAD.lead + ROAD.extraLead),
    });
  }

  private fadeMusic() {
    const old = this.music;
    if (!old) return;
    this.music = undefined;
    fade(old, 0, 1.5);
    task.delay(1.6, () => old.Destroy());
  }

  private changeMusic(stage: Stage) {
    this.fadeMusic();
    const id = tracks[stage];
    if (id && id.match('^%d+$')[0]) {
      const sound = new Instance('Sound');
      sound.SoundId = 'rbxassetid://' + id;
      sound.Volume = 0;
      sound.Looped = true;
      sound.Parent = SoundService;
      sound.Play();
      fade(sound, 0.28, 2.2);
      this.music = sound;
    }
  }

  changes(before: Message, after: Message) {
    if (this.ended || after.self.phase === 'done') return;
    for (const [id, position] of pairs(shadows)) {
      if (!after.shared.restored[id] || before.shared.restored[id]) continue;
      Sfx.play('item.pick', { volume: 0.2, speed: 0.65 });
      if (Foley.ready()) Sfx.at(position, RESTORED[id], { volume: 0.24, maxDistance: 67 });
    }
    if (before.shared.angle !== after.shared.angle) {
      Sfx.at(shadows.Mirror, Foley.sound('foley.pivot', 'switch'), { volume: 0.25, vary: 0.07 });
    }
    if (!before.shared.stamp && after.shared.stamp) {
      Sfx.at(GATE, Foley.sound('foley.creak', 'door.open'), { volume: 0.33, minDistance: 22 });
    }
    if (before.self.phase !== 'bench' && after.self.phase === 'bench') {
      Sfx.at(BENCH, Foley.sound('foley.creak', 'step.wood'), { volume: 0.22, vary: 0.11 });
    }
    if (before.self.phase === 'boarding' && after.self.phase === 'impact') {
      Sfx.at(BENCH, Foley.sound('foley.strain', 'step.wood'), { volume: 0.16, speed: 1.24 });
    }
    if (after.self.phase === 'down' && before.self.pushes < after.self.pushes) {
      Sfx.play(Foley.sound('foley.asphalt', 'dig.hit'), { volume: 0.15, vary: 0.1 });
    }
  }

  effect(id: Effect, source?: BasePart) {
    if (this.ended) return;
    if (id === 'sleep' || id === 'cloud' || id === 'fall') {
      Sfx.play(Foley.sound('foley.veil', 'jump'), {
        volume: id === 'fall' ? 0.42 : 0.24,
        speed: id === 'sleep' ? 0.65 : 1,
      });
    }
    if (id === 'ring')
      Sfx.at(PHONE, 'phone.ring', { looped: false, volume: 0.14, minDistance: 66, maxDistance: 140 });
    if (id === 'phone') {
      Sfx.at(PHONE, Foley.sound('foley.latch', 'switch'), { volume: 0.22 });
      Sfx.play('voice.phone', { volume: 0.27, speed: 0.83 });
    }
    if (id === 'mirror') Sfx.at(shadows.Mirror, Foley.sound('foley.glass', 'hammer'), { volume: 0.21 });
    if (id === 'soda') Sfx.play(Foley.sound('foley.dispenser', 'switch'), { volume: 0.36 });
    if (id === 'slip' || id === 'route') Sfx.play(Foley.sound('foley.paper', 'ui.page'), { volume: 0.32 });
    if (id === 'stamp') Sfx.play(Foley.sound('foley.stamp', 'hammer'), { volume: 0.42 });
    if (id === 'crash')
      Sfx.at(shadows.Mirror, Foley.sound('foley.glass', 'dig.empty'), { minDistance: 36, volume: 0.34 });
    if (id === 'splash')
      task.delay(1.8, () => {
        if (this.last === 'Crash' && !this.ended) Sfx.at(point(-9, 1135, -18), 'splash', { minDistance: 23 });
      });
    if (id === 'joint')
      Sfx.at(shadows.First, Foley.sound('foley.span', 'hammer'), { volume: 0.33, minDistance: 32 });
    if (id === 'warning') Sfx.play('hammer', { speed: 0.45, volume: 0.48 });
    if (id === 'stumble') Sfx.play('hammer', { speed: 0.68, volume: 0.54 });
    if (id === 'caught' || id === 'tooLate') Sfx.play('static', { volume: 0.32 });
    if (id === 'plane' && source) {
      task.delay(PAPER_DELAY, () => {
        if (this.ended || !source.IsDescendantOf(Workspace)) return;
        Sfx.at(source, Foley.sound('foley.flutter', 'ui.page'), {
          volume: 0.29,
          speed: 0.8,
          minDistance: 12,
          maxDistance: 45,
        });
      });
    }
  }
}
