// Día tranquilo (docs/diseno-loop.md, 6.1): nada especial; Eco habla un poco más. Un respiro.

import { Companion } from 'game/server/creatures/Companion';
import { Remotes } from 'game/shared/Remotes';
import { EventCopy } from 'game/shared/story/EventCopy';
import type { DeckEvent } from './DeckEvent';

export const TranquiloEvent: DeckEvent = {
  start() {
    Companion.setChatty(true);
    Remotes.Notify.fireAll(EventCopy.lines.tranquilo);
  },
  stop() {
    Companion.setChatty(false);
  },
};
