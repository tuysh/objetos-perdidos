// Coordinador de herramientas del modo difícil (tools/):
// Inicializa Throwing, Traps, HighPlaces y EcoBark.
// Registra los manejadores de consumibles duros en Consumables (Radio, LataTiro, Piedra, Bengala, Cepo).
import { Players, Workspace } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import { Consumables } from 'game/server/economy/Consumables';
import { livingRoot } from 'game/server/economy/digging/Field';
import { Run } from 'game/server/run/Run';
import * as ItemsLook from 'game/shared/appearances/Items';
import * as Config from 'game/shared/Config';
import { Learning } from '../heat/Learning';
import { Noise } from '../Noise';
import { EcoBark } from './EcoBark';
import { HighPlaces } from './HighPlaces';
import { Lures } from './Lures';
import { Throwing } from './Throwing';
import { Traps } from './Traps';

const H = Config.HardMode;

class ToolsCoordinator {
  private started = false;

  start() {
    if (this.started) {
      return;
    }
    this.started = true;

    Throwing.start();
    Traps.start();
    HighPlaces.start();
    EcoBark.start();

    // Registro de herramientas de colocación en Consumables (las arrojadizas
    // usan ToolInput + Remotes.UseTool para apuntar con la cámara).
    Consumables.registerUse('Radio', (player) => this.useRadio(player));
    Consumables.registerUse('Cepo', (player) => Traps.deployTrap(player));

    Players.PlayerRemoving.Connect((player) => Lures.removeOwner(player));
    Run.restarted.connect(() => Lures.reset());
  }

  // Radio: suena 15 s (RADIO_TIME), ruido 50 (RADIO_RANGE), señuelo 50, gasta 1 carga
  private useRadio(player: Player) {
    if (!Run.isHard()) {
      return;
    }
    const character = player.Character;
    const root = livingRoot(player);
    if (!character || !root) {
      return;
    }

    if (!Consumables.take(player, 'Radio')) {
      return;
    }

    // Colocar en el suelo bajo el jugador
    const params = new RaycastParams();
    params.FilterType = Enum.RaycastFilterType.Exclude;
    params.FilterDescendantsInstances = [character];
    const hit = Workspace.Raycast(root.Position, new Vector3(0, -10, 0), params);
    const pos = hit ? hit.Position : root.Position.sub(new Vector3(0, 2.5, 0));

    const model = ItemsLook.build('Radio', new CFrame(pos), 0.9, Workspace);
    const lure = Lures.add({
      position: pos,
      kind: 'radio',
      until: os.clock() + H.RADIO_TIME,
      radius: H.RADIO_RANGE,
      owner: player,
      dispose: () => model.Destroy(),
    });
    Learning.noteDecoy('radio');
    const speaker = model.FindFirstChildWhichIsA('BasePart');
    Sfx.at(speaker ?? pos, 'eco.sniff', { volume: 0.9, maxDistance: H.RADIO_RANGE });

    const pulse = () => {
      if (!model.Parent || os.clock() >= lure.until) return;
      Noise.emit(pos, H.RADIO_RANGE, 'radio', player, 'radio');
      task.delay(2.5, pulse);
    };
    pulse();
  }
}

export const Tools = new ToolsCoordinator();
