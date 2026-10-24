// Escondite nuevo (docs/modo-dificil.md, sección 9): aparece un escondite en el campo
// sin historial previo que el hijo todavía no conoce.
import type { DeckEvent, EventContext } from 'game/server/cycle/events/DeckEvent';
import { randomFieldPoint } from 'game/server/economy/digging/Field';
import { Hideouts } from 'game/server/hard/shelter/Hideouts';
import { TerrainGen } from 'game/server/world/TerrainGen';
import { Remotes } from 'game/shared/Remotes';
import { HardEventCopy } from 'game/shared/story/hard/HardEventCopy';

class EsconditeNuevoEvent implements DeckEvent {
  private fieldHideoutId?: string;

  start(context: EventContext) {
    this.removeCurrent();

    const pt = randomFieldPoint(context.rng);
    const groundY = TerrainGen.groundAt(pt.X, pt.Z);
    const pos = new Vector3(pt.X, groundY, pt.Z);

    this.fieldHideoutId = Hideouts.spawnField(pos);
    Remotes.Notify.fireAll(HardEventCopy.lines.esconditeNuevo);
  }

  stop() {
    this.removeCurrent();
  }

  private removeCurrent() {
    if (this.fieldHideoutId) {
      Hideouts.removeField(this.fieldHideoutId);
      this.fieldHideoutId = undefined;
    }
  }
}

export const EsconditeNuevo = new EsconditeNuevoEvent();
