// Carteles SE BUSCA (docs/diseno-loop.md, 6.2): carteles en postes por el campo con la foto de la
// familia y una cara borrosa. Arrancar uno paga EVENT.SeBusca.each; quien arranca el último se
// lleva además allBonus. Cada cartel arrancado da el fragmento "se_busca" y Víctima +2.
import { Workspace } from '@rbxts/services';
import { PlayerData } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import { TerrainGen } from 'game/server/world/TerrainGen';
import * as EventProps from 'game/shared/appearances/EventProps';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { EventCopy } from 'game/shared/story/EventCopy';
import { cardPrompt } from './CardKit';
import type { DeckEvent, EventContext } from './DeckEvent';

const FIELD_MARGIN = 30; // studs desde el borde del mapa
const REFUGE_CLEARANCE = 70; // un cartel más cerca del centro se corre CLEARANCE_SHIFT en X y en Z
const CLEARANCE_SHIFT = 90;
const VICTIM_PER_POSTER = 2;

class WantedPostersCard implements DeckEvent {
  private folder?: Folder;
  private postersLeft = 0;

  start(context: EventContext) {
    const folder = new Instance('Folder');
    folder.Name = 'SeBusca';
    folder.Parent = Workspace;
    this.folder = folder;
    this.postersLeft = Config.EVENT.SeBusca.posters;
    const half = Config.MAP_SIZE / 2 - FIELD_MARGIN;
    for (let i = 0; i < Config.EVENT.SeBusca.posters; i++) {
      let x = context.rng.NextInteger(-half, half);
      let z = context.rng.NextInteger(-half, half);
      if (new Vector2(x, z).Magnitude < REFUGE_CLEARANCE) {
        x += CLEARANCE_SHIFT;
        z += CLEARANCE_SHIFT;
      }
      const turn = CFrame.Angles(0, context.rng.NextNumber() * 6, 0);
      this.putPoster(
        new CFrame(x, TerrainGen.groundAt(x, z), z).mul(turn),
        folder,
      );
    }
  }

  stop() {
    this.folder?.Destroy();
    this.folder = undefined;
  }

  private putPoster(cf: CFrame, folder: Folder) {
    const model = new Instance('Model');
    model.Name = 'Cartel';
    const paper = EventProps.poster(cf, model);
    model.Parent = folder;
    const prompt = cardPrompt(paper, {
      action: EventCopy.prompts.posterTear,
      object: EventCopy.poster.title,
      hold: 0.6,
      distance: 8,
    });
    prompt.Triggered.Connect((player) => {
      return this.tear(player, paper);
    });
  }

  // El poste se queda; el papel (con su prompt) se va.
  private tear(player: Player, paper: BasePart) {
    if (!paper.Parent) {
      return; // ya lo arrancó otro
    }
    paper.Destroy();
    this.postersLeft -= 1;
    const { each, allBonus } = Config.EVENT.SeBusca;
    PlayerData.addMoney(player, each);
    Run.addMeter(-VICTIM_PER_POSTER);
    Run.fragment('se_busca');
    Remotes.Notify.fireClient(player, EventCopy.lines.poster(each));
    if (this.postersLeft <= 0) {
      PlayerData.addMoney(player, allBonus);
      Remotes.Notify.fireAll(EventCopy.lines.posterAll(allBonus));
    }
  }
}

export const SeBuscaEvent = new WantedPostersCard();
