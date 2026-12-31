import { SoundService, TweenService, Workspace } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import { ROAD } from 'game/shared/Config';
import { resting, pursuit, type Effect, type Personal } from 'game/shared/road/Journey';
import { tracks } from 'game/shared/road/Music';
import { distance, point, type Stage } from 'game/shared/road/Route';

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

  private readonly wind = Sfx.loop('amb.wind', SoundService, { volume: 0 });
  private readonly fan = Sfx.loop('amb.hum', SoundService, { volume: 0, speed: 0.82 });
  private readonly pulse = Sfx.loop('heartbeat', SoundService, { volume: 0 });
  private alarm?: Sound;
  private music?: Sound;
  private last?: Stage;
  private active = false;
  private calm = false;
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
      fade(this.wind, 0.29, 0.6);
      if (this.music) fade(this.music, 0.28);
      return;
    }
    const previous = this.lastFrame;
    const crossed = (cue: number) => previous < cue && f >= cue;
    this.lastFrame = f;
    for (const step of [25, 35, 45, 55, 65]) {
      if (crossed(step) && f - step < 5) Sfx.play('step.tile', { volume: 0.26 });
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
      fade(this.wind, 0.035, 0.18);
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
      this.wind.Volume = 0.035 + 0.255 * (1 - decay);
    }
    for (const contact of [c.push, c.knee, c.foot, c.stand]) {
      if (crossed(contact) && f - contact < 5)
        Sfx.play(contact < c.foot ? 'dig.hit' : 'step.tile', { speed: 0.82, volume: 0.16 });
    }
  }

  update(stage: Stage, s: Personal, pos: Vector3, frame?: number) {
    // El clic coincide con el contacto aunque la confirmación llegue más tarde.
    if (this.alarm && s.introAt !== undefined) {
      const elapsed = Workspace.GetServerTimeNow() - s.introAt;
      if (elapsed < ROAD.alarm || elapsed >= ROAD.press || s.quiet) {
        if (elapsed >= ROAD.press || s.quiet) Sfx.play('switch');
        this.alarm.Destroy();
        this.alarm = undefined;
      }
    } else if (this.alarm) {
      this.alarm.Destroy();
      this.alarm = undefined;
    }
    if (this.ended) return;
    this.crossing(frame);
    if (s.phase === 'done') {
      this.ended = true;
      this.fan.Stop();
      fade(this.wind, 0, 0.5);
      if (this.music) fade(this.music, 0, 0.4);
      return;
    }
    this.footsteps(s.overlookAt);
    const now = Workspace.GetServerTimeNow();
    const calm = resting(s, now, distance(pos));
    if (calm !== this.calm) {
      this.calm = calm;
      fade(this.wind, calm ? 0.29 : 0, 0.45);
    }
    const running = (s.phase === 'run' || s.phase === 'down') && !calm;
    if (this.active !== running) {
      this.active = running;
      fade(this.pulse, running ? 0.4 : 0, 0.6);
    }
    if (running && os.clock() > this.next) {
      const gap = distance(pos) - pursuit(s, Workspace.GetServerTimeNow());
      const pressure = math.clamp(1 - gap / ROAD.lead, 0, 1);
      this.next = os.clock() + 0.67 - 0.4 * pressure;
      fade(this.pulse, 0.38 + pressure * 0.34, 0.24);
      Sfx.play('son.step', { speed: 0.76 + 0.25 * pressure, volume: 0.26 + 0.44 * pressure, vary: 0.08 });
    }
    if (stage === 'Wall') {
      this.fan.Volume = math.clamp((-pos.Z - 2550) / 34, 0, 1) * 0.46;
      this.wind.Volume = 0.28 * (1 - this.fan.Volume * 2);
    }
    if (this.last === stage) return;
    this.last = stage;
    fade(this.wind, stage === 'Chase' || stage === 'Room' ? 0 : 0.29, 0.7);
    fade(this.fan, stage === 'Room' ? 0.32 : 0);
    if (this.music) {
      const old = this.music;
      fade(old, 0, 1.5);
      task.delay(1.6, () => old.Destroy());
      this.music = undefined;
    }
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

  effect(id: Effect) {
    if (id === 'alarm' && !this.alarm) this.alarm = Sfx.loop('alarm', SoundService, { volume: 0.47 });
    if (id === 'sleep') {
      fade(this.fan, 0, 1.3);
      fade(this.wind, 0.32, 1.6);
    }
    if (id === 'engine') {
      for (const dt of [0, 1])
        task.delay(dt, () => {
          Sfx.at(point(6, 28, 2), 'lamp.buzz', { speed: 0.67, volume: 0.54 });
          Sfx.at(point(6, 28, 2), 'hammer', { speed: 0.52, volume: 0.35 });
        });
    }
    if (id === 'ring')
      Sfx.at(point(-56, 878, 5), 'phone.ring', { looped: false, minDistance: 66, maxDistance: 140 });
    if (id === 'splash') task.delay(1.8, () => Sfx.at(point(-9, 1135, -18), 'splash', { minDistance: 23 }));
    if (id === 'joint') {
      for (const side of [-1, 1])
        task.delay(side === 1 ? 0.6 : 0, () =>
          Sfx.at(point(-34 + side * 10, 1429, 0), 'hammer', { minDistance: 32 }),
        );
    }
    if (id === 'phone') Sfx.play('voice.phone', { volume: 0.27, speed: 0.83 });
    if (id === 'stamp' || id === 'warning' || id === 'mirror')
      Sfx.play('hammer', { speed: id === 'warning' ? 0.45 : 1, volume: 0.48 });
    if (id === 'stumble') Sfx.play('hammer', { speed: 0.68, volume: 0.54 });
    if (id === 'caught' || id === 'tooLate') Sfx.play('static', { volume: 0.32 });
    if (id === 'plane') Sfx.play('ui.page', { speed: 0.55 });
  }
}
