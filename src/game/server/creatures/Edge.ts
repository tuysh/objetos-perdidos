// Un punto al azar en el borde del mapa (Y = 0). Lo usan Creature (el hijo normal) y
// hard/hunt (el respiro y las apariciones del hijo difícil).
import * as Config from 'game/shared/Config';

export function edgePosition(): Vector3 {
  const half = Config.MAP_SIZE / 2 - 5;
  const along = math.random(-half, half);
  const side = math.random(1, 4);
  if (side === 1) {
    return new Vector3(half, 0, along);
  }
  if (side === 2) {
    return new Vector3(-half, 0, along);
  }
  if (side === 3) {
    return new Vector3(along, 0, half);
  }
  return new Vector3(along, 0, -half);
}
