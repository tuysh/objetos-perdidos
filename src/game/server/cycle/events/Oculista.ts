// La Oculista (docs/diseno-loop.md, 6.1): prueba de la vista (destellos más precisos esa noche) y
// el encargo de su ojo del Nido. Ver npcs/Oculista.
import { isTaken } from 'game/server/npcs/NpcKit';
import { Oculista } from 'game/server/npcs/Oculista';
import type { DeckEvent } from './DeckEvent';

export const OculistaEvent: DeckEvent = {
  eligible() {
    return !isTaken('Oculista'); // el hijo se la llevó: no vuelve en esta partida
  },
  start() {
    Oculista.spawn();
  },
  stop() {
    Oculista.despawn();
  },
};
