// Barra de herramientas propia (la mochila de Roblox está apagada, ver common/client/Shell): la
// pala, las velas y las vendas, cada una en 3D dentro de su ranura (hotbar/HotbarSlot.ts) con
// cuántas quedan.
//   Elegir: 1 · 2 · 3 (otra vez = guardarla) · LB / RB con mando · tocar la ranura
//   Usar:   clic (la herramienta de siempre) · RT con mando (mantener = seguir cavando) ·
//           el botón redondo en táctil
// Al aparecer, la pala ya está en la mano: cavar es lo que más se hace.
import { ContextActionService, Players, RunService } from '@rbxts/services';
import { InputModeChanged, inputMode, isTenFoot, rumble } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { Colors } from 'common/shared/Theme';
import { currentMode } from 'game/client/Mode';
import * as Config from 'game/shared/Config';
import { SystemLines } from 'game/shared/story/SystemLines';
import { HotbarSlot, SLOT_SIZE } from './hotbar/HotbarSlot';
import {
  aliveHumanoid,
  equip,
  equippedTool,
  equipShovelOnSpawn,
  isToolOfKind,
  SHOVEL,
  useEquipped,
} from './hotbar/PlayerTools';

const SLOT_KEYS: Enum.KeyCode[] = [
  Enum.KeyCode.One,
  Enum.KeyCode.Two,
  Enum.KeyCode.Three,
  Enum.KeyCode.Four,
  Enum.KeyCode.Five,
  Enum.KeyCode.Six,
  Enum.KeyCode.Seven,
  Enum.KeyCode.Eight,
  Enum.KeyCode.Nine,
];
const SLOT_GAP = 10;
const USE_LABELS = SystemLines.hotbar.use;
// Con RT mantenido, cada cuánto se vuelve a cavar.
const HELD_DIG_INTERVAL = 0.42;

function canUseTools(): boolean {
  return !Ui.isModalOpen() && aliveHumanoid() !== undefined;
}

class Hotbar {
  private readonly slots: HotbarSlot[] = [];
  private readonly useButton: TextButton;
  private isUseHeld = false;

  constructor() {
    const gui = Ui.screenGui('Hotbar');
    gui.DisplayOrder = 5;

    const kinds: string[] = Config.toolOrder(currentMode());
    const bar = this.buildBar(gui, kinds.size());
    kinds.forEach((kind, index) => {
      this.slots.push(new HotbarSlot(bar, index, kind, SLOT_KEYS[index]));
    });
    this.useButton = this.buildTouchUseButton(gui);
  }

  // ---------- Construcción ----------

  private buildBar(gui: ScreenGui, slotCount: number): Frame {
    const bar = Ui.make(
      'Frame',
      {
        Size: UDim2.fromOffset(slotCount * SLOT_SIZE + (slotCount - 1) * SLOT_GAP, SLOT_SIZE),
        Position: new UDim2(0.5, 0, 1, isTenFoot() ? -20 : -14),
        AnchorPoint: new Vector2(0.5, 1),
        BackgroundTransparency: 1,
      },
      gui,
    );
    Ui.fitToScreen(bar);
    Ui.listLayout(bar, SLOT_GAP, Enum.FillDirection.Horizontal);

    // LB a la izquierda y RB a la derecha de la barra (cambiar de herramienta con mando)
    Ui.glyph(
      undefined,
      Enum.KeyCode.ButtonL1,
      {
        Size: UDim2.fromOffset(0, 26),
        Position: new UDim2(0, -10, 0.5, 0),
        AnchorPoint: new Vector2(1, 0.5),
      },
      bar,
    );
    Ui.glyph(
      undefined,
      Enum.KeyCode.ButtonR1,
      { Size: UDim2.fromOffset(0, 26), Position: new UDim2(1, 10, 0.5, 0), AnchorPoint: new Vector2(0, 0.5) },
      bar,
    );
    return bar;
  }

  // Táctil: un botón redondo grande para usar lo que tienes en la mano.
  private buildTouchUseButton(gui: ScreenGui): TextButton {
    const button = Ui.button(
      USE_LABELS.dig,
      {
        Name: 'Use',
        Size: UDim2.fromOffset(96, 96),
        Position: new UDim2(1, -24, 1, -150),
        AnchorPoint: new Vector2(1, 1),
        BackgroundColor3: Colors.butter,
        Visible: false,
      },
      gui,
      useEquipped,
    );
    const corner = button.FindFirstChildOfClass('UICorner');
    if (corner) {
      corner.CornerRadius = new UDim(0.5, 0);
    }
    Ui.fitToScreen(button);
    return button;
  }

  // ---------- Conexiones ----------

  start() {
    this.bindSlotKeys();
    this.bindGamepadCycle();
    this.bindGamepadUse();
    this.watchTools();
    InputModeChanged.connect(() => this.refresh());
    this.refresh();
    RunService.RenderStepped.Connect(() => {
      for (const slot of this.slots) {
        slot.spinIfEquipped();
      }
    });
  }

  // Lo que cambia la barra: herramientas que entran o salen del personaje o de la mochila, y
  // los contadores de consumibles (atributos Item_Vela, Item_Venda).
  private watchTools() {
    const player = Players.LocalPlayer;
    const refreshLater = () => task.defer(() => this.refresh());
    const watchContainer = (container: Instance | undefined) => {
      container?.ChildAdded.Connect(() => this.refresh());
      container?.ChildRemoved.Connect(() => this.refresh());
    };

    watchContainer(player.FindFirstChildOfClass('Backpack'));
    player.ChildAdded.Connect((child) => {
      if (child.IsA('Backpack')) {
        watchContainer(child);
        refreshLater();
      }
    });

    if (player.Character) {
      watchContainer(player.Character);
      task.spawn(equipShovelOnSpawn, player.Character);
    }
    player.CharacterAdded.Connect((character) => {
      watchContainer(character);
      task.spawn(equipShovelOnSpawn, character);
      refreshLater();
    });

    player.AttributeChanged.Connect((attributeName) => {
      if (attributeName.sub(1, 5) === 'Item_') {
        this.refresh();
      }
    });
  }

  private refresh() {
    for (const slot of this.slots) {
      slot.refresh();
    }
    this.useButton.Text = this.useLabel();
    this.useButton.Visible = inputMode() === 'touch' && aliveHumanoid() !== undefined;
  }

  private useLabel(): string {
    const tool = equippedTool();
    if (!tool || tool.Name === SHOVEL) {
      return USE_LABELS.dig;
    }
    if (tool.GetAttribute('Consumable') === 'Vela') {
      return USE_LABELS.candle;
    }
    return USE_LABELS.bandage;
  }

  // ---------- Teclas ----------

  // 1 · 2 · 3...: elige esa ranura (otra vez, la guarda).
  private bindSlotKeys() {
    const activeKeys = SLOT_KEYS.filter((_, i) => i < this.slots.size());
    ContextActionService.BindAction(
      'HotbarKeys',
      (_action, state, input) => {
        const slot = this.slots[activeKeys.indexOf(input.KeyCode)];
        if (state === Enum.UserInputState.Begin && slot) {
          equip(slot.kind, true);
        }
        return Enum.ContextActionResult.Pass;
      },
      false,
      ...activeKeys,
    );
  }

  // LB / RB: la herramienta anterior o la siguiente de las que tienes.
  private bindGamepadCycle() {
    ContextActionService.BindAction(
      'HotbarCycle',
      (_action, state, input) => {
        if (state !== Enum.UserInputState.Begin || !canUseTools()) {
          return Enum.ContextActionResult.Pass;
        }
        rumble(0.12, 0.035, false);
        this.equipNextOwned(input.KeyCode === Enum.KeyCode.ButtonL1 ? -1 : 1);
        return Enum.ContextActionResult.Sink;
      },
      false,
      Enum.KeyCode.ButtonL1,
      Enum.KeyCode.ButtonR1,
    );
  }

  private equipNextOwned(direction: 1 | -1) {
    const ownedKinds = this.slots.filter((slot) => slot.isOwned()).map((slot) => slot.kind);
    if (ownedKinds.size() === 0) {
      return;
    }
    const tool = equippedTool();
    const currentIndex = tool ? ownedKinds.findIndex((kind) => isToolOfKind(tool, kind)) : -1;
    const nextIndex = (currentIndex + direction + ownedKinds.size()) % ownedKinds.size();
    equip(ownedKinds[nextIndex], false);
  }

  // RT: usa lo de la mano. Si es la pala y lo mantienes, sigue cavando.
  private bindGamepadUse() {
    ContextActionService.BindAction(
      'HotbarUse',
      (_action, state) => {
        if (state === Enum.UserInputState.End || state === Enum.UserInputState.Cancel) {
          this.isUseHeld = false;
          return Enum.ContextActionResult.Pass;
        }
        if (state !== Enum.UserInputState.Begin || !canUseTools()) {
          return Enum.ContextActionResult.Pass;
        }
        this.isUseHeld = true;
        useEquipped();
        task.spawn(() => this.keepDiggingWhileHeld());
        return Enum.ContextActionResult.Sink;
      },
      false,
      Enum.KeyCode.ButtonR2,
    );
  }

  private keepDiggingWhileHeld() {
    while (this.isUseHeld) {
      task.wait(HELD_DIG_INTERVAL);
      const tool = equippedTool();
      if (!this.isUseHeld || !canUseTools() || tool?.Name !== SHOVEL) {
        return;
      }
      tool.Activate();
    }
  }
}

export function startHotbar() {
  new Hotbar().start();
}
