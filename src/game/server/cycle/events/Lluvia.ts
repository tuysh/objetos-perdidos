// Lluvia de cosas (docs/diseno-loop.md, 6.1): el doble de objetos sueltos en el campo. Dinero rápido.

import { Digging } from 'game/server/economy/Digging';
import * as Config from 'game/shared/Config';
import type { DeckEvent } from './DeckEvent';

export const LluviaEvent: DeckEvent = {
  start() {
    // Los del día ya están tirados: se agregan los que faltan para llegar a looseMult veces
    Digging.addLoose(
      Config.LOOSE_ITEMS_PER_DAY * (Config.EVENT.Lluvia.looseMult - 1),
    );
  },
};
