// Las herramientas del jugador local: la pala ("Pala") y los consumibles ("Vela", "Venda"), que el
// servidor pone en la mochila de Roblox. Aquí solo se buscan, se equipan y se usan.
import { Players } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';

export const SHOVEL = 'Pala';

export function aliveHumanoid(): Humanoid | undefined {
  const humanoid = Players.LocalPlayer.Character?.FindFirstChildOfClass('Humanoid');
  if (humanoid && humanoid.Health > 0) {
    return humanoid;
  }
  return undefined;
}

export function equippedTool(): Tool | undefined {
  return Players.LocalPlayer.Character?.FindFirstChildOfClass('Tool');
}

// La pala se reconoce por su nombre; los consumibles, por su atributo Consumable.
export function isToolOfKind(instance: Instance, kind: string): instance is Tool {
  if (!instance.IsA('Tool')) {
    return false;
  }
  if (kind === SHOVEL) {
    return instance.Name === SHOVEL;
  }
  return instance.GetAttribute('Consumable') === kind;
}

export function isEquipped(kind: string): boolean {
  const tool = equippedTool();
  return tool !== undefined && isToolOfKind(tool, kind);
}

// Busca la herramienta en la mano (dentro del personaje) o en la mochila.
export function findTool(kind: string): Tool | undefined {
  const player = Players.LocalPlayer;
  const containers = [player.Character, player.FindFirstChildOfClass('Backpack')];
  for (const container of containers) {
    for (const child of container?.GetChildren() ?? []) {
      if (isToolOfKind(child, kind)) {
        return child;
      }
    }
  }
  return undefined;
}

// Pone la herramienta en la mano. Si ya estaba y `toggle` es true, la guarda.
export function equip(kind: string, toggle: boolean) {
  const humanoid = aliveHumanoid();
  const tool = findTool(kind);
  if (!humanoid || !tool) {
    Sfx.play('ui.error', { volume: 0.35 });
    return;
  }

  const isAlreadyInHand = tool.Parent === humanoid.Parent;
  if (isAlreadyInHand) {
    if (toggle) {
      humanoid.UnequipTools();
      Sfx.play('ui.back', { volume: 0.3 });
    }
    return;
  }

  humanoid.EquipTool(tool);
  Sfx.play('ui.tab', { volume: 0.4 });
}

// Usa lo que tienes en la mano; con las manos vacías, saca la pala y cava.
export function useEquipped() {
  if (Ui.isModalOpen() || !aliveHumanoid()) return;
  const tool = equippedTool();
  if (tool) {
    tool.Activate();
    return;
  }
  equip(SHOVEL, false);
  task.defer(() => {
    const shovel = equippedTool();
    if (!Ui.isModalOpen() && shovel?.Name === SHOVEL) shovel.Activate();
  });
}

// Al aparecer, la pala ya está en la mano (si no traes otra cosa): cavar es lo que más se hace.
export function equipShovelOnSpawn(character: Model) {
  if (character.FindFirstChildOfClass('Tool')) return;
  const shovel = Players.LocalPlayer.WaitForChild('Backpack', 10)?.WaitForChild(SHOVEL, 10);
  const humanoid = character.WaitForChild('Humanoid', 10);
  if (!shovel?.IsA('Tool') || !humanoid?.IsA('Humanoid')) {
    return;
  }
  const isStillInWorld = character.Parent !== undefined && Players.LocalPlayer.Character === character;
  const handsAreEmpty = character.FindFirstChildOfClass('Tool') === undefined;
  if (isStillInWorld && handsAreEmpty) {
    humanoid.EquipTool(shovel);
  }
}
