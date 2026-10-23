// Día de pago (docs/diseno-loop.md, 6.1): todo se vende a +50 % solo hoy (lo lee economy/Shop).

import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import type { DeckEvent } from './DeckEvent';

export const PagoEvent: DeckEvent = {
  start() {
    Run.dayFlags.sellBonus = Config.EVENT.Pago.sellBonus;
  },
};
