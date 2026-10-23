// Pantalla de muerte: negro, título a máquina según la causa, qué pasó (bulto, mejora agrietada,
// grietas) y cuándo despiertas (enseguida, al amanecer o ya no). Suena un acorde roto y el dron;
// las letras tiemblan. Se desvanece sola; de noche sigue SpectateUi.
import { RunService, SoundService, TweenService } from '@rbxts/services';
import { rumble } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts } from 'common/shared/Theme';
import { type DeathCause, Remotes, type RespawnTime } from 'game/shared/Remotes';
import { SystemLines } from 'game/shared/story/SystemLines';

const SUBTITLE_COLOR = Color3.fromRGB(214, 200, 196);
const LIST_COLOR = Color3.fromRGB(176, 168, 176);
const BACKGROUND_COLOR = Color3.fromRGB(8, 4, 10);
const MAX_LINES = 8;
const MAX_LINE_LENGTH = 80;
const SECONDS_BEFORE_FADING = 3.9;
const FADE_SECONDS = 0.6;

// Lo que pasó (como mucho 8 líneas) y, separado por una línea vacía, cuándo despiertas.
function bodyText(lines: string[], respawn: RespawnTime): string {
  const texts = lines.filter((_, index) => index < MAX_LINES).map((line) => line.sub(1, MAX_LINE_LENGTH));
  const respawnText = SystemLines.respawn[respawn];
  if (respawnText !== undefined) {
    texts.push('');
    texts.push(respawnText);
  }
  return texts.join('\n');
}

class DeathScreen {
  private readonly background: Frame;
  private readonly title: TextLabel;
  private readonly subtitle: TextLabel;
  private readonly body: TextLabel;
  private readonly labels: TextLabel[];
  private readonly restingPositions: UDim2[];
  private readonly drone: Sound;
  private shakeConnection: RBXScriptConnection | undefined;
  // Cada muerte nueva sube este número: así el desvanecido de la anterior no apaga esta.
  private showToken = 0;

  constructor() {
    const gui = Ui.screenGui('DeathScreen', true);
    gui.DisplayOrder = 150;

    this.background = Ui.make(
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
    this.title = this.makeText(UDim2.fromScale(0.86, 0.16), UDim2.fromScale(0.5, 0.27), Colors.blood);
    this.subtitle = this.makeText(UDim2.fromScale(0.7, 0.06), UDim2.fromScale(0.5, 0.39), SUBTITLE_COLOR);
    this.body = this.makeText(UDim2.fromScale(0.62, 0.32), UDim2.fromScale(0.5, 0.68), LIST_COLOR);
    this.body.TextScaled = false;
    this.body.TextSize = 19;
    this.body.TextWrapped = true;
    this.body.TextYAlignment = Enum.TextYAlignment.Top;

    this.labels = [this.title, this.subtitle, this.body];
    this.restingPositions = this.labels.map((label) => label.Position);
    this.drone = Sfx.loop('amb.drone', SoundService, { volume: 0, speed: 0.7 });
  }

  // Texto a máquina centrado en `position`, invisible hasta que se muestra.
  private makeText(size: UDim2, position: UDim2, color: Color3): TextLabel {
    return Ui.label(
      {
        Size: size,
        Position: position,
        AnchorPoint: new Vector2(0.5, 0.5),
        TextColor3: color,
        FontFace: Fonts.typewriter,
        TextTransparency: 1,
      },
      this.background,
    );
  }

  start() {
    Remotes.DeathScreen.onClient((cause, lines, respawn) => this.show(cause, lines, respawn));
  }

  private show(cause: DeathCause, lines: string[], respawn: RespawnTime) {
    this.showToken += 1;
    const myToken = this.showToken;

    const titles = SystemLines.deathTitles[cause] ?? SystemLines.deathTitles.Otro;
    this.title.Text = titles.title;
    this.subtitle.Text = titles.subtitle;
    this.body.Text = bodyText(lines, respawn);

    this.background.BackgroundTransparency = 0;
    this.background.Visible = true;
    Sfx.play('ui.death', { volume: 0.8 });
    rumble(0.85, 0.35, true);
    this.drone.Volume = 0.5;
    for (const label of this.labels) {
      TweenService.Create(label, new TweenInfo(FADE_SECONDS), { TextTransparency: 0 }).Play();
    }
    this.startShaking();

    task.delay(SECONDS_BEFORE_FADING, () => {
      if (this.showToken === myToken) {
        this.fadeOut(myToken);
      }
    });
  }

  // Cada cuadro, las letras se mueven uno o dos píxeles al azar.
  private startShaking() {
    this.shakeConnection?.Disconnect();
    this.shakeConnection = RunService.RenderStepped.Connect(() => {
      this.labels.forEach((label, index) => {
        const jitter = UDim2.fromOffset(math.random(-2, 2), math.random(-2, 2));
        label.Position = this.restingPositions[index].add(jitter);
      });
    });
  }

  private fadeOut(myToken: number) {
    const fade = new TweenInfo(FADE_SECONDS);
    TweenService.Create(this.background, fade, { BackgroundTransparency: 1 }).Play();
    TweenService.Create(this.drone, fade, { Volume: 0 }).Play();
    for (const label of this.labels) {
      TweenService.Create(label, fade, { TextTransparency: 1 }).Play();
    }

    task.wait(FADE_SECONDS + 0.1);
    if (this.showToken !== myToken) {
      return;
    }
    this.shakeConnection?.Disconnect();
    this.shakeConnection = undefined;
    this.labels.forEach((label, index) => {
      label.Position = this.restingPositions[index];
    });
    this.background.Visible = false;
  }
}

export function startDeathScreen() {
  new DeathScreen().start();
}
