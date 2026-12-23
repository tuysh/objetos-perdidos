// La interpretación continúa al volver. Solo el ambiente se repite en bucle.
import { Debris, SoundService } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import type { SceneId } from 'game/shared/dream/Map';
import { AudioCache } from './AudioCache';
import { fade, type Mix } from './Mix';

type Track = [reverb: Enum.ReverbType, air: string, gain: number, music?: string, level?: number];
const R = Enum.ReverbType;
const TRACKS: Record<SceneId, Track> = {
  Field: [R.Plain, 'amb.wind', 0.111, 'mus.campo', 0.22],
  Hall: [R.CarpettedHallway, 'amb.hum', 0.027, 'mus.waltz', 0.3],
  Pool: [R.StoneRoom, 'amb.sewer', 0.126],
  School: [R.Room, 'amb.day', 0.075],
  Park: [R.Forest, 'amb.night', 0.042, 'mus.nocturne', 0.19],
  Gallery: [R.Hallway, 'amb.hum', 0.022, 'mus.gnossienne', 0.2],
  Party: [R.LivingRoom, 'amb.drone', 0.063, 'mus.cradle', 0.3],
  Station: [R.Auditorium, 'amb.drone', 0.094],
  Beach: [R.Hangar, 'amb.wind', 0.083],
  Bedroom: [R.LivingRoom, 'amb.day', 0.045, 'mus.musicbox', 0.21],
};
const FADE = 1.65;
const REST = 48;

interface Piece {
  sound: Sound;
  level: number;
  playing: boolean;
  paused: boolean;
  finishing: boolean;
  resting: boolean;
  serial: number;
}

export class Score {
  private readonly cache = new AudioCache();
  private readonly pieces = new Map<string, Piece>();
  private air?: Sound;
  private current?: Piece;
  private focusId = 0;
  silent = false;

  constructor(readonly mix: Mix) {}

  start() {
    this.mix.start();
    for (const id of ['ui.page', 'step.wood.1', 'voice.eco.1', 'amb.hum']) {
      this.cache.prepare(id);
    }
    this.prepare('Field');
  }

  prepare(room: SceneId) {
    const [, air, , music] = TRACKS[room];
    this.cache.prepare(air);
    this.cache.prepare(music);
  }

  private play(piece: Piece) {
    if (piece.resting) {
      return;
    }
    const sound = piece.sound;
    if (piece.paused) {
      sound.Resume();
    } else if (!piece.playing) {
      sound.Volume = 0;
      sound.Play();
    }
    piece.playing = true;
    piece.paused = false;
    piece.finishing = false;
    fade(sound, piece.level, FADE);
  }

  private pieceFor(name?: string, level?: number) {
    if (!name || level === undefined) {
      return undefined;
    }
    const existing = this.pieces.get(name);
    if (existing) {
      return existing;
    }
    const sound = Sfx.make(name, SoundService, { volume: 0, looped: false, group: this.mix.music });
    const piece: Piece = {
      sound,
      level,
      playing: false,
      resting: false,
      paused: false,
      finishing: false,
      serial: 0,
    };
    this.pieces.set(name, piece);
    sound.Ended.Connect(() => {
      piece.playing = false;
      piece.resting = true;
      task.delay(REST, () => {
        piece.resting = false;
        if (this.current === piece && !this.silent) {
          this.play(piece);
        }
      });
    });
    return piece;
  }

  private pause(piece?: Piece) {
    if (!piece?.playing) {
      return;
    }
    fade(piece.sound, 0, FADE);
    const serial = ++piece.serial;
    task.delay(FADE, () => {
      // Si cruza y vuelve a salir mientras baja el volumen, solo manda el último fundido.
      if (this.current !== piece && piece.serial === serial && piece.playing) {
        piece.sound.Pause();
        piece.playing = false;
        piece.paused = true;
      }
    });
  }

  // Si el usuario silenció las pistas, el fondo no baja al aparecer un subtítulo.
  focus(seconds: number) {
    if (this.silent) {
      return;
    }
    const serial = ++this.focusId;
    const gain = this.mix.level('effects') / 100;
    fade(this.mix.bed, 1 - 0.58 * gain, 0.18);
    task.delay(seconds, () => {
      if (this.focusId === serial) {
        fade(this.mix.bed, 1, 0.96);
      }
    });
  }

  quiet(on: boolean) {
    if (this.silent === on) {
      return;
    }
    this.focusId++;
    this.silent = on;
    fade(this.mix.bed, on ? 0 : 1, FADE);
    if (!on && this.current && !this.current.playing) {
      this.play(this.current);
    }
  }

  update() {
    const piece = this.current;
    if (!piece?.playing || piece.finishing) {
      return;
    }
    const sound = piece.sound;
    const left = (sound.PlaybackRegion.Max - sound.TimePosition) / sound.PlaybackSpeed;
    if (left < 2.6) {
      piece.finishing = true;
      fade(sound, 0, math.max(0.05, left - 0.08));
    }
  }

  enter(name: SceneId) {
    const [reverb, air, gain, music, level] = TRACKS[name];
    SoundService.AmbientReverb = reverb;
    if (this.air?.Name !== air) {
      if (this.air) {
        fade(this.air, 0, FADE);
        Debris.AddItem(this.air, FADE + 0.2);
      }
      this.air = Sfx.loop(air, SoundService, { volume: 0, group: this.mix.air });
    }
    fade(this.air, gain, FADE);
    const nextPiece = this.pieceFor(music, level);
    if (this.current !== nextPiece) {
      this.pause(this.current);
      this.current = nextPiece;
      if (nextPiece) {
        this.play(nextPiece);
      }
    }
    if (this.silent) {
      this.quiet(false);
    } else {
      this.focusId++;
      fade(this.mix.bed, 1, 0.85);
    }
  }
}
