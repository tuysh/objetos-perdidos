// Mezcla local. El viento de la biblioteca y los tonos ya publicados sostienen
// las pausas entre sucesos. Los sonidos cortos nacen en el escenario.
import { SoundService, TweenService, Workspace } from '@rbxts/services';
import * as Foley from 'common/client/Foley';
import * as Sfx from 'common/shared/Sfx';
import { ROAD } from 'game/shared/Config';
import type { Personal } from 'game/shared/road/Journey';
import { rim } from 'game/shared/road/Hills';
import { point, roomOffset, type Stage } from 'game/shared/road/Route';

// Viento, zumbido, grave y campanillas. Ajustes de mezcla (no está en el anexo).
const LEVELS: Record<Stage, [number, number, number, number]> = {
  Room: [0, 0.043, 0.025, 0],
  Wake: [0.16, 0, 0.038, 0.028],
  Road: [0.26, 0, 0.047, 0.046],
  Rest: [0.1, 0, 0.056, 0.02],
  Crash: [0.21, 0, 0.074, 0],
  Bridge: [0.34, 0, 0.084, 0],
  Chase: [0, 0, 0, 0],
  Wall: [0.24, 0, 0.03, 0],
  Hills: [0.18, 0, 0.036, 0.04],
};
const MIX_TIME = 0.46;
const MAX_DETAIL_DISTANCE = 70;
const SIGN = point(26.55, 239.54, 8.24);
const MACHINE = point(-5, 889, 4);
const CLOCK = point(-572.61, 195.52, 93.36);
const LOOKOUT_RANGE = 90;

export class Soundscape {
  private readonly wind = Sfx.loop('amb.wind', SoundService, { volume: 0 });
  private readonly fan = Sfx.loop('amb.hum', SoundService, { volume: 0, speed: 0.82 });
  private readonly drone = Sfx.loop('amb.drone', SoundService, { volume: 0, speed: 0.84 });
  private readonly chimes = Sfx.loop('amb.day', SoundService, { volume: 0, speed: 0.78 });
  private readonly air = [this.wind, this.fan, this.drone, this.chimes];
  private stage?: Stage;
  private next = 0;
  private side = 1;
  private lastTime = os.clock();
  private second = -1;

  finish() {
    const fade = new TweenInfo(MIX_TIME);
    for (const sound of this.air) TweenService.Create(sound, fade, { Volume: 0 }).Play();
    task.delay(MIX_TIME, () => {
      for (const sound of this.air) sound.Destroy();
    });
  }

  update(
    stage: Stage,
    s: Personal,
    pos: Vector3,
    now: number,
    closed: boolean,
    calm: boolean,
    frame?: number,
  ) {
    const dt = math.max(0, now - this.lastTime);
    this.lastTime = now;
    if (stage !== this.stage) {
      this.stage = stage;
      this.next = now + math.random(3, 6);
      this.second = -1;
    }
    const seat = s.phase === 'keys' || s.phase === 'ignition' || s.phase === 'car';
    let [wind, fan, low, bells] = LEVELS[stage];
    if (stage === 'Room') {
      const intro = s.introAt === undefined ? -1 : Workspace.GetServerTimeNow() - s.introAt;
      this.room(s, intro);
      const sleep = math.clamp((intro - ROAD.sleep) / (ROAD.cut - ROAD.sleep), 0, 1);
      wind = sleep * 0.32;
      fan *= 1 - sleep;
    } else if (stage === 'Rest') {
      fan = 0.047 * math.clamp(1 - pos.sub(MACHINE).Magnitude / 38, 0, 1);
    } else if (stage === 'Chase' && calm) {
      wind = 0.29;
    } else if (stage === 'Hills') {
      // En la subida no se oyen los sonidos del prado. Al borde de la ciudad
      // se retiran las campanillas para dejar sitio a los pasos de Vigilia.
      const meadow = math.clamp((pos.Y - ROAD.height + 45) / 45, 0, 1);
      const edge = math.clamp(1 - pos.sub(rim).Magnitude / LOOKOUT_RANGE, 0, 1);
      bells *= meadow * (1 - edge);
      low += edge * 0.04;
      if (s.phase === 'overlook') {
        wind *= 0.22;
        bells = 0;
      }
    }
    const c = ROAD.stop;
    const hit = frame !== undefined && frame >= c.hit;
    const recovery = hit ? math.clamp((frame - c.ground) / (c.stand - c.ground), 0, 1) : 1;
    const sway = 0.87 + 0.19 * math.sin(now * 0.53) + 0.09 * math.sin(now * 1.12);
    const gain = (closed ? 0.25 : 1) * (seat ? 0.33 : 1) * (0.12 + 0.88 * recovery);
    const blend = 1 - math.exp(-dt / (closed || hit ? 0.08 : MIX_TIME));
    this.wind.Volume += (wind * sway * gain - this.wind.Volume) * blend;
    this.fan.Volume += (fan * gain - this.fan.Volume) * blend;
    this.drone.Volume += (low * gain - this.drone.Volume) * blend;
    this.chimes.Volume += (bells * gain - this.chimes.Volume) * blend;
    if (s.phase !== 'walk' || stage === 'Room' || stage === 'Chase' || closed || now < this.next) return;
    this.next = now + math.random(8, 17);
    this.detail(stage, pos);
  }

  private room(s: Personal, elapsed: number) {
    if (elapsed < 0 || elapsed >= ROAD.alarm || math.floor(elapsed) === this.second) return;
    this.second = math.floor(elapsed);
    if (this.second === 1) Sfx.play(Foley.sound('foley.quilt', 'bandage'), { volume: 0.16 });
    Sfx.at(CLOCK.add(roomOffset(s.slot)), Foley.sound('foley.tick', 'ui.tick'), {
      volume: 0.22,
      minDistance: 12,
      maxDistance: 34,
    });
  }

  private detail(stage: Stage, pos: Vector3) {
    this.side *= -1;
    const side = pos.add(new Vector3(14 * this.side, -1, math.random(-13, 13)));
    const options = { volume: 0.13, vary: 0.08, minDistance: 13, maxDistance: MAX_DETAIL_DISTANCE };
    if (stage === 'Road' && pos.sub(SIGN).Magnitude < MAX_DETAIL_DISTANCE && Foley.ready()) {
      Sfx.at(SIGN, 'foley.sign', options);
    } else if (stage === 'Rest') {
      Sfx.at(MACHINE, 'lamp.buzz', { ...options, volume: 0.052 });
    } else if (stage === 'Crash') {
      Sfx.at(side, Foley.sound('foley.glass', 'dig.empty'), { ...options, speed: 0.69 });
    } else if (stage === 'Bridge') {
      Sfx.at(side, Foley.sound('foley.span', 'door.open'), { ...options, speed: 0.72, volume: 0.16 });
    } else if (stage === 'Wall') {
      Sfx.at(side, Foley.sound('foley.strain', 'step.wood'), { ...options, speed: 0.82 });
    } else if (this.side < 0) {
      Sfx.at(side, Foley.sound('foley.stalks', 'step.grass'), options);
    } else if (Foley.ready()) {
      Sfx.at(side.add(Vector3.yAxis.mul(7)), 'foley.bird', { ...options, speed: 0.83 });
    }
  }
}
