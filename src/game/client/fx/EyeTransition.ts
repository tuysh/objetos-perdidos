// Al amanecer, a veces: todo se va a negro y un ojo se abre a mirarte. "te vi".
// Coreografía (~6 s): fundido a negro · se entreabre, se abre del todo · busca a sacudidas ·
// te encuentra (sigue al ratón) · "te vi" letra por letra · la pupila se dilata de golpe y todo
// tiembla · dos parpadeos · se cierra despacio · vuelve la luz. El ojo es ./Eye.ts.
import {
  Players,
  RunService,
  TweenService,
  UserInputService,
  Workspace,
} from '@rbxts/services';
import { rumble } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { CollectionRemotes } from 'common/shared/CollectionRemotes';
import * as Sfx from 'common/shared/Sfx';
import { Fonts } from 'common/shared/Theme';
import * as Config from 'game/shared/Config';
import { SystemLines } from 'game/shared/story/SystemLines';
import { onWorldChanged, readWorld } from 'game/shared/WorldState';
import { Eye } from './Eye';

const EYE_WIDTH = 520; // ancho del ojo (px, antes de ajustarlo a la pantalla)
const BLACK = Color3.fromRGB(6, 4, 8);

function playTween(
  instance: Instance,
  seconds: number,
  goal: Record<string, unknown>,
  style: Enum.EasingStyle = Enum.EasingStyle.Sine,
  direction: Enum.EasingDirection = Enum.EasingDirection.InOut,
): Tween {
  const tween = TweenService.Create(
    instance,
    new TweenInfo(seconds, style, direction),
    goal as never,
  );
  tween.Play();
  return tween;
}

export function startEyeTransition() {
  let showing = false;

  const showEyeTransition = () => {
    showing = true;
    const gui = Ui.make(
      'ScreenGui',
      {
        Name: 'EyeTransition',
        DisplayOrder: 200,
        IgnoreGuiInset: true,
        ScreenInsets: Enum.ScreenInsets.None,
        ResetOnSpawn: false,
      },
      Players.LocalPlayer.WaitForChild('PlayerGui'),
    );

    const bg = Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(1, 1),
        BackgroundColor3: BLACK,
        BackgroundTransparency: 1,
        BorderSizePixel: 0,
        Active: false,
        Interactable: false,
      },
      gui,
    );

    const holder = Ui.make(
      'Frame',
      {
        Size: UDim2.fromOffset(EYE_WIDTH, EYE_WIDTH / 2),
        AnchorPoint: new Vector2(0.5, 0.5),
        Position: UDim2.fromScale(0.5, 0.46),
        BackgroundTransparency: 1,
      },
      bg,
    );

    const viewport =
      Workspace.CurrentCamera?.ViewportSize ?? new Vector2(1280, 720);
    const fit = math.clamp(
      math.min(viewport.X / 640, viewport.Y / 380),
      0.45,
      1.4,
    );
    const scale = Ui.make(
      'UIScale',
      {
        Scale: fit * 0.94,
      },
      holder,
    );
    const eye = new Eye(holder, EYE_WIDTH, {
      lid: BLACK,
      veins: 16,
    });

    const text = Ui.label(
      {
        Text: '',
        Size: UDim2.fromOffset(260, 30),
        AnchorPoint: new Vector2(0.5, 0),
        Position: new UDim2(0.5, 0, 0.46, (EYE_WIDTH / 4) * fit + 28),
        FontFace: Fonts.typewriter,
        TextColor3: Color3.fromRGB(196, 190, 196),
      },
      bg,
    );

    const heart = Sfx.make('heartbeat', gui, {
      volume: 0,
      speed: 0.8,
      looped: true,
    });
    heart.Play();
    playTween(heart, 1, {
      Volume: 0.6,
    });
    Sfx.make('whisper', gui, {
      volume: 0.7,
      looped: false,
    }).Play();
    CollectionRemotes.ClientAchievement.fireServer('ojo');

    // Cuando te encuentra, te sigue (al ratón; con mando o táctil, te mira de frente).
    // `shakeUntil` hace temblar todo un momento.
    let found = false;
    let shakeUntil = 0;

    const connection = RunService.RenderStepped.Connect(() => {
      if (found) {
        if (UserInputService.MouseEnabled) {
          const center = holder.AbsolutePosition.add(
            holder.AbsoluteSize.div(2),
          );
          const delta = UserInputService.GetMouseLocation().sub(center);
          eye.look = new Vector2(
            math.clamp(delta.X / 320, -1, 1),
            math.clamp(delta.Y / 200, -1, 1),
          );
        } else {
          eye.look = new Vector2(0, 0.15);
        }
      }
      const shakeAmount = math.max(0, shakeUntil - os.clock()) * 14;
      holder.Position = new UDim2(
        0.5,
        (math.random() - 0.5) * shakeAmount,
        0.46,
        (math.random() - 0.5) * shakeAmount,
      );
    });

    task.spawn(() => {
      playTween(
        bg,
        0.35,
        {
          BackgroundTransparency: 0,
        },
        Enum.EasingStyle.Quad,
        Enum.EasingDirection.Out,
      );
      task.wait(0.45);
      playTween(scale, 5.5, {
        Scale: fit * 1.05,
      }); // se acerca despacio todo el rato
      eye.open(0.3, 0.7); // se entreabre…
      task.wait(1);
      eye.open(1, 0.55, Enum.EasingStyle.Back); // …y se abre del todo
      task.wait(1.1); // busca a sacudidas (Eye mira solo)
      found = true;
      task.wait(0.35);

      // "te vi", letra por letra
      let shown = '';
      for (const [, code] of utf8.codes(SystemLines.dawnEye)) {
        shown += utf8.char(code);
        text.Text = shown;
        if (code !== 32) {
          Sfx.play('ui.type', {
            volume: 0.3,
            vary: 0.08,
          });
        }
        task.wait(0.11);
      }

      task.wait(0.35);
      eye.dilate(1.9, 0.14); // la pupila, de golpe
      rumble(0.65, 0.25, true);
      shakeUntil = os.clock() + 0.3;
      task.wait(0.7);
      eye.blink();
      task.wait(0.3);
      eye.blink();
      task.wait(0.8);
      eye.open(0, 0.6); // se cierra despacio
      playTween(text, 0.5, {
        TextTransparency: 1,
      });
      playTween(heart, 1, {
        Volume: 0,
      });
      task.wait(0.7);
      playTween(bg, 0.8, {
        BackgroundTransparency: 1,
      });
      task.wait(0.85);
      connection.Disconnect();
      eye.destroy();
      gui.Destroy();
      showing = false;
    });
  };

  let lastPhase = readWorld('Phase');
  onWorldChanged('Phase', (phase) => {
    if (
      lastPhase === 'Night' &&
      phase === 'Day' &&
      !showing &&
      math.random() < Config.DAWN_EYE_CHANCE
    ) {
      showEyeTransition();
    }
    lastPhase = phase;
  });
}
