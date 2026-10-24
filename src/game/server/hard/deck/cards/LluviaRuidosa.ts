// Lluvia ruidosa (docs/modo-dificil.md, sección 9): el ruido general baja un 50 %,
// pero tampoco se oye la respiración del hijo. Venta x1.2 ese día.
import type { DeckEvent, EventContext } from 'game/server/cycle/events/DeckEvent';
import { Noise } from 'game/server/hard/Noise';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { HardEventCopy } from 'game/shared/story/hard/HardEventCopy';
import { writeWorld } from 'game/shared/WorldState';

const SCALE_KEY = 'lluvia_ruidosa';

class LluviaRuidosaEvent implements DeckEvent {
  start(_context: EventContext) {
    Run.dayFlags.sellMult = Config.EVENT.LluviaRuidosa.sellMult;
    Noise.setScale(SCALE_KEY, Config.EVENT.LluviaRuidosa.noiseScale);
    writeWorld('BreathRange', 0);
    Remotes.Notify.fireAll(HardEventCopy.lines.lluviaRuidosa);
  }

  stop() {
    Noise.clearScale(SCALE_KEY);
    writeWorld('BreathRange', Config.HardMode.BREATH_HEAR_DIST);
  }
}

export const LluviaRuidosa = new LluviaRuidosaEvent();
