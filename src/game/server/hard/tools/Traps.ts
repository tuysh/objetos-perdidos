// Sistema de colocación y disparo de cepos del modo difícil (tools/):
// Coloca trampas en el suelo (máximo 2 por jugador) e inmoviliza al cazador 3 s.
// Registra la trampa en Hazards para que el cazador la evite en futuros recorridos.
import { Debris, Workspace } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import { Consumables } from 'game/server/economy/Consumables';
import { Shop } from 'game/server/economy/Shop';
import { Run } from 'game/server/run/Run';
import * as ItemsLook from 'game/shared/appearances/Items';
import * as Config from 'game/shared/Config';
import { Hazards } from '../hunt/Hazards';

const H = Config.HardMode;
const TRAP_TRIGGER_DIST = 2.5;

class TrapSystem {
  private nextTrapId = 1;
  private loopRunning = false;

  start() {
    Shop.trapCountHook = (player) => Hazards.activeTrapsFor(player).size();

    if (!this.loopRunning) {
      this.loopRunning = true;
      task.spawn(() => this.runDetectionLoop());
    }

    Run.restarted.connect(() => this.reset());
  }

  // Coloca un cepo en el suelo bajo el jugador
  deployTrap(player: Player) {
    if (!Run.isHard()) {
      return;
    }
    const character = player.Character;
    const root = character?.FindFirstChild('HumanoidRootPart') as BasePart | undefined;
    if (!character || !root) {
      return;
    }

    if (!Consumables.take(player, 'Cepo')) {
      return;
    }

    // Si ya tiene el máximo colocado, desmantela la más antigua
    const active = Hazards.activeTrapsFor(player);
    if (active.size() >= H.TRAPS_MAX) {
      active.sort((a, b) => a.placedAt < b.placedAt);
      Hazards.removeTrap(active[0].id);
    }

    // Suelo bajo el jugador
    const params = new RaycastParams();
    params.FilterType = Enum.RaycastFilterType.Exclude;
    params.FilterDescendantsInstances = [character];
    const hit = Workspace.Raycast(root.Position, new Vector3(0, -10, 0), params);
    const pos = hit ? hit.Position : root.Position.sub(new Vector3(0, 2.5, 0));

    const model = ItemsLook.build('Cepo', new CFrame(pos), 1.2, Workspace);
    const trapId = `trap_${this.nextTrapId++}`;
    Hazards.placeTrap(trapId, player, pos, model);

    Sfx.at(pos, 'drop.box', { volume: 0.7, maxDistance: 30 });
  }

  // Bucle de detección de cazadores cerca de los cepos armados
  private runDetectionLoop() {
    for (;;) {
      task.wait(0.1);
      const traps = Hazards.activeTraps();
      if (traps.size() === 0) {
        continue;
      }

      // Buscar modelos de cazadores (tienen atributo Quad o HuntPhase)
      const sons: BasePart[] = [];
      for (const child of Workspace.GetChildren()) {
        if (
          child.IsA('Model') &&
          (child.GetAttribute('Quad') === true || child.GetAttribute('HuntPhase') !== undefined)
        ) {
          const part =
            child.PrimaryPart ?? (child.FindFirstChild('HumanoidRootPart') as BasePart | undefined);
          if (part) {
            sons.push(part);
          }
        }
      }

      for (const trap of traps) {
        for (const son of sons) {
          const dist = trap.position.sub(son.Position).Magnitude;
          if (dist <= TRAP_TRIGGER_DIST) {
            this.trigger(trap, son.Position);
            break;
          }
        }
      }
    }
  }

  private trigger(trap: { id: string; position: Vector3; model?: Model }, sonPos: Vector3) {
    Sfx.at(trap.position, 'door.open', { volume: 1, speed: 1.5, maxDistance: 60 });
    // Aturdimiento
    Hazards.stunAt(sonPos, 3, H.TRAP_STUN);
    // El hijo recuerda evitar esta posición
    Hazards.avoidTrap(trap.position);

    if (trap.model) {
      Debris.AddItem(trap.model, 2);
    }
    Hazards.removeTrap(trap.id);
  }

  reset() {
    Hazards.reset();
  }
}

export const Traps = new TrapSystem();
