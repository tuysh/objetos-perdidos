// La cola ya sabe qué cuarto ocupa cada persona. No hace falta sondear el mapa.
import { SoundService, TweenService } from '@rbxts/services';
import * as Foley from 'common/client/Foley';
import type { FoleyName } from 'common/shared/PaisajeAtlas';
import * as Sfx from 'common/shared/Sfx';
import { BEDROOMS, type RoomThemeId } from 'lobby/shared/Config';

// Ambiente, acento al entrar, alternativa publicada y volumen (no está en el anexo).
const ROOMS: Record<RoomThemeId, [string, FoleyName, string, number]> = {
  dreamcore: ['amb.day', 'foley.quilt', 'step.fabric', 0.08],
  aero: ['amb.sewer', 'foley.water', 'splash', 0.055],
  vaporwave: ['amb.hum', 'foley.pivot', 'switch', 0.09],
  kidcore: ['amb.day', 'foley.paper', 'ui.page', 0.12],
};
const FADE = 0.65;

export class RoomAudio {
  private current = 0;
  private bed = Sfx.loop('amb.hum', SoundService, { volume: 0.065, speed: 0.8 });

  enter(size: number) {
    if (size === this.current) return;
    this.current = size;
    const previous = this.bed;
    const fade = new TweenInfo(FADE);
    TweenService.Create(previous, fade, { Volume: 0 }).Play();
    task.delay(FADE, () => previous.Destroy());
    const room = BEDROOMS.find((entry) => entry.size === size);
    let target = 0.065;
    if (room) {
      const [loop, accent, fallback, level] = ROOMS[room.theme];
      this.bed = Sfx.loop(loop, SoundService, { volume: 0, speed: room.theme === 'dreamcore' ? 0.72 : 1 });
      Sfx.play(Foley.sound(accent, fallback), { volume: 0.18, vary: 0.07 });
      target = level;
    } else {
      this.bed = Sfx.loop('amb.hum', SoundService, { volume: 0, speed: 0.8 });
    }
    TweenService.Create(this.bed, fade, { Volume: target }).Play();
  }
}
