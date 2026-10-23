// Puerta a la Habitación amarilla (docs/diseno-loop.md, 6.1): un marco del campo lleva al Nivel 0.
// Adentro el tiempo de afuera corre más rápido y hay objetos poco comunes o raros. Ver world/Liminal.
import { Liminal } from 'game/server/world/Liminal';
import type { DeckEvent } from './DeckEvent';

export const HabitacionEvent: DeckEvent = {
  start() {
    Liminal.setSpecialDoor('pocket');
  },
  stop() {
    Liminal.setSpecialDoor();
  },
};
