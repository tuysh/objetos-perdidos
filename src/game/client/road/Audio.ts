import { SoundService, TweenService, Workspace } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import { ROAD } from 'game/shared/Config';
import { pursuit, type Effect, type Personal } from 'game/shared/road/Journey';
import { tracks } from 'game/shared/road/Music';
import { distance, point, type Stage } from 'game/shared/road/Route';

function fade(sound: Sound, volume: number, time = 1) {
  TweenService.Create(sound, new TweenInfo(time), { Volume: volume }).Play();
}

export class Audio {
  private readonly wind = Sfx.loop('amb.wind', SoundService, { volume: 0 });
  private readonly fan = Sfx.loop('amb.hum', SoundService, { volume: 0, speed: 0.82 });
  private readonly pulse = Sfx.loop('heartbeat', SoundService, { volume: 0 });
  private alarm?: Sound;
  private music?: Sound;
  private last?: Stage;
  private active = false;
  private ended = false;
  private next = 0;

  update(stage: Stage, s: Personal, pos: Vector3) {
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
    if (s.phase === 'done') {
      this.ended = true;
      this.fan.Stop();
      fade(this.wind, 0, 0.5);
      if (this.music) fade(this.music, 0, 0.4);
      return;
    }
    const running = s.phase === 'run';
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
    if (id === 'engine' || id === 'motor') {
      for (const dt of [0, 0.56])
        task.delay(dt, () => {
          Sfx.at(point(6, 28, 2), 'lamp.buzz', { speed: 0.67, volume: 0.54 });
          Sfx.at(point(6, 28, 2), 'hammer', { speed: 0.52, volume: 0.35 });
        });
    }
    if (id === 'horn') {
      Sfx.play('beacon', { speed: 0.61, volume: 0.38 });
      task.delay(3, () =>
        Sfx.at(point(0, 24, -28), 'beacon', { speed: 0.51, volume: 0.51, minDistance: 25 }),
      );
    }
    if (id === 'ring')
      Sfx.at(point(-56, 878, 5), 'phone.ring', { looped: false, minDistance: 66, maxDistance: 140 });
    if (id === 'spring') Sfx.at(point(50, 455, 1), 'door.open', { speed: 1.66, minDistance: 18 });
    if (id === 'splash') task.delay(1.8, () => Sfx.at(point(-9, 1135, -18), 'splash', { minDistance: 23 }));
    if (id === 'joint') {
      for (const side of [-1, 1])
        task.delay(side === 1 ? 0.6 : 0, () =>
          Sfx.at(point(-34 + side * 10, 1429, 0), 'hammer', { minDistance: 32 }),
        );
    }
    if (id === 'end' || id === 'phone') Sfx.play('voice.phone', { volume: 0.27, speed: 0.83 });
    if (id === 'stamp' || id === 'warning' || id === 'mirror')
      Sfx.play('hammer', { speed: id === 'warning' ? 0.45 : 1, volume: 0.48 });
    if (id === 'caught') Sfx.play('static', { volume: 0.32 });
    if (id === 'plane' || id === 'bus') Sfx.play('ui.page', { speed: 0.55 });
  }
}
