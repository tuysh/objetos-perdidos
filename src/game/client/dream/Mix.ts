import { SoundService, TweenService } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';

export type Channel = 'music' | 'air' | 'effects';
export const CHANNELS: Channel[] = ['music', 'air', 'effects'];

function group(name: string, parent: Instance = SoundService) {
  const channel = new Instance('SoundGroup');
  channel.Name = name;
  channel.Volume = 1;
  channel.Parent = parent;
  return channel;
}

export function fade(channel: SoundGroup | Sound, volume: number, seconds: number) {
  TweenService.Create(channel, new TweenInfo(seconds), { Volume: volume }).Play();
}

// Se crea una sola vez al entrar en el capítulo. Fundidos y preferencias no se pisan.
export class Mix {
  readonly bed = group('DreamAmbience');
  readonly music = group('Music', this.bed);
  readonly air = group('Air', this.bed);
  readonly effects = group('DreamEffects');
  private readonly world = group('World', this.effects);
  private readonly levels: Record<Channel, number> = { music: 100, air: 100, effects: 100 };

  start() {
    Sfx.setDefaultGroup(this.world);
  }

  private set(key: Channel, percent: number) {
    this.levels[key] = percent;
    fade(this[key], percent / 100, 0.1);
  }

  level(key: Channel) {
    return this.levels[key];
  }

  adjust(key: Channel, delta: number) {
    this.set(key, math.clamp(this.levels[key] + delta, 0, 100));
  }

  reset() {
    for (const key of CHANNELS) {
      this.set(key, 100);
    }
  }

  // En el último plano se oye el giro de la puerta, al volumen elegido para efectos.
  isolate(on: boolean) {
    fade(this.world, on ? 0 : 1, 0.14);
  }
}
