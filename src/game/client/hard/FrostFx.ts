// Escarcha: aviso de una zona a la que el hijo no llega (docs/modo-dificil.md, sección 12).
import * as Ui from 'common/client/ui';
import { Colors, Fonts } from 'common/shared/Theme';
import { Remotes } from 'game/shared/Remotes';
import { HardStory } from 'game/shared/story/hard/HardStory';

class FrostFx {
  private readonly tint: Frame;

  constructor() {
    const gui = Ui.screenGui('HardFrost', true);
    gui.DisplayOrder = 15;
    this.tint = Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(1, 1),
        BackgroundColor3: Colors.sky,
        BackgroundTransparency: 0.82,
        BorderSizePixel: 0,
        Active: false,
        Interactable: false,
        Visible: false,
      },
      gui,
    );
    Ui.label(
      {
        Text: HardStory.frost,
        Size: new UDim2(1, 0, 0, 30),
        Position: new UDim2(0, 0, 0.2, 0),
        TextColor3: Colors.paper,
        FontFace: Fonts.title,
        TextStrokeTransparency: 0.3,
        TextStrokeColor3: Colors.ink,
      },
      this.tint,
    );
  }

  start() {
    Remotes.Frost.onClient((on) => {
      this.tint.Visible = on;
    });
  }
}

export function startFrostFx() {
  new FrostFx().start();
}
