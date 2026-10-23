// El hijo madruga (docs/diseno-loop.md, 6.1): la noche empieza antes y el aviso de atardecer es
// corto. Recompensa: el bono del amanecer siguiente se multiplica (lo cobra cycle/Nights).

import { DayNight } from 'game/server/cycle/DayNight';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { EventCopy } from 'game/shared/story/EventCopy';
import type { DeckEvent } from './DeckEvent';

export const MadrugaEvent: DeckEvent = {
  start() {
    const numbers = Config.EVENT.Madruga;
    DayNight.shortenDay(numbers.earlier, numbers.dusk);
    Run.nightFlags.dawnMult = numbers.bonusMult;
    Remotes.Notify.fireAll(EventCopy.lines.madruga);
  },
};
