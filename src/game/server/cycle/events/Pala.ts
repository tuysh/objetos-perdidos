// La pala del cobertizo (docs/diseno-loop.md, 6.2): todo el día las palas cavan en un golpe
// (Digging lee Run.dayFlags.shedShovel), pero cada golpe suena a latido y Los Otros se detienen a
// mirarte. El primer golpe del día da el fragmento "la_pala" y Verdad +10.
import { Players } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import type { Connection } from 'common/shared/Signal';
import { Digging } from 'game/server/economy/Digging';
import { Others } from 'game/server/npcs/Others';
import { Run } from 'game/server/run/Run';
import { Remotes } from 'game/shared/Remotes';
import { EventCopy } from 'game/shared/story/EventCopy';
import type { DeckEvent } from './DeckEvent';

const SHOVEL_NAME = 'Pala'; // la herramienta que reparte Digging
const SHED_COLOR = Color3.fromRGB(96, 74, 62); // mango gastado, con tierra
const TRUTH_FIRST_DIG = 10;

// El mango de la pala que hay en la mochila o en la mano.
function shovelHandle(container: Instance | undefined): BasePart | undefined {
  const handle = container
    ?.FindFirstChild(SHOVEL_NAME)
    ?.FindFirstChild('Handle');
  return handle?.IsA('BasePart') ? handle : undefined;
}

class ShedShovelCard implements DeckEvent {
  private digConnection?: Connection;
  private firstDigDone = false;
  private readonly originalColors = new Map<BasePart, Color3>(); // mango pintado → su color

  start() {
    this.firstDigDone = false;
    Run.dayFlags.shedShovel = true;
    this.paintShovels();
    Remotes.Notify.fireAll(EventCopy.lines.shovelSwap);
    this.digConnection = Digging.dug.connect((player, position) => {
      return this.onDig(player, position);
    });
  }

  stop() {
    this.digConnection?.disconnect();
    this.digConnection = undefined;
    for (const [handle, color] of this.originalColors) {
      handle.Color = color;
    }
    this.originalColors.clear();
  }

  private onDig(player: Player, position: Vector3) {
    Sfx.at(position, 'heartbeat', {
      volume: 1.2,
      speed: 0.8,
      maxDistance: 90,
    });
    Others.stareAt(player, position);
    if (this.firstDigDone) {
      return;
    }
    this.firstDigDone = true;
    Run.fragment('la_pala');
    Run.addMeter(TRUTH_FIRST_DIG);
  }

  // Solo las palas que existen ahora: la que se reparte al reaparecer sale con su color.
  private paintShovels() {
    for (const player of Players.GetPlayers()) {
      const inBackpack = shovelHandle(player.FindFirstChildOfClass('Backpack'));
      const inHand = shovelHandle(player.Character);
      if (inBackpack) {
        this.paint(inBackpack);
      }
      if (inHand) {
        this.paint(inHand);
      }
    }
  }

  private paint(handle: BasePart) {
    if (this.originalColors.has(handle)) {
      return;
    }
    this.originalColors.set(handle, handle.Color);
    handle.Color = SHED_COLOR;
  }
}

export const PalaEvent = new ShedShovelCard();
