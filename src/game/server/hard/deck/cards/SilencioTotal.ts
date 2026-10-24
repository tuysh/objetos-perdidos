// Silencio total (docs/modo-dificil.md, sección 9): sin sonido ambiente. Los pasos suenan
// 50 % más pero las señales del hijo se oyen el doble de lejos. Bono de amanecer x1.3.
import type { DeckEvent, EventContext } from 'game/server/cycle/events/DeckEvent';
import { Noise } from 'game/server/hard/Noise';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { HardEventCopy } from 'game/shared/story/hard/HardEventCopy';
import { writeWorld } from 'game/shared/WorldState';

class SilencioTotalEvent implements DeckEvent {
  start(_context: EventContext) {
    writeWorld('Silence', true);
    const stepMult = Config.EVENT.SilencioTotal.stepNoiseMult;
    Noise.setKindScale('walk', stepMult);
    Noise.setKindScale('run', stepMult);
    Noise.setKindScale('crouch', stepMult);
    writeWorld('BreathRange', Config.HardMode.BREATH_HEAR_DIST * Config.EVENT.SilencioTotal.breathDistMult);
    Run.nightFlags.dawnMult = Config.EVENT.SilencioTotal.dawnMult;
    Remotes.Notify.fireAll(HardEventCopy.lines.silencioTotal);
  }

  stop() {
    writeWorld('Silence', false);
    Noise.clearKindScale('walk');
    Noise.clearKindScale('run');
    Noise.clearKindScale('crouch');
    writeWorld('BreathRange', Config.HardMode.BREATH_HEAR_DIST);
  }
}

export const SilencioTotal = new SilencioTotalEvent();
