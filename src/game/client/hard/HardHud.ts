// HUD del modo difícil (docs/modo-dificil.md, secciones 5 y 7):
// 1. Tarjeta compacta bajo el reloj que muestra el estado de la lámpara (estable, falla, muerta).
// 2. Pistas de controles abajo a la izquierda para agacharse, correr y alternar la lámpara.
import { InputModeChanged, inputMode, isTenFoot } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { Colors, Fonts } from 'common/shared/Theme';
import { placeStatus } from 'game/client/hud/SurvivalLayout';
import { hasMod } from 'game/client/Mode';
import { HardStory } from 'game/shared/story/hard/HardStory';
import { onWorldChanged, readWorld } from 'game/shared/WorldState';

const GLYPH_SIZE = 24;

class HardHud {
  private readonly lampCard: Frame;
  private readonly lampLabel: TextLabel;
  private readonly hintsContainer: Frame;
  private lampHintItem?: Frame;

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
        Size: UDim2.fromOffset(360, 28),
        Position: new UDim2(0, 16, 1, isTenFoot() ? -20 : -14),
        AnchorPoint: new Vector2(0, 1),
        BackgroundTransparency: 1,
      },
      gui,
    );
    Ui.fitToScreen(this.hintsContainer);
    Ui.listLayout(this.hintsContainer, 12, Enum.FillDirection.Horizontal);

    this.buildHints();
  }

  start() {
    this.updateLamp();
    this.updateHintsVisibility();
    onWorldChanged('LampState', () => this.updateLamp());
    onWorldChanged('HardMods', () => this.updateLampHint());
    InputModeChanged.connect(() => this.updateHintsVisibility());
  }

  private buildHints() {
    this.createHintItem(Enum.KeyCode.LeftControl, Enum.KeyCode.ButtonR3, HardStory.controls.crouch);
    this.createHintItem(Enum.KeyCode.LeftShift, Enum.KeyCode.ButtonL3, HardStory.controls.run);
    this.lampHintItem = this.createHintItem(
      Enum.KeyCode.L,
      Enum.KeyCode.ButtonSelect,
      HardStory.controls.lamp,
    );
    this.updateLampHint();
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
        TextColor3: Colors.inkSoft,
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

  private updateLampHint() {
    if (this.lampHintItem) {
      this.lampHintItem.Visible = !hasMod('SinLampara');
    }
  }

  private updateHintsVisibility() {
    this.hintsContainer.Visible = inputMode() !== 'touch';
  }
}

export function startHardHud() {
  new HardHud().start();
}
