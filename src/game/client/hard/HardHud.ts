// HUD del modo difícil (docs/modo-dificil.md, secciones 5 y 7):
// 1. Tarjeta compacta bajo el reloj que muestra el estado de la lámpara (estable, falla, muerta).
// 2. Pistas de controles abajo a la izquierda para agacharse, correr y alternar la lámpara.
import { Players } from '@rbxts/services';
import { inputMode } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { Colors, Fonts } from 'common/shared/Theme';
import { watchFooter } from 'game/client/hud/Footer';
import { placeStatus } from 'game/client/hud/SurvivalLayout';
import { hasMod } from 'game/client/Mode';
import { HardStory } from 'game/shared/story/hard/HardStory';
import { onPlayerChanged, onWorldChanged, readPlayer, readWorld } from 'game/shared/WorldState';

const GLYPH_SIZE = 24;

class HardHud {
  private readonly lampCard: Frame;
  private readonly lampLabel: TextLabel;
  private readonly hintsContainer: Frame;
  private readonly lampHintItem: Frame;
  private readonly barkHintItem: Frame;

  constructor() {
    const gui = Ui.screenGui('HardHud');
    gui.DisplayOrder = 3;

    // Tarjeta del estado de la lámpara (bajo el reloj y las condiciones)
    this.lampCard = Ui.make(
      'Frame',
      {
        Name: 'LampStateCard',
        Size: UDim2.fromOffset(190, 24),
        AnchorPoint: new Vector2(0.5, 0),
        BackgroundColor3: Colors.mint,
        Visible: false,
      },
      gui,
    );
    Ui.round(this.lampCard, 6);
    Ui.outline(this.lampCard, Colors.ink, 1.5);
    placeStatus(gui, this.lampCard, 'Lamp');

    this.lampLabel = Ui.label(
      {
        Size: new UDim2(1, -8, 1, 0),
        Position: UDim2.fromOffset(4, 0),
        FontFace: Fonts.bodyBold,
        TextSize: 13,
        TextColor3: Colors.ink,
      },
      this.lampCard,
    );

    // Contenedor de pistas de controles (abajo a la izquierda)
    this.hintsContainer = Ui.make(
      'Frame',
      {
        Name: 'HardHints',
        Size: UDim2.fromOffset(0, 36),
        AutomaticSize: Enum.AutomaticSize.X,
        AnchorPoint: new Vector2(0, 1),
        BackgroundColor3: Colors.paper,
        BorderSizePixel: 0,
      },
      gui,
    );
    Ui.round(this.hintsContainer, 10);
    Ui.outline(this.hintsContainer, Colors.ink, 1.5);
    Ui.padding(this.hintsContainer, 10, 10, 6);
    Ui.listLayout(this.hintsContainer, 12, Enum.FillDirection.Horizontal);
    const zoom = Ui.make('UIScale', { Name: 'Fit' }, this.hintsContainer);
    watchFooter(gui, ({ base, compact, hintScale }) => {
      zoom.Scale = hintScale;
      this.hintsContainer.Visible = inputMode() !== 'touch';
      this.hintsContainer.AnchorPoint = new Vector2(compact ? 0.5 : 0, 1);
      this.hintsContainer.Position = new UDim2(compact ? 0.5 : 0, compact ? 0 : 10, 1, -base);
    });
    const copy = HardStory.controls;
    this.createHintItem(Enum.KeyCode.LeftControl, Enum.KeyCode.ButtonR3, copy.crouch);
    this.createHintItem(Enum.KeyCode.LeftShift, Enum.KeyCode.ButtonL3, copy.run);
    this.lampHintItem = this.createHintItem(Enum.KeyCode.L, Enum.KeyCode.ButtonSelect, copy.lamp);
    this.barkHintItem = this.createHintItem(Enum.KeyCode.R, Enum.KeyCode.ButtonY, copy.barkHold);
  }

  start() {
    this.updateLamp();
    this.updateHints();
    onWorldChanged('LampState', () => this.updateLamp());
    onWorldChanged('HardMods', () => this.updateHints());
    onWorldChanged('Phase', () => this.updateHints());
    for (const key of ['Lv_Lamp', 'LampBlackout', 'EcoReady'] as const) {
      onPlayerChanged(Players.LocalPlayer, key, () => this.updateHints());
    }
  }

  private createHintItem(key: Enum.KeyCode, gamepad: Enum.KeyCode, text: string): Frame {
    const item = Ui.make(
      'Frame',
      {
        AutomaticSize: Enum.AutomaticSize.X,
        Size: UDim2.fromOffset(0, GLYPH_SIZE),
        BackgroundTransparency: 1,
      },
      this.hintsContainer,
    );
    Ui.listLayout(item, 5, Enum.FillDirection.Horizontal);
    Ui.glyph(key, gamepad, { Size: UDim2.fromOffset(GLYPH_SIZE, GLYPH_SIZE) }, item);
    Ui.label(
      {
        Size: UDim2.fromOffset(0, GLYPH_SIZE),
        AutomaticSize: Enum.AutomaticSize.X,
        Text: text,
        TextScaled: false,
        FontFace: Fonts.bodyBold,
        TextSize: 13,
        TextColor3: Colors.ink,
        TextXAlignment: Enum.TextXAlignment.Left,
      },
      item,
    );
    return item;
  }

  private updateLamp() {
    const state = readWorld('LampState');
    if (state === undefined) {
      this.lampCard.Visible = false;
      return;
    }

    this.lampCard.Visible = true;
    if (state === 'stable') {
      this.lampCard.BackgroundColor3 = Colors.mint;
      this.lampLabel.Text = HardStory.lampStable;
      this.lampLabel.TextColor3 = Colors.ink;
    } else if (state === 'failing') {
      this.lampCard.BackgroundColor3 = Colors.butter;
      this.lampLabel.Text = HardStory.lampFailing;
      this.lampLabel.TextColor3 = Colors.ink;
    } else {
      this.lampCard.BackgroundColor3 = Colors.danger;
      this.lampLabel.Text = HardStory.lampDead;
      this.lampLabel.TextColor3 = Colors.paper;
    }
  }

  private updateHints() {
    const player = Players.LocalPlayer;
    this.lampHintItem.Visible =
      !hasMod('SinLampara') &&
      (readPlayer(player, 'Lv_Lamp') ?? 0) > 0 &&
      !readPlayer(player, 'LampBlackout');
    this.barkHintItem.Visible =
      readWorld('Phase') === 'Night' && readPlayer(player, 'EcoReady') === true && !hasMod('SinEco');
  }
}

export function startHardHud() {
  Ui.waitForFonts();
  new HardHud().start();
}
