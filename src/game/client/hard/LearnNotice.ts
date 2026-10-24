// Mensaje en pantalla cuando el hijo aprende un hábito (docs/modo-dificil.md, sección 4).
// Banner superior de 3 s con fondo oscuro, sonido de carta/atardecer y vibración leve.
import { TweenService } from '@rbxts/services';
import * as Input from 'common/client/Input';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts, TextSizes } from 'common/shared/Theme';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';

const DURATION = Config.HardMode.HEAT_NOTICE_DURATION;
const BANNER_HIDDEN_Y = 10;
const BANNER_SHOWN_Y = 36;

class LearnNoticeSystem {
  private readonly banner: CanvasGroup;
  private readonly label: TextLabel;
  // Si el hijo aprende dos cosas a la vez, los avisos salen uno tras otro (3 s cada uno).
  private readonly queue: string[] = [];
  private showing = false;

  constructor() {
    const gui = Ui.screenGui('LearnNotice', true);
    gui.DisplayOrder = 95;

    this.banner = Ui.make(
      'CanvasGroup',
      {
        Name: 'Banner',
        Size: new UDim2(0, 480, 0, 52),
        Position: new UDim2(0.5, 0, 0, BANNER_SHOWN_Y),
        AnchorPoint: new Vector2(0.5, 0),
        BackgroundColor3: Colors.void,
        BackgroundTransparency: 0.2,
        BorderSizePixel: 0,
        GroupTransparency: 1,
        Visible: false,
      },
      gui,
    );
    Ui.round(this.banner, 8);
    Ui.fitToScreen(this.banner);

    this.label = Ui.label(
      {
        Name: 'NoticeText',
        Size: UDim2.fromScale(1, 1),
        Position: UDim2.fromScale(0.5, 0.5),
        AnchorPoint: new Vector2(0.5, 0.5),
        FontFace: Fonts.title,
        TextColor3: Colors.paper,
        TextSize: TextSizes.title,
        TextScaled: false,
      },
      this.banner,
    );
    Ui.padding(this.label, 14, 14, 6, 6);
  }

  start() {
    Remotes.LearnNotice.onClient((_id, text) => {
      this.queue.push(text);
      if (!this.showing) {
        this.showNext();
      }
    });
  }

  private showNext() {
    const text = this.queue.shift();
    if (text === undefined) {
      this.showing = false;
      return;
    }
    this.showing = true;
    Ui.waitForFonts();

    this.label.Text = text;
    this.banner.Visible = true;
    this.banner.GroupTransparency = 1;
    this.banner.Position = new UDim2(0.5, 0, 0, BANNER_HIDDEN_Y);

    TweenService.Create(this.banner, new TweenInfo(0.35, Enum.EasingStyle.Back, Enum.EasingDirection.Out), {
      GroupTransparency: 0,
      Position: new UDim2(0.5, 0, 0, BANNER_SHOWN_Y),
    }).Play();

    Sfx.play('ui.card', { volume: 0.8 });
    Sfx.play('ui.dusk', { volume: 0.6 });
    Input.rumble(0.2, 0.2);

    task.delay(DURATION, () => this.hide());
  }

  private hide() {
    const fade = TweenService.Create(
      this.banner,
      new TweenInfo(0.35, Enum.EasingStyle.Quad, Enum.EasingDirection.In),
      {
        GroupTransparency: 1,
        Position: new UDim2(0.5, 0, 0, BANNER_HIDDEN_Y),
      },
    );
    fade.Completed.Connect(() => {
      this.banner.Visible = false;
      this.showNext();
    });
    fade.Play();
  }
}

export function startLearnNotice() {
  new LearnNoticeSystem().start();
}
