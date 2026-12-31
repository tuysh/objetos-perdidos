// Barra de herramientas propia (la mochila de Roblox está apagada, ver common/client/Shell): la
// pala, las velas y las vendas, cada una en 3D dentro de su ranura (hotbar/HotbarSlot.ts) con
// cuántas quedan.
//   Elegir: 1 · 2 · 3 (otra vez = guardarla) · LB / RB con mando · tocar la ranura
//   Usar:   clic (la herramienta de siempre) · RT con mando (mantener = seguir cavando) ·
//           el botón redondo en táctil
// Al aparecer, la pala ya está en la mano: cavar es lo que más se hace.
import { ContextActionService, Players, RunService, UserInputService } from '@rbxts/services';
import { InputModeChanged, inputMode, rumble } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { Colors } from 'common/shared/Theme';
import { currentMode } from 'game/client/Mode';
import * as Config from 'game/shared/Config';
import { SystemLines } from 'game/shared/story/SystemLines';
import { HotbarSlot } from './hotbar/HotbarSlot';
import { ToolStrip } from './hotbar/ToolStrip';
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
const USE_LABELS = SystemLines.hotbar.use;
// Con RT mantenido, cada cuánto se vuelve a cavar.
const HELD_DIG_INTERVAL = 0.42;

function canUseTools(): boolean {
  return !Ui.isModalOpen() && aliveHumanoid() !== undefined;
}

class Hotbar {
  private readonly slots: HotbarSlot[] = [];
  private readonly useButton: TextButton;
  private readonly strip: ToolStrip;
  private equipped?: HotbarSlot;
  private hold = 0;

  constructor() {
    const gui = Ui.screenGui('Hotbar');
    gui.DisplayOrder = 5;

    const kinds: string[] = Config.toolOrder(currentMode());
    this.strip = new ToolStrip(gui, kinds.size());
    kinds.forEach((kind, index) => {
      this.slots.push(new HotbarSlot(this.strip.slots, index, kind, SLOT_KEYS[index]));
    });
    this.useButton = this.buildTouchUseButton(gui);
  }

  // ---------- Construcción ----------

  // Táctil: un botón redondo grande para usar lo que tienes en la mano.
  private buildTouchUseButton(gui: ScreenGui): TextButton {
    const button = Ui.button(
      USE_LABELS.dig,
      {
        Name: 'Use',
        AnchorPoint: new Vector2(1, 1),
        Selectable: false,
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
    Ui.watchArea(gui, (area) => {
      const small = math.min(area.X, area.Y) < 500;
      const side = small ? 60 : 84;
      button.Size = UDim2.fromOffset(side, side);
      button.Position = new UDim2(1, -14, 1, small ? -108 : -166);
    });
    return button;
  }

  // ---------- Conexiones ----------

  start() {
    this.bindSlotKeys();
    this.bindGamepadCycle();
    this.bindGamepadUse();
    this.watchTools();
    InputModeChanged.connect(() => {
      this.hold += 1;
      this.refresh();
    });
    UserInputService.WindowFocusReleased.Connect(() => this.hold++);
    Ui.ModalChanged.connect((open) => {
      if (open) this.hold += 1;
      this.refresh();
    });
    this.refresh();
    RunService.RenderStepped.Connect((dt) => {
      if (this.equipped && !Ui.reducedMotion() && !Ui.isModalOpen()) this.equipped.spin(dt);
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
    const previous = this.equipped;
    let active = -1;
    this.slots.forEach((slot, index) => {
      if (slot.refresh()) active = index;
    });
    this.equipped = this.slots[active];
    if (this.equipped !== previous) this.hold += 1;
    this.strip.select(active);
    this.useButton.Text = this.useLabel();
    this.useButton.Visible = inputMode() === 'touch' && canUseTools();
  }

  private useLabel(): string {
    const tool = equippedTool();
    if (!tool || tool.Name === SHOVEL) {
      return USE_LABELS.dig;
    }
    const id = tool.GetAttribute('Consumable');
    if (id === 'Vela') return USE_LABELS.candle;
    if (id === 'Venda') return USE_LABELS.bandage;
    const mode = currentMode();
    const kind = Config.consumableOrder(mode).find((name) => name === id);
    return kind ? Config.consumableDef(kind, mode).name : USE_LABELS.dig;
  }

  // ---------- Teclas ----------

  // 1 · 2 · 3...: elige esa ranura (otra vez, la guarda).
  private bindSlotKeys() {
    const activeKeys = SLOT_KEYS.filter((_, i) => i < this.slots.size());
    ContextActionService.BindAction(
      'HotbarKeys',
      (_action, state, input) => {
        const slot = this.slots[activeKeys.indexOf(input.KeyCode)];
        if (
          state === Enum.UserInputState.Begin &&
          slot &&
          canUseTools() &&
          !UserInputService.GetFocusedTextBox()
        ) {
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
    const start = currentIndex < 0 && direction < 0 ? 0 : currentIndex;
    const nextIndex = (start + direction + ownedKinds.size()) % ownedKinds.size();
    equip(ownedKinds[nextIndex], false);
  }

  // RT: usa lo de la mano. Si es la pala y lo mantienes, sigue cavando.
  private bindGamepadUse() {
    ContextActionService.BindAction(
      'HotbarUse',
      (_action, state) => {
        if (state === Enum.UserInputState.End || state === Enum.UserInputState.Cancel) {
          this.hold += 1;
          return Enum.ContextActionResult.Pass;
        }
        if (state !== Enum.UserInputState.Begin || !canUseTools()) {
          return Enum.ContextActionResult.Pass;
        }
        useEquipped();
        const hold = ++this.hold;
        task.spawn(() => this.keepDiggingWhileHeld(hold));
        return Enum.ContextActionResult.Sink;
      },
      false,
      Enum.KeyCode.ButtonR2,
    );
  }

  private keepDiggingWhileHeld(hold: number) {
    while (hold === this.hold) {
      task.wait(HELD_DIG_INTERVAL);
      const tool = equippedTool();
      if (hold !== this.hold || !canUseTools() || tool?.Name !== SHOVEL) {
        return;
      }
      tool.Activate();
    }
  }
}

export function startHotbar() {
  new Hotbar().start();
}
