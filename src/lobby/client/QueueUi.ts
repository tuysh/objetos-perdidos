// Interfaz de la cola del lobby: tarjeta abajo con la cuenta atrás del cuarto y avisos breves de
// la puerta arriba. También pone la música del lobby y la pantalla que se ve durante el viaje al
// juego (en vez de la de Roblox: TeleportService.SetTeleportGui).
import { TeleportService } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts } from 'common/shared/Theme';
import { type QueueState, Remotes } from 'lobby/shared/Remotes';
import { Story } from 'lobby/shared/Story';
import { RoomAudio } from './RoomAudio';

const NOTICE_SECONDS = 4;
const TICK_FROM_SECONDS = 5;

// "Cuarto lleno" o la cuenta atrás; fuera de un cuarto, nada.
function countdownText(state: QueueState): string | undefined {
  if (state.waiting) {
    return Story.queueFull;
  }
  if (state.inQueue && state.secondsLeft !== undefined) {
    const text = Story.queueCountdown(state.secondsLeft, state.count, state.max);
    return `${Story.modes[state.mode].title}  ·  ${text}`;
  }
  return undefined;
}

// Lo que se ve mientras viajas al juego: la noche y una frase (luego sigue la pantalla de carga).
function buildTravelScreen(): ScreenGui {
  const gui = new Instance('ScreenGui');
  gui.Name = 'Travel';
  gui.IgnoreGuiInset = true;
  gui.ScreenInsets = Enum.ScreenInsets.None;
  gui.DisplayOrder = 1000;
  const background = Ui.make(
    'Frame',
    { Size: UDim2.fromScale(1, 1), BackgroundColor3: new Color3(1, 1, 1), BorderSizePixel: 0 },
    gui,
  );
  Ui.make('UIGradient', { Rotation: 90, Color: new ColorSequence(Colors.night, Colors.plum) }, background);
  Ui.label(
    {
      Text: Story.travelTitle,
      Size: new UDim2(0.8, 0, 0, 56),
      Position: UDim2.fromScale(0.5, 0.45),
      AnchorPoint: new Vector2(0.5, 0.5),
      FontFace: Fonts.title,
      TextColor3: Colors.moon,
    },
    background,
  );
  Ui.label(
    {
      Text: Story.travelLine,
      Size: new UDim2(0.7, 0, 0, 26),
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

class QueueUi {
  private readonly rooms = new RoomAudio();
  private readonly countdownCard: Frame;
  private readonly countdownLabel: TextLabel;
  private readonly noticeCard: Frame;
  private readonly noticeLabel: TextLabel;
  private lastSecondsLeft = -1;
  // Cada aviso nuevo sube este número: así uno viejo no esconde uno más nuevo.
  private noticeToken = 0;

  constructor() {
    const gui = Ui.screenGui('Queue');

    this.countdownCard = Ui.card(
      {
        Size: new UDim2(0.8, 0, 0, 52),
        Position: new UDim2(0.5, 0, 1, -24),
        AnchorPoint: new Vector2(0.5, 1),
        BackgroundColor3: Colors.night,
        Visible: false,
      },
      gui,
    );
    Ui.make('UISizeConstraint', { MaxSize: new Vector2(580, 52) }, this.countdownCard);
    Ui.fitToScreen(this.countdownCard);
    this.countdownLabel = Ui.label(
      {
        Size: new UDim2(1, -24, 1, -12),
        Position: UDim2.fromOffset(12, 6),
        FontFace: Fonts.title,
        TextColor3: Colors.moon,
      },
      this.countdownCard,
    );

    this.noticeCard = Ui.card(
      {
        Size: new UDim2(0.8, 0, 0, 44),
        Position: new UDim2(0.5, 0, 0, 90),
        AnchorPoint: new Vector2(0.5, 0),
        Visible: false,
      },
      gui,
    );
    Ui.make('UISizeConstraint', { MaxSize: new Vector2(640, 44) }, this.noticeCard);
    Ui.fitToScreen(this.noticeCard);
    this.noticeLabel = Ui.label(
      { Size: new UDim2(1, -24, 1, -10), Position: UDim2.fromOffset(12, 5), FontFace: Fonts.bodyBold },
      this.noticeCard,
    );
  }

  start() {
    Remotes.QueueState.onClient((state) => this.showCountdown(state));
    Remotes.Notice.onClient((text) => this.showNotice(text));
    pcall(() => TeleportService.SetTeleportGui(buildTravelScreen()));
    task.spawn(playLobbyMusicForever);
  }

  // Suena al aparecer, y hace tic en los últimos 5 segundos.
  private showCountdown(state: QueueState) {
    this.rooms.enter(state.max);
    const text = countdownText(state);
    if (text !== undefined && !this.countdownCard.Visible) {
      Sfx.play('ui.toast', { volume: 0.4 });
    }
    this.countdownCard.Visible = text !== undefined;
    this.countdownLabel.Text = text ?? '';

    const secondsLeft = state.secondsLeft;
    const isNewSecond = secondsLeft !== undefined && secondsLeft !== this.lastSecondsLeft;
    if (isNewSecond && secondsLeft <= TICK_FROM_SECONDS && state.inQueue) {
      Sfx.play('ui.tick', { volume: 0.4 });
    }
    this.lastSecondsLeft = secondsLeft ?? -1;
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

export function startQueueUi() {
  new QueueUi().start();
}
