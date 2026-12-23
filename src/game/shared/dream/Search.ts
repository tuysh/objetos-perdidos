// El resguardo solo llega al álbum cuando alguien sigue la sombra.
import { VIGIL } from 'game/shared/Config';
import type { Marks } from './Album';

export function ticket(flags: Marks) {
  for (let i = 1; i <= VIGIL.tags; i++) {
    if (flags[`Ticket${i}`]) {
      return i;
    }
  }
  return undefined;
}

// Cada parada se expresa respecto al lugar donde duerme la brújula.
// El cliente interpola el haz. El servidor solo acepta la parada activa.
export function litSand(target: Vector3, step: number) {
  const east = target.X > 0;
  if (step === 0) {
    return target.add(new Vector3(east ? -10 : 17, 0, -36));
  }
  if (step === 1) {
    return target.add(new Vector3(east ? 6 : -7, 0, -18));
  }
  return target;
}

export function stop(flags: Marks) {
  if (flags.Beacon) {
    return 2;
  }
  return flags.Surf ? 1 : 0;
}
