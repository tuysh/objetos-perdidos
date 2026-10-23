// Interfaz de la cola del lobby: tarjeta con la cuenta atrás del cuarto y avisos breves de la
// puerta. También pone la música del lobby y la pantalla que se ve durante el viaje al juego (en
// vez de la de Roblox: TeleportService.SetTeleportGui).
import { TeleportService } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts } from 'common/shared/Theme';
import { type QueueState, Remotes } from 'lobby/shared/Remotes';
import { Story } from 'lobby/shared/Story';

const NOTICE_SECONDS = 4;

function bannerFor(state: QueueState): string | undefined {
  if (state.waiting) {
    return Story.queueFull;
  }
  if (state.inQueue && state.secondsLeft !== undefined) {
    return Story.queueCountdown(state.secondsLeft, state.count, state.max);
  }
  return undefined;
}

// Lo que se ve mientras viajas al juego: la noche y una frase (luego sigue la pantalla de carga).
function travelGui(): ScreenGui {
  const gui = new Instance('ScreenGui');
  gui.Name = 'Travel';
  gui.IgnoreGuiInset = true;
  gui.ScreenInsets = Enum.ScreenInsets.None;
  gui.DisplayOrder = 1000;
  const bg = Ui.make(
    'Frame',
    {
      Size: UDim2.fromScale(1, 1),
      BackgroundColor3: new Color3(1, 1, 1),
      BorderSizePixel: 0,
    },
    gui,
  );
  Ui.make(
    'UIGradient',
    {
      Rotation: 90,
      Color: new ColorSequence(Colors.night, Colors.plum),
    },
    bg,
  );
  Ui.label(
    {
      Text: Story.travelTitle,
      Size: new UDim2(0.8, 0, 0, 56),
      Position: UDim2.fromScale(0.5, 0.45),
      AnchorPoint: new Vector2(0.5, 0.5),
      FontFace: Fonts.title,
      TextColor3: Colors.moon,
    },
    bg,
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
    bg,
  );
  return gui;
}

export function startQueueUi() {
  const gui = Ui.screenGui('Queue');

  const banner = Ui.card(
    {
      Size: new UDim2(0.8, 0, 0, 52),
      Position: new UDim2(0.5, 0, 1, -24),
      AnchorPoint: new Vector2(0.5, 1),
      BackgroundColor3: Colors.night,
      Visible: false,
    },
    gui,
  );
  Ui.make(
    'UISizeConstraint',
    {
      MaxSize: new Vector2(580, 52),
    },
    banner,
  );
  Ui.fitToScreen(banner);
  const bannerText = Ui.label(
    {
      Size: new UDim2(1, -24, 1, -12),
      Position: UDim2.fromOffset(12, 6),
      FontFace: Fonts.title,
      TextColor3: Colors.moon,
    },
    banner,
  );

  const noticeCard = Ui.card(
    {
      Size: new UDim2(0.8, 0, 0, 44),
      Position: new UDim2(0.5, 0, 0, 90),
      AnchorPoint: new Vector2(0.5, 0),
      Visible: false,
    },
    gui,
  );
  Ui.make(
    'UISizeConstraint',
    {
      MaxSize: new Vector2(640, 44),
    },
    noticeCard,
  );
  Ui.fitToScreen(noticeCard);
  const noticeLabel = Ui.label(
    {
      Size: new UDim2(1, -24, 1, -10),
      Position: UDim2.fromOffset(12, 5),
      FontFace: Fonts.bodyBold,
    },
    noticeCard,
  );

  let noticeToken = 0; // evita que un aviso viejo oculte uno más nuevo
  let lastSeconds = -1;

  Remotes.QueueState.onClient((state) => {
    const text = bannerFor(state);
    if (text !== undefined && !banner.Visible) {
      Sfx.play('ui.toast', {
        volume: 0.4,
      });
    }
    banner.Visible = text !== undefined;
    bannerText.Text = text ?? '';
    const seconds = state.secondsLeft;
    if (
      seconds !== undefined &&
      seconds !== lastSeconds &&
      seconds <= 5 &&
      state.inQueue
    ) {
      Sfx.play('ui.tick', {
        volume: 0.4,
      });
    }
    lastSeconds = seconds ?? -1;
  });

  Remotes.Notice.onClient((text) => {
    noticeToken += 1;
    const token = noticeToken;
    noticeLabel.Text = text;
    noticeCard.Visible = true;
    task.delay(NOTICE_SECONDS, () => {
      if (noticeToken === token) {
        noticeCard.Visible = false;
      }
    });
  });

  pcall(() => {
    return TeleportService.SetTeleportGui(travelGui());
  });

  // La cajita de música y la nana, por turnos y bajitas, con un respiro entre una y otra
  task.spawn(() => {
    const always = () => {
      return true;
    };
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const a = Sfx.piece('mus.musicbox', 0.35, always, undefined, 88);
      const b = Sfx.piece('mus.lobby', 0.3, always, undefined, 70);
      task.wait(a || b ? math.random(8, 16) : 30);
    }
  });
}
