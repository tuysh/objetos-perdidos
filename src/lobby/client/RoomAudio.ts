// La manta y el zumbido de los tubos solo se mezclan para quien abre el billete.
import { SoundService, TweenService } from '@rbxts/services';
import * as Foley from 'common/client/Foley';
import * as Sfx from 'common/shared/Sfx';

const FADE = 0.65;
const ROAD_VOLUME = 0.08;
const HUM_VOLUME = 0.065;

export class RoomAudio {
  private inside = false;
  private bed = Sfx.loop('amb.day', SoundService, { volume: ROAD_VOLUME, speed: 0.72 });

  enter(inside: boolean) {
    if (inside === this.inside) {
      return;
    }
    this.inside = inside;
    const previous = this.bed;
    const fade = new TweenInfo(FADE);
    TweenService.Create(previous, fade, { Volume: 0 }).Play();
    task.delay(FADE, () => previous.Destroy());
    this.bed = inside
      ? Sfx.loop('amb.hum', SoundService, { volume: 0, speed: 0.8 })
      : Sfx.loop('amb.day', SoundService, { volume: 0, speed: 0.72 });
    if (inside) {
      Sfx.play(Foley.sound('foley.quilt', 'step.fabric'), { volume: 0.18, vary: 0.07 });
    }
    TweenService.Create(this.bed, fade, { Volume: inside ? HUM_VOLUME : ROAD_VOLUME }).Play();
  }
}
