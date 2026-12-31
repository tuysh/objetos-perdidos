import { at, type Floor } from 'common/client/animation/Footsteps';
import { EVENT } from 'game/shared/Config';
import { readWorld } from 'game/shared/WorldState';

// SewerBuilding dibuja los charcos sin colisión ni consultas. Solo al tocar
// ese suelo comprobamos el contorno de las piezas reales del laberinto.
function wet(hit: RaycastResult) {
  const floor = hit.Instance;
  const sewer = floor.Parent;
  if (floor.Name !== 'Floor' || sewer?.Name !== 'Sewer') return false;
  for (const slab of sewer.GetChildren()) {
    if (slab.Name !== 'Water' || !slab.IsA('BasePart')) continue;
    const offset = hit.Position.sub(slab.Position);
    if (math.abs(offset.X) * 2 <= slab.Size.X && math.abs(offset.Z) * 2 <= slab.Size.Z) return true;
  }
  return false;
}

export function playSurvivalStep(
  root: BasePart,
  hit: RaycastResult | undefined,
  base: Floor,
  volume: number,
  isLocal: boolean,
) {
  const level = readWorld('Silence') ? volume * EVENT.SilencioTotal.stepNoiseMult : volume;
  at(root, hit && wet(hit) ? 'water' : base, level, isLocal ? 10 : 6, 50);
}
