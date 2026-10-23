// Alarma roja a pantalla completa cuando el hijo va a entrar al refugio o a romper algo
// (suena la sirena del refugio, si se compró la Alarma).
import { SoundService, TweenService } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts } from 'common/shared/Theme';
import { Remotes } from 'game/shared/Remotes';

const ALARM_DURATION_SECONDS = 6;

export function startAlarm() {
  const gui = Ui.screenGui('Alarm', true);
  gui.DisplayOrder = 50;

  const overlay = Ui.make(
    'Frame',
    {
      Size: UDim2.fromScale(1, 1),
      BackgroundColor3: Color3.fromRGB(200, 0, 20),
      BackgroundTransparency: 1,
      Active: false,
      Visible: false,
    },
    gui,
  );
  const label = Ui.label(
    {
      Size: UDim2.fromScale(0.8, 0.2),
      Position: UDim2.fromScale(0.5, 0.5),
      AnchorPoint: new Vector2(0.5, 0.5),
      TextColor3: Colors.paper,
      FontFace: Fonts.typewriter,
    },
    overlay,
  );
  Ui.make(
    'UIStroke',
    {
      Thickness: 3,
      Color: Colors.blood,
    },
    label,
  );

  const siren = Sfx.make('alarm', SoundService, {
    volume: 0.8,
    looped: false,
  });

  let token = 0;
  Remotes.Alarm.onClient((text) => {
    token += 1;
    const currentToken = token;

    label.Text = text;
    overlay.BackgroundTransparency = 0.7;
    overlay.Visible = true;
    TweenService.Create(
      overlay,
      new TweenInfo(
        0.5,
        Enum.EasingStyle.Sine,
        Enum.EasingDirection.InOut,
        5,
        true,
      ),
      {
        BackgroundTransparency: 0.35,
      },
    ).Play();
    siren.Stop();
    siren.Play();

    task.delay(ALARM_DURATION_SECONDS, () => {
      if (token === currentToken) {
        overlay.Visible = false;
      }
    });
  });
}
