// Lo que pasa en la pantalla cuando miras fijamente la Luna: la vista se cierra y suben los
// susurros; si aguantas hasta el final, destello blanco, el llanto de la Luna y el texto rojo.
import { SoundService, TweenService } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Fonts } from 'common/shared/Theme';
import { SystemLines } from 'game/shared/story/SystemLines';

const TEXT_COLOR = Color3.fromRGB(255, 60, 60);
const TEXT_SECONDS = 2;

export class MoonStareEffect {
  private readonly darkEdges: Frame[];
  private readonly flash: Frame;
  private readonly text: TextLabel;
  private readonly whisper: Sound;

  constructor() {
    const gui = Ui.screenGui('MoonFx', true);
    gui.DisplayOrder = 45;

    this.darkEdges = Ui.darkEdges(gui, 0.3);
    this.flash = Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(1, 1),
        BackgroundColor3: new Color3(1, 1, 1),
        BackgroundTransparency: 1,
        BorderSizePixel: 0,
        Active: false,
      },
      gui,
    );
    this.text = Ui.label(
      {
        Text: SystemLines.moonStare,
        Size: UDim2.fromScale(0.6, 0.15),
        Position: UDim2.fromScale(0.5, 0.45),
        AnchorPoint: new Vector2(0.5, 0.5),
        FontFace: Fonts.typewriter,
        TextColor3: TEXT_COLOR,
        Visible: false,
      },
      gui,
    );
    this.whisper = Sfx.loop('whisper', SoundService, { volume: 0, speed: 0.8 });
  }

  // 0 = no la miras, 1 = estás por terminar de mirarla.
  setProgress(progress: number) {
    for (const edge of this.darkEdges) {
      edge.BackgroundTransparency = 1 - progress * 0.8;
    }
    this.whisper.Volume = progress * 0.8;
  }

  playPunishment() {
    this.flash.BackgroundTransparency = 0;
    TweenService.Create(this.flash, new TweenInfo(1.2), { BackgroundTransparency: 1 }).Play();
    const cry = Sfx.make('cry.moon', SoundService, { volume: 1, speed: 0.85 });
    cry.Play();
    this.text.Visible = true;
    task.delay(TEXT_SECONDS, () => {
      this.text.Visible = false;
      cry.Destroy();
    });
  }
}
