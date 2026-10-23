// Alcantarilla (docs/diseno-loop.md, 6.1): aparece la entrada. Laberinto con una mejora gratis al
// fondo (eliges entre 2); al tomarla sale el Ahogado. Esa noche, destellos más precisos.
// Todo eso vive en creatures/Sewer.
import { Sewer } from 'game/server/creatures/Sewer';
import type { DeckEvent } from './DeckEvent';

export const AlcantarillaEvent: DeckEvent = {
  start() {
    Sewer.placeEntrance();
  },
  stop() {
    Sewer.removeEntrance();
  },
};
