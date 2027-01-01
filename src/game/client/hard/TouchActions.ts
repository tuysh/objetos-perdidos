// Las mismas intenciones que en teclado y mando en la franja libre sobre las herramientas.
import { Players } from '@rbxts/services';
import { inputMode } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { Colors } from 'common/shared/Theme';
import { reserveControls } from 'game/client/hud/Footer';
import { toolBounds } from 'game/client/hud/hotbar/ToolStrip';
import { hasMod } from 'game/client/Mode';
import { HardStory } from 'game/shared/story/hard/HardStory';
import { onPlayerChanged, onWorldChanged, readPlayer, readWorld } from 'game/shared/WorldState';
import { bindTouchBark } from './BarkInput';

const COPY = HardStory.controls;
const HEIGHT = 46; // (no está en el anexo)
const MAX_WIDTH = 100; // (no está en el anexo)
const MIN_WIDTH = 66; // (no está en el anexo)
const GAP = 7; // (no está en el anexo)

function control(gui: ScreenGui, name: string, text: string, onClick: () => void) {
  const button = Ui.button(
    text,
    {
      Name: name,
      AnchorPoint: new Vector2(0.5, 1),
      BackgroundColor3: Colors.paper,
      Selectable: false,
    },
    gui,
    onClick,
  );
  const pad = button.FindFirstChildOfClass('UIPadding');
  if (pad) {
    pad.PaddingLeft = new UDim(0, 3);
    pad.PaddingRight = new UDim(0, 3);
  }
  const limit = button.FindFirstChildOfClass('UITextSizeConstraint');
  if (limit) limit.MaxTextSize = 17;
  return button;
}

export class TouchActions {
  private readonly gui = Ui.screenGui('HardTouch');
  private readonly crouch: TextButton;
  private readonly sprint: TextButton;
  private readonly lamp: TextButton;
  private readonly bark: TextButton;
  private area?: Vector2;

  constructor(toggleCrouch: () => void, toggleSprint: () => void, toggleLamp: () => void) {
    this.gui.DisplayOrder = 5;
    this.crouch = control(this.gui, 'Crouch', COPY.crouch, toggleCrouch);
    this.sprint = control(this.gui, 'Sprint', COPY.run, toggleSprint);
    this.lamp = control(this.gui, 'Lamp', COPY.lamp, toggleLamp);
    this.bark = control(this.gui, 'Bark', COPY.bark, () => {});
    bindTouchBark(this.bark);
    Ui.watchArea(this.gui, (area) => {
      this.area = area;
      this.refresh();
    });
    Ui.ModalChanged.connect(() => this.refresh());
    onWorldChanged('Phase', () => this.refresh());
    onWorldChanged('HardMods', () => this.refresh());
    const player = Players.LocalPlayer;
    onPlayerChanged(player, 'EcoReady', () => this.refresh());
    onPlayerChanged(player, 'Lv_Lamp', () => this.refresh());
    onPlayerChanged(player, 'LampOn', () => this.refresh());
    onPlayerChanged(player, 'LampBlackout', () => this.refresh());
    player.CharacterAdded.Connect(() => this.refresh());
    player.CharacterRemoving.Connect(() => (this.gui.Enabled = false));
  }

  posture(crouching: boolean, sprinting: boolean) {
    this.crouch.Text = crouching ? COPY.stand : COPY.crouch;
    this.crouch.BackgroundColor3 = crouching ? Colors.mint : Colors.paper;
    this.sprint.Text = sprinting && !crouching ? COPY.walk : COPY.run;
    this.sprint.BackgroundColor3 = sprinting && !crouching ? Colors.mint : Colors.paper;
  }

  private refresh() {
    const player = Players.LocalPlayer;
    this.gui.Enabled = inputMode() === 'touch' && !Ui.isModalOpen() && player.Character !== undefined;
    if (!this.gui.Enabled || !this.area) return;
    const lampOn = readPlayer(player, 'LampOn') !== false;
    this.lamp.Visible =
      !hasMod('SinLampara') &&
      (readPlayer(player, 'Lv_Lamp') ?? 0) > 0 &&
      readPlayer(player, 'LampBlackout') !== true;
    this.lamp.Text = lampOn ? COPY.lampOff : COPY.lampOn;
    this.lamp.BackgroundColor3 = lampOn ? Colors.butter : Colors.paper;
    this.bark.Visible =
      readWorld('Phase') === 'Night' && readPlayer(player, 'EcoReady') === true && !hasMod('SinEco');
    this.place(this.area);
  }

  private place(area: Vector2) {
    const { available, height, bottom } = toolBounds(area);
    const buttons = [this.crouch, this.sprint, this.lamp, this.bark].filter((button) => button.Visible);
    const n = buttons.size();
    const columns = n * (MIN_WIDTH + GAP) - GAP <= available ? n : 2;
    reserveControls(math.ceil(n / columns) * (HEIGHT + GAP));
    const width = math.min(MAX_WIDTH, math.floor((available - GAP * (columns - 1)) / columns));
    buttons.forEach((button, index) => {
      const row = math.floor(index / columns);
      const count = math.min(columns, n - row * columns);
      const x = ((index % columns) - (count - 1) / 2) * (width + GAP);
      const y = bottom + height + GAP + row * (HEIGHT + GAP);
      button.Size = UDim2.fromOffset(width, HEIGHT);
      button.Position = new UDim2(0.5, x, 1, -y);
    });
  }
}
