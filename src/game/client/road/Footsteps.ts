import { at, type Floor } from 'common/client/animation/Footsteps';
import * as Sfx from 'common/shared/Sfx';
import { ROAD } from 'game/shared/Config';

// Ganancia al correr y apoyo del puente (no está en el anexo).
const RUN_GAIN = 0.22;

// En la pasarela, el soporte de hormigón lleva una cubierta metálica.
// El puente conserva la superficie de asfalto sobre una estructura hueca.
export function playStep(
  root: BasePart,
  hit: RaycastResult | undefined,
  base: Floor,
  volume: number,
  isLocal: boolean,
  speed: number,
) {
  const part = hit?.Instance;
  let floor = base;
  if (part?.Name === 'Service') floor = 'metal';
  if (part?.Name === 'Landing') floor = 'wood';
  const minDistance = isLocal ? 10 : 6;
  const run = math.clamp((speed - ROAD.walk) / (ROAD.run - ROAD.walk), 0, 1);
  at(root, floor, volume * (1 + RUN_GAIN * run), minDistance, 50);

  const zone = part?.Parent?.Name;
  if (floor === 'asphalt' && (zone === 'Bridge' || zone === 'First' || zone === 'Second')) {
    Sfx.at(root, 'step.wood', {
      volume: volume * 0.13,
      speed: 0.61,
      vary: 0.06,
      minDistance,
      maxDistance: 40,
    });
  }
}
