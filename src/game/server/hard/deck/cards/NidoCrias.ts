// Nido de crías (docs/modo-dificil.md, sección 9): esa noche hay 2 hijos chicos
// de manada en vez de 1. Bono del amanecer x1.5.
import type { DeckEvent, EventContext } from 'game/server/cycle/events/DeckEvent';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { HardEventCopy } from 'game/shared/story/hard/HardEventCopy';

class NidoCriasEvent implements DeckEvent {
  start(_context: EventContext) {
    Run.nightFlags.packExtra = true;
    Run.nightFlags.dawnMult = Config.EVENT.NidoCrias.dawnMult;
    Remotes.Notify.fireAll(HardEventCopy.lines.nidoCrias);
  }
}

export const NidoCrias = new NidoCriasEvent();
