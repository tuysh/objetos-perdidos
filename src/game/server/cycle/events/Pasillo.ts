// Puerta al Pasillo (docs/diseno-loop.md, 6.1): una puerta del campo lleva al Pasillo (puertas 204,
// el cuadro ¿ERES TÚ?). Botín raro o algo que corre detrás de las puertas y, al final, la
// Estampilla (una vez por partida). Ver world/Liminal.
import { Liminal } from 'game/server/world/Liminal';
import type { DeckEvent } from './DeckEvent';

export const PasilloEvent: DeckEvent = {
  start() {
    Liminal.setSpecialDoor('hallway');
  },
  stop() {
    Liminal.setSpecialDoor();
  },
};
