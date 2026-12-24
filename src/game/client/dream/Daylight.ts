// La exposición se aplica antes de la película. Cada cliente conserva su
// elección y recupera la luz de los interiores al salir de las salas claras.
import { Lighting } from '@rbxts/services';
import { DREAM_DAYLIGHT as light } from 'game/shared/Config';
import type { SceneId } from 'game/shared/dream/Map';
import { album } from 'game/shared/story/Dream';

const exposure: Partial<Record<SceneId, number>> = light.exposure;
const offsets = { medium: 0, low: light.low, high: light.high };
type Level = keyof typeof offsets;
const nextLevel: Record<Level, Level> = { medium: 'low', low: 'high', high: 'medium' };

export class Daylight {
  private level: Level = 'medium';
  private readonly diffuse = Lighting.EnvironmentDiffuseScale;
  private readonly sky = Lighting.FindFirstChildOfClass('Sky') ?? new Instance('Sky');
  private readonly localSky = this.sky.Parent === undefined;
  private readonly sunSize = this.sky.SunAngularSize;
  private readonly template: PostEffect[] = [];
  private room: SceneId = 'Field';

  constructor() {
    // Rojo puede dejar el Bloom y los rayos de la plantilla de Studio. Solo
    // apartar los que estaban encendidos y conservan su nombre de plantilla.
    for (const effect of Lighting.GetChildren()) {
      const bloom = effect.IsA('BloomEffect') && effect.Name === 'Bloom';
      const rays = effect.IsA('SunRaysEffect') && effect.Name === 'SunRays';
      if ((bloom || rays) && effect.Enabled) {
        this.template.push(effect);
      }
    }
    this.enter('Field');
  }

  label() {
    return album[this.level];
  }

  cycle() {
    this.level = nextLevel[this.level];
    this.expose();
    return this.label();
  }

  active() {
    return exposure[this.room] !== undefined;
  }

  private expose() {
    const base = exposure[this.room];
    Lighting.ExposureCompensation = base === undefined ? -0.06 : base + offsets[this.level];
  }

  enter(room: SceneId) {
    this.room = room;
    const day = this.active();
    Lighting.Brightness = room === 'Field' ? light.sun : 1.1;
    Lighting.EnvironmentDiffuseScale = day ? math.min(this.diffuse, light.diffuse) : this.diffuse;
    this.sky.SunAngularSize = day ? math.min(this.sunSize, light.sunSize) : this.sunSize;
    if (this.localSky) {
      this.sky.Parent = day ? Lighting : undefined;
    }
    for (const effect of this.template) {
      if (effect.Parent === Lighting) {
        effect.Enabled = !day;
      }
    }
    this.expose();
  }
}
