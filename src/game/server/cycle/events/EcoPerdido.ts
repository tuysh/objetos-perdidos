// Eco se pierde (docs/diseno-loop.md, 6.1): Eco no está al amanecer; se le oye repetir lo que
// hiciste. Sin Eco no hay R ni F hasta encontrarlo; al encontrarlo, su siguiente olfateo marca un
// objeto perdido cercano. Todo eso vive en creatures/Companion y creatures/Eco.

import { Companion } from 'game/server/creatures/Companion';
import { Run } from 'game/server/run/Run';
import { Remotes } from 'game/shared/Remotes';
import { EventCopy } from 'game/shared/story/EventCopy';
import type { DeckEvent } from './DeckEvent';

export const EcoPerdidoEvent: DeckEvent = {
  eligible() {
    return !Run.hasMod('SinEco');
  },
  start() {
    Companion.loseAll();
    Remotes.Notify.fireAll(EventCopy.lines.ecoGone);
  },
  stop() {
    Companion.findAll(); // al anochecer vuelve solo, aunque nadie lo haya encontrado
  },
};
