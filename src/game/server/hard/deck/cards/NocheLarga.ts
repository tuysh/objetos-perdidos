// La noche larga (docs/modo-dificil.md, sección 9): la noche dura 60 s más.
// Bono del amanecer x1.5.
import { DayNight } from 'game/server/cycle/DayNight';
import type { DeckEvent, EventContext } from 'game/server/cycle/events/DeckEvent';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { HardEventCopy } from 'game/shared/story/hard/HardEventCopy';

class NocheLargaEvent implements DeckEvent {
  start(_context: EventContext) {
    DayNight.extendNight(Config.EVENT.NocheLarga.extraSeconds);
    Run.nightFlags.dawnMult = Config.EVENT.NocheLarga.dawnMult;
    Remotes.Notify.fireAll(HardEventCopy.lines.nocheLarga);
  }
}

export const NocheLarga = new NocheLargaEvent();
