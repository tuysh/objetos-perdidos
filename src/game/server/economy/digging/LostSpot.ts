// El lugar del destello (docs/diseno-loop.md, sección 7): donde está escondido el siguiente objeto
// perdido. De noche los destellos lo señalan, el detector lo marca como "lost" y cavar ahí lo da
// seguro. Cada lugar nuevo sale de su propia semilla, así que nunca repite el anterior.
import { Run } from 'game/server/run/Run';
import { groundPoint, randomFieldPoint } from './Field';

export class LostSpot {
  current?: Vector3; // en Y = 0; undefined si no queda nada por encontrar
  private spotsMade = 0;

  pickNew() {
    if (Run.freeLost().size() === 0) {
      this.current = undefined;
      return;
    }
    this.spotsMade += 1;
    this.current = randomFieldPoint(Run.rng('lostSpot', this.spotsMade));
  }

  // El punto sobre el suelo.
  position(): Vector3 | undefined {
    return this.current
      ? groundPoint(this.current.X, this.current.Z)
      : undefined;
  }

  // Partida nueva: la semilla vuelve a empezar.
  reset() {
    this.current = undefined;
    this.spotsMade = 0;
  }
}
