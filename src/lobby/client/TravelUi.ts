// Avisos personales, música y pantalla del viaje al juego.
import { TeleportService } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts } from 'common/shared/Theme';
import { Remotes } from 'lobby/shared/Remotes';
import { Story } from 'lobby/shared/Story';

const NOTICE_SECONDS = 4;

// Lo que se ve mientras viajas al juego: la noche y una frase (luego sigue la pantalla de carga).
function buildTravelScreen(): ScreenGui {
  const gui = new Instance('ScreenGui');
  gui.Name = 'Travel';
  gui.IgnoreGuiInset = true;
  gui.ScreenInsets = Enum.ScreenInsets.None;
  gui.DisplayOrder = 1000;
  const background = Ui.make(
    'Frame',
    { Size: UDim2.fromScale(1, 1), BackgroundColor3: Colors.paper, BorderSizePixel: 0 },
    gui,
  );
  Ui.make('UIGradient', { Rotation: 90, Color: new ColorSequence(Colors.night, Colors.plum) }, background);
  Ui.label(
    {
      Text: Story.doorOpening,
      Size: UDim2.fromScale(0.8, 0.08),
      Position: UDim2.fromScale(0.5, 0.45),
      AnchorPoint: new Vector2(0.5, 0.5),
      FontFace: Fonts.title,
      TextColor3: Colors.moon,
    },
    background,
  );
  Ui.label(
    {
      Text: Story.stop,
      Size: UDim2.fromScale(0.7, 0.045),
      Position: UDim2.fromScale(0.5, 0.55),
      AnchorPoint: new Vector2(0.5, 0.5),
      FontFace: Fonts.hand,
      TextColor3: Colors.lavender,
    },
    background,
  );
  return gui;
}

// La cajita de música y la nana, por turnos y bajitas, con un respiro entre una y otra.
function playLobbyMusicForever() {
  const keepPlaying = () => true;
  for (;;) {
    const playedMusicBox = Sfx.piece('mus.musicbox', 0.24, keepPlaying);
    if (playedMusicBox) {
      task.wait(math.random(8, 16));
    }
    const playedLullaby = Sfx.piece('mus.lobby', 0.18, keepPlaying);
    if (playedLullaby) {
      task.wait(math.random(8, 16));
    } else if (!playedMusicBox) {
      task.wait(30);
    }
  }
}

class TravelUi {
  private readonly noticeCard: Frame;
  private readonly noticeLabel: TextLabel;
  private noticeToken = 0;

  constructor() {
    const gui = Ui.screenGui('Departure');
    gui.DisplayOrder = 30;
    this.noticeCard = Ui.card(
      {
        Size: new UDim2(0.8, 0, 0, 44),
        Position: new UDim2(0.5, 0, 0, 24),
        AnchorPoint: new Vector2(0.5, 0),
        Visible: false,
      },
      gui,
    );
    Ui.make('UISizeConstraint', { MaxSize: new Vector2(640, 44) }, this.noticeCard);
    Ui.fitToScreen(this.noticeCard);
    this.noticeLabel = Ui.label(
      {
        Size: new UDim2(1, -24, 1, -10),
        Position: UDim2.fromOffset(12, 5),
        FontFace: Fonts.bodyBold,
        TextWrapped: true,
      },
      this.noticeCard,
    );
  }

  start() {
    Remotes.Notice.onClient((text) => this.showNotice(text));
    pcall(() => TeleportService.SetTeleportGui(buildTravelScreen()));
    task.spawn(playLobbyMusicForever);
  }

  private showNotice(text: string) {
    this.noticeToken += 1;
    const myToken = this.noticeToken;
    this.noticeLabel.Text = text;
    this.noticeCard.Visible = true;
    task.delay(NOTICE_SECONDS, () => {
      if (this.noticeToken === myToken) {
        this.noticeCard.Visible = false;
      }
    });
  }
}

export function startTravelUi() {
  new TravelUi().start();
}
