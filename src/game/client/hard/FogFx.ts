// Efectos visuales de niebla en el cliente (docs/modo-dificil.md, sección 8).
// Ajusta Lighting (FogStart, FogEnd) y Atmosphere.Density cuando la niebla está activa (~30 studs).
import { Lighting, TweenService } from '@rbxts/services';
import { onWorldChanged, readWorld } from 'game/shared/WorldState';

const NORMAL_FOG_START = 0;
const NORMAL_FOG_END = 100000;
const NORMAL_DENSITY = 0.42;

export function startFogFx() {
  const atmosphere = Lighting.FindFirstChildOfClass('Atmosphere');

  const update = (active: boolean) => {
    const info = new TweenInfo(3);
    const targetFogStart = active ? 5 : NORMAL_FOG_START;
    const targetFogEnd = active ? 35 : NORMAL_FOG_END;
    const targetDensity = active ? 0.75 : NORMAL_DENSITY;

    TweenService.Create(Lighting, info, {
      FogStart: targetFogStart,
      FogEnd: targetFogEnd,
    }).Play();

    if (atmosphere) {
      TweenService.Create(atmosphere, info, {
        Density: targetDensity,
      }).Play();
    }
  };

  update(readWorld('Fog') === true);
  onWorldChanged('Fog', (active) => {
    update(active === true);
  });
}
