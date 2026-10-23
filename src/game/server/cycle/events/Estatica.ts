// Estática (docs/diseno-loop.md, 6.1): el detector no pita en todo el día y las pantallas tienen
// estática (el cliente lo sabe por el atributo DayEvent). A cambio, puntos brillantes de más.

import { Digging } from 'game/server/economy/Digging';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { EventCopy } from 'game/shared/story/EventCopy';
import type { DeckEvent } from './DeckEvent';

export const EstaticaEvent: DeckEvent = {
  start() {
    Run.dayFlags.detectorSilenced = true;
    Digging.addGlints(Config.EVENT.Estatica.extraGlints);
    Remotes.Notify.fireAll(EventCopy.lines.estatica);
  },
};
