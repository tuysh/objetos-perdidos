// Pantalla de muerte: negro, título a máquina según la causa, qué pasó (bulto, mejora agrietada,
// grietas) y cuándo despiertas (enseguida, al amanecer o ya no). Suena un acorde roto y el dron.
// Se desvanece sola; de noche sigue SpectateUi.
import { RunService, SoundService, TweenService } from '@rbxts/services';
import { rumble } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts } from 'common/shared/Theme';
import { Remotes } from 'game/shared/Remotes';
import { SystemLines } from 'game/shared/story/SystemLines';

const SUBTITLE_COLOR = Color3.fromRGB(214, 200, 196);
const LIST_COLOR = Color3.fromRGB(176, 168, 176);
const BACKGROUND_COLOR = Color3.fromRGB(8, 4, 10);

export function startDeathScreen() {
  const gui = Ui.screenGui('DeathScreen', true);
  gui.DisplayOrder = 150;

  const background = Ui.make(
    'Frame',
    {
      Size: UDim2.fromScale(1, 1),
      BackgroundColor3: BACKGROUND_COLOR,
      BackgroundTransparency: 1,
      BorderSizePixel: 0,
      Active: false,
      Interactable: false,
      Visible: false,
    },
    gui,
  );

  const titleLabel = Ui.label(
    {
      Size: UDim2.fromScale(0.86, 0.16),
      Position: UDim2.fromScale(0.5, 0.27),
      AnchorPoint: new Vector2(0.5, 0.5),
      TextColor3: Colors.blood,
      FontFace: Fonts.typewriter,
      TextTransparency: 1,
    },
    background,
  );

  const subLabel = Ui.label(
    {
      Size: UDim2.fromScale(0.7, 0.06),
      Position: UDim2.fromScale(0.5, 0.39),
      AnchorPoint: new Vector2(0.5, 0.5),
      TextColor3: SUBTITLE_COLOR,
      FontFace: Fonts.typewriter,
      TextTransparency: 1,
    },
    background,
  );

  const listLabel = Ui.label(
    {
      Size: UDim2.fromScale(0.62, 0.32),
      Position: UDim2.fromScale(0.5, 0.68),
      AnchorPoint: new Vector2(0.5, 0.5),
      TextColor3: LIST_COLOR,
      FontFace: Fonts.typewriter,
      TextScaled: false,
      TextSize: 19,
      TextWrapped: true,
      TextYAlignment: Enum.TextYAlignment.Top,
      TextTransparency: 1,
    },
    background,
  );

  const labels: TextLabel[] = [
    titleLabel,
    subLabel,
    listLabel,
  ];
  const basePositions: UDim2[] = labels.map((item) => {
    return item.Position;
  });

  const drone = Sfx.loop('amb.drone', SoundService, {
    volume: 0,
    speed: 0.7,
  });

  let token = 0;
  let shakeConnection: RBXScriptConnection | undefined;

  Remotes.DeathScreen.onClient((cause, lines, respawn) => {
    token += 1;
    const currentToken = token;

    const deathTitle =
      SystemLines.deathTitles[cause] ?? SystemLines.deathTitles.Otro;
    const texts: string[] = [];
    for (const line of lines) {
      if (texts.size() < 8) {
        texts.push(line.sub(1, 80));
      }
    }
    const respawnText = SystemLines.respawn[respawn];
    if (respawnText !== undefined) {
      texts.push('');
      texts.push(respawnText);
    }

    titleLabel.Text = deathTitle.title;
    subLabel.Text = deathTitle.subtitle;
    listLabel.Text = texts.join('\n');

    background.BackgroundTransparency = 0;
    background.Visible = true;
    Sfx.play('ui.death', {
      volume: 0.8,
    });
    rumble(0.85, 0.35, true);
    drone.Volume = 0.5;

    const fadeIn = new TweenInfo(0.6);
    for (const item of labels) {
      TweenService.Create(item, fadeIn, {
        TextTransparency: 0,
      }).Play();
    }

    shakeConnection?.Disconnect();
    shakeConnection = RunService.RenderStepped.Connect(() => {
      labels.forEach((item, index) => {
        const jitter = UDim2.fromOffset(math.random(-2, 2), math.random(-2, 2));
        item.Position = basePositions[index].add(jitter);
      });
    });

    task.delay(3.9, () => {
      if (token !== currentToken) {
        return;
      }
      const fadeOut = new TweenInfo(0.6);
      TweenService.Create(background, fadeOut, {
        BackgroundTransparency: 1,
      }).Play();
      TweenService.Create(drone, fadeOut, {
        Volume: 0,
      }).Play();
      for (const item of labels) {
        TweenService.Create(item, fadeOut, {
          TextTransparency: 1,
        }).Play();
      }
      task.wait(0.7);
      if (token === currentToken) {
        shakeConnection?.Disconnect();
        shakeConnection = undefined;
        labels.forEach((item, index) => {
          item.Position = basePositions[index];
        });
        background.Visible = false;
      }
    });
  });
}
