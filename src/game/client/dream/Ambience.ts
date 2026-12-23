import { Debris, Lighting } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import { Colors as C } from 'common/shared/Theme';
import type { SceneId } from 'game/shared/dream/Map';
import { fade } from './Mix';
import type { Score } from './Score';
import type { SoundHints } from './SoundHints';

const LIGHT: Record<SceneId, [hour: number, ambient: Color3, sky: Color3]> = {
  Field: [13.4, Color3.fromRGB(129, 135, 165), Color3.fromRGB(162, 212, 255)],
  Hall: [17, Color3.fromRGB(91, 61, 71), C.peach],
  Pool: [12, Color3.fromRGB(87, 143, 161), C.mint],
  School: [15, Color3.fromRGB(139, 120, 104), C.butter],
  Park: [18.6, Color3.fromRGB(70, 60, 99), C.lavender],
  Gallery: [16, Color3.fromRGB(81, 102, 113), C.mint],
  Party: [19, Color3.fromRGB(132, 87, 128), C.pink],
  Station: [3.28, Color3.fromRGB(68, 65, 91), C.inkSoft],
  Beach: [11, Color3.fromRGB(144, 156, 174), C.sky],
  Bedroom: [6.7, Color3.fromRGB(130, 107, 146), C.lavender],
};

// El anticipo sale del marco y pertenece al otro lado, también de vuelta.
const CUES: Record<SceneId, [sound: string, level: number, speed: number, start?: number]> = {
  Field: ['step.grass', 0.25, 0.52],
  Hall: ['mus.waltz', 0.45, 0.91, 0],
  Pool: ['splash', 0.32, 0.91],
  School: ['shop.bell', 0.15, 0.79],
  Park: ['door.open', 0.33, 1.32],
  Gallery: ['beacon', 0.13, 0.58],
  Party: ['mus.cradle', 0.44, 0.94, 2.1],
  Station: ['static', 0.096, 0.45],
  Beach: ['splash', 0.28, 0.45],
  Bedroom: ['mus.musicbox', 0.36, 0.97, 0],
};

function isScene(value: unknown): value is SceneId {
  return typeIs(value, 'string') && CUES[value as SceneId] !== undefined;
}

export class Ambience {
  private name?: SceneId;
  private arrival?: Vector3;
  private readonly heard = new Map<SceneId, boolean>();
  private ready = 0;

  constructor(
    private readonly score: Score,
    private readonly hints: SoundHints,
  ) {}

  private hint(part: BasePart, room: SceneId) {
    const [name, volume, speed, offset] = CUES[room];
    this.hints.show(part, room);
    const options = { volume, speed, minDistance: 17, maxDistance: 58, looped: false };
    this.score.focus(offset !== undefined ? 2.4 : 1.43);
    if (part.GetAttribute('Stitch') === true) {
      Sfx.at(part, 'ui.page', { volume: 0.069, speed: 0.8, minDistance: 12, maxDistance: 42 });
    }
    if (offset !== undefined) {
      const sound = Sfx.make(name, part, options);
      // El arranque de la nana tarda dos segundos. Se recorta solo el anticipo.
      const start = sound.PlaybackRegion.Min + offset;
      sound.PlaybackRegion = new NumberRange(start, start + 3.25 * speed);
      sound.LoopRegion = sound.PlaybackRegion;
      sound.Volume = 0;
      sound.Play();
      fade(sound, volume, 0.16);
      task.delay(2.07, () => {
        if (sound.Parent) {
          fade(sound, 0, 1);
        }
      });
      Debris.AddItem(sound, 3.6);
      return;
    }
    Sfx.at(part, name, options);
    if (room === 'School' || room === 'Field') {
      task.delay(0.39, () => {
        if (part.Parent) {
          Sfx.at(part, name, options);
        }
      });
    }
  }

  enter(name: SceneId, pose?: CFrame) {
    const [hour, ambient, sky] = LIGHT[name];
    Lighting.ClockTime = hour;
    Lighting.Ambient = ambient;
    Lighting.FogColor = sky;
    Lighting.OutdoorAmbient = ambient.Lerp(C.moon, 0.13);
    Lighting.Brightness = name === 'Field' ? 2.45 : 1.1;
    Lighting.ExposureCompensation = name === 'Pool' ? 0.12 : -0.06;
    Lighting.FogStart = name === 'Field' ? 123 : 52;
    const innerFog = name === 'Park' ? 157 : 225;
    Lighting.FogEnd = name === 'Field' ? 364 : innerFog;
    this.name = name;
    this.heard.clear();
    this.arrival = pose?.Position;
    this.ready = os.clock() + 0.52;
    this.score.enter(name);
  }

  approach(pos: Vector3, doors: BasePart[], unlocked: boolean) {
    this.score.quiet(this.name === 'Field' && unlocked && pos.Z < -95);
    if (this.score.silent || os.clock() < this.ready) {
      return;
    }
    let best: BasePart | undefined;
    let room: SceneId | undefined;
    let dist = 21;
    for (const part of doors) {
      const dest = part.GetAttribute('Beyond');
      if (!part.Parent || !isScene(dest)) {
        continue;
      }
      // La puerta por la que se sale espera hasta que la persona se aleje.
      if (!this.heard.has(dest)) {
        this.score.prepare(dest);
        this.heard.set(dest, this.arrival !== undefined && part.Position.sub(this.arrival).Magnitude < 12);
      }
      const d = pos.sub(part.Position).Magnitude;
      if (d > 28) {
        this.heard.set(dest, false);
      } else if (d < dist && !this.heard.get(dest)) {
        best = part;
        room = dest;
        dist = d;
      }
    }
    if (best && room) {
      this.heard.set(room, true);
      this.hint(best, room);
    }
  }
}
