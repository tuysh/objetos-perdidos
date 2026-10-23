// Mesa para tres (docs/diseno-loop.md, 6.2): la mesa de Sol amanece puesta para tres. Quitar el
// tercer plato (va a la bolsa y vale EVENT.MesaTres.plateValue; Víctima +10) o dejarlo (a mediodía
// Eco le trae a cada uno un objeto raro; Verdad +10). Fragmento "mesa_tres" en cuanto se decide.
import { Players, Workspace } from '@rbxts/services';
import { Companion } from 'game/server/creatures/Companion';
import { DayNight } from 'game/server/cycle/DayNight';
import { PlayerData } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import { World } from 'game/server/world/World';
import * as RefugeLook from 'game/shared/appearances/Refuge';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { EventCopy } from 'game/shared/story/EventCopy';
import { cardPrompt } from './CardKit';
import type { DeckEvent } from './DeckEvent';

const PROMPT_OFFSET = new Vector2(0, -72); // que no tape el prompt de entregar de la mesa
const NOON = 0.5; // fracción del día
const NOON_CHECK_SECONDS = 1;
const VICTIM_TAKEN = 10;
const TRUTH_LEFT = 10;

class TableForThreeCard implements DeckEvent {
  private folder?: Folder;
  private decided = true; // ya se quitó el plato, ya fue mediodía o terminó el día

  start() {
    const solTable = World.solTable;
    if (!solTable) {
      return;
    }
    this.decided = false;
    const folder = new Instance('Folder');
    folder.Name = 'MesaParaTres';
    folder.Parent = Workspace;
    this.folder = folder;
    const plates = solTable.plates.map((cf) => {
      return RefugeLook.plate(cf, folder);
    });
    const prompt = cardPrompt(plates[2], {
      action: EventCopy.prompts.plateTake,
      hold: 0.5,
      distance: 8,
    });
    prompt.UIOffset = PROMPT_OFFSET;
    prompt.Triggered.Connect((player) => {
      return this.takePlate(player);
    });
    task.spawn(() => {
      return this.waitForNoon();
    });
  }

  stop() {
    this.decided = true;
    this.removePlates();
  }

  private takePlate(player: Player) {
    if (this.decided) {
      return;
    }
    const plate: Config.BagItem = {
      id: 'Plato',
      name: Config.ITEMS.Plato.name,
      value: Config.EVENT.MesaTres.plateValue,
      tier: 'fixed',
    };
    if (!PlayerData.addToBag(player, plate)) {
      Remotes.DigResult.fireClient(player, {
        kind: 'bagfull',
      });
      return;
    }
    this.decided = true;
    this.removePlates();
    Run.addMeter(-VICTIM_TAKEN);
    Run.fragment('mesa_tres');
    Remotes.Notify.fireAll(EventCopy.lines.plateTaken);
  }

  // Si a mediodía nadie quitó el plato, Eco le trae algo raro a cada uno (los platos se quedan).
  private waitForNoon() {
    while (
      !this.decided &&
      DayNight.getPhase() === 'Day' &&
      DayNight.progress() < NOON
    ) {
      task.wait(NOON_CHECK_SECONDS);
    }
    if (this.decided || DayNight.getPhase() !== 'Day') {
      return;
    }
    this.decided = true;
    for (const player of Players.GetPlayers()) {
      Companion.bring(player, 'rare');
    }
    Run.addMeter(TRUTH_LEFT);
    Run.fragment('mesa_tres');
    Remotes.Notify.fireAll(EventCopy.lines.plateLeft);
  }

  private removePlates() {
    this.folder?.Destroy();
    this.folder = undefined;
  }
}

export const MesaTresEvent = new TableForThreeCard();
