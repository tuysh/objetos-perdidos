// El Cartero (docs/diseno-loop.md, 6.1): aparece con un encargo (llevar un sobre a un marco antes
// del atardecer). Con la Estampilla del Pasillo da la Carta y el hijo se lo lleva. Ver npcs/Cartero.
import { Cartero } from 'game/server/npcs/Cartero';
import { isTaken } from 'game/server/npcs/NpcKit';
import type { DeckEvent } from './DeckEvent';

export const CarteroEvent: DeckEvent = {
  eligible() {
    return !isTaken('Cartero'); // el hijo se lo llevó: no vuelve en esta partida
  },
  start() {
    Cartero.spawn();
  },
  stop() {
    Cartero.despawn();
  },
};
