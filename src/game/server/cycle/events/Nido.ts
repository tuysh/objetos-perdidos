// El Nido se abre (docs/diseno-loop.md, 6.1): el cráter de pasto negro con ropa y huesos y, si el
// encargo de la Oculista está activo, su ojo. Si te quedas dentro, el hijo despierta. Ver npcs/Nest.
import { Nest } from 'game/server/npcs/Nest';
import type { DeckEvent } from './DeckEvent';

export const NidoEvent: DeckEvent = {
  start() {
    Nest.open();
  },
  stop() {
    Nest.close();
  },
};
