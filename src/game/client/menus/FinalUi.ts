// Pantallas finales (server/run/Endings): el texto del final escrito a máquina y después el
// récord, los fragmentos que faltan (la pista en silueta) y el modificador más cercano.
// Siempre muestra una meta siguiente (docs/diseno-loop.md, sección 11). Con mando, el botón de
// volver a la casa ya está elegido (A). En el modo difícil (final.hard) la pantalla suma el botón
// «Otra vez», que empieza una partida nueva en el mismo servidor, y no muestra fragmentos.
import { SoundService, TweenService } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts } from 'common/shared/Theme';
import { type FinalKind, type FinalScreen, Remotes } from 'game/shared/Remotes';
import { Endings } from 'game/shared/story/Endings';
import { HardStory } from 'game/shared/story/hard/HardStory';

interface FinalPalette {
  background: Color3;
  ink: Color3;
  font: Font;
}

const PALETTES: Record<FinalKind, FinalPalette> = {
  final1: { background: Color3.fromRGB(255, 250, 240), ink: Color3.fromRGB(70, 60, 60), font: Fonts.hand },
  final2: { background: Color3.fromRGB(232, 238, 255), ink: Color3.fromRGB(50, 60, 96), font: Fonts.hand },
  final3: {
    background: Color3.fromRGB(14, 0, 4),
    ink: Color3.fromRGB(232, 120, 120),
    font: Fonts.typewriter,
  },
  gameover: {
    background: Color3.fromRGB(12, 8, 16),
    ink: Colors.deathInk,
    font: Fonts.typewriter,
  },
};
const LETTER_DELAY = 0.06;
const PAUSE_BETWEEN_LINES = 1.8;
const MUSIC_VOLUME = 0.45;
// En los finales 1 y 2 la partida sigue (o se vota): la pantalla se va sola a los 12 s.
const SECONDS_BEFORE_CLOSING_LOOPABLE = 12;
const SECONDS_BEFORE_CLOSING_OTHERS = 30;
// Lo que se manda a Remotes.FinalChoice (Endings lo valida)
const CHOICE_LOBBY = 'lobby';
const CHOICE_AGAIN = 'again';
// Los dos botones del modo difícil van uno al lado del otro: medio hueco entre ellos a cada lado
const HARD_BUTTON_HALF_GAP = 12;

// Escribe la línea letra por letra, con un tecleo cada dos letras (bloquea mientras escribe).
export function typeOut(label: TextLabel, line: string) {
  const SPACE = 32;
  label.Text = line;
  label.MaxVisibleGraphemes = 0;
  let visibleLetters = 0;
  for (const [, code] of utf8.codes(line)) {
    visibleLetters += 1;
    label.MaxVisibleGraphemes = visibleLetters;
    if (code !== SPACE && visibleLetters % 2 === 0) {
      Sfx.play('ui.type', { volume: 0.25, vary: 0.08 });
    }
    task.wait(LETTER_DELAY);
  }
  label.MaxVisibleGraphemes = -1;
}

// Las noches, el récord (o lo que faltó), los fragmentos y qué desbloquear después.
function recordLines(final: FinalScreen): string[] {
  const copy = Endings.record;
  const lines: string[] = [copy.nights(final.night)];
  if (final.newBest) {
    lines.push(copy.newBest);
  } else {
    lines.push(copy.best(final.best));
    if (final.missing > 0) {
      lines.push(copy.missing(final.missing));
    }
  }
  if (final.hard !== undefined) {
    if (final.hard.line !== undefined && final.hard.line !== '') {
      lines.push(final.hard.line);
    }
    if (final.hard.learned !== undefined && final.hard.learned.size() > 0) {
      lines.push(HardStory.dawnLearned(final.hard.learned.join(', ')));
    }
    return lines; // en el modo difícil no hay fragmentos ni modificadores que desbloquear
  }
  lines.push(copy.fragments(final.fragments, final.totalFragments));
  if (final.hint !== undefined) {
    lines.push(copy.nextFragment(final.hint));
  }
  if (final.nextMod !== undefined) {
    lines.push(copy.nextModifier(final.nextMod.name, final.nextMod.unlock));
  }
  return lines;
}

class FinalScreenWindow {
  private readonly background: Frame;
  private readonly title: TextLabel;
  private readonly storyLine: TextLabel;
  private readonly stats: TextLabel;
  private readonly routeBox: Frame;
  private readonly lobbyButton: TextButton;
  private readonly lobbyHint: Frame;
  private readonly againButton: TextButton;
  private readonly music: Sound;

  constructor() {
    const gui = Ui.screenGui('FinalUi', true);
    gui.DisplayOrder = 240;

    this.background = Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(1, 1),
        BackgroundTransparency: 1,
        BorderSizePixel: 0,
        Visible: false,
        Active: true,
      },
      gui,
    );
    this.title = Ui.label(
      {
        Size: UDim2.fromScale(0.8, 0.1),
        Position: UDim2.fromScale(0.5, 0.17),
        AnchorPoint: new Vector2(0.5, 0.5),
        FontFace: Fonts.title,
      },
      this.background,
    );
    this.storyLine = Ui.label(
      {
        Size: UDim2.fromScale(0.72, 0.14),
        Position: UDim2.fromScale(0.5, 0.4),
        AnchorPoint: new Vector2(0.5, 0.5),
        TextWrapped: true,
      },
      this.background,
    );
    Ui.make('UITextSizeConstraint', { MaxTextSize: 40 }, this.storyLine);
    this.stats = Ui.label(
      {
        Size: UDim2.fromScale(0.7, 0.3),
        Position: UDim2.fromScale(0.5, 0.52),
        AnchorPoint: new Vector2(0.5, 0),
        TextScaled: false,
        TextSize: 22,
        TextWrapped: true,
        TextYAlignment: Enum.TextYAlignment.Top,
        FontFace: Fonts.bodyBold,
        TextTransparency: 1,
      },
      this.background,
    );
    this.routeBox = Ui.make(
      'Frame',
      {
        Size: UDim2.fromOffset(140, 140),
        Position: new UDim2(0.86, 0, 0.55, 0),
        AnchorPoint: new Vector2(0.5, 0.5),
        BackgroundColor3: Colors.night,
        BackgroundTransparency: 0.35,
        BorderSizePixel: 0,
        Visible: false,
      },
      this.background,
    );
    this.againButton = this.buildAgainButton();
    this.lobbyButton = this.buildLobbyButton();
    this.lobbyHint = Ui.glyphHint(this.lobbyButton, Enum.KeyCode.Return, Enum.KeyCode.ButtonA);
    this.music = Sfx.loop('mus.nocturne', SoundService, { volume: 0 });
  }

  private buildLobbyButton(): TextButton {
    const button = Ui.button(
      Endings.buttons.lobby,
      {
        Name: 'Lobby',
        Size: UDim2.fromOffset(280, 50),
        Position: UDim2.fromScale(0.5, 0.86),
        AnchorPoint: new Vector2(0.5, 0),
        BackgroundColor3: Colors.rose,
        Modal: true,
        Visible: false,
      },
      this.background,
      () => Remotes.FinalChoice.fireServer(CHOICE_LOBBY),
    );
    Ui.fitToScreen(button);
    return button;
  }

  // Solo el modo difícil lo muestra. Se crea antes que el del lobby: con mando es el primero elegido.
  private buildAgainButton(): TextButton {
    const button = Ui.button(
      HardStory.again,
      {
        Name: 'Again',
        Size: UDim2.fromOffset(280, 50),
        Position: new UDim2(0.5, -HARD_BUTTON_HALF_GAP, 0.86, 0),
        AnchorPoint: new Vector2(1, 0),
        BackgroundColor3: Colors.mint,
        Modal: true,
        Visible: false,
      },
      this.background,
      () => Remotes.FinalChoice.fireServer(CHOICE_AGAIN),
    );
    Ui.glyphHint(button, Enum.KeyCode.Return, Enum.KeyCode.ButtonA);
    Ui.fitToScreen(button);
    return button;
  }

  start() {
    // Es el final: B no lo cierra
    Ui.registerModal(this.background, { silent: true, onBack: () => {} });
    Remotes.Final.onClient((final) => this.show(final));
    Remotes.FinalClosed.onClient(() => this.close());
  }

  // Alguien pulsó «Otra vez»: la partida nueva ya empezó.
  private close() {
    this.againButton.Visible = false;
    this.lobbyButton.Visible = false;
    this.background.Visible = false;
    TweenService.Create(this.music, new TweenInfo(1), { Volume: 0 }).Play();
  }

  private show(final: FinalScreen) {
    this.applyPalette(PALETTES[final.kind] ?? PALETTES.gameover);
    this.title.Text = final.title;
    this.storyLine.Text = '';
    this.stats.Text = '';
    this.stats.TextTransparency = 1;
    this.lobbyButton.Visible = false;
    this.againButton.Visible = false;
    this.background.Visible = true;
    this.background.BackgroundTransparency = 1;
    TweenService.Create(this.background, new TweenInfo(1.5), { BackgroundTransparency: 0 }).Play();

    // El nocturno empieza desde el principio
    this.music.Stop();
    this.music.Play();
    TweenService.Create(this.music, new TweenInfo(3), { Volume: MUSIC_VOLUME }).Play();

    task.spawn(() => this.playSequence(final));
  }

  private applyPalette(palette: FinalPalette) {
    this.background.BackgroundColor3 = palette.background;
    this.title.TextColor3 = palette.ink;
    this.storyLine.TextColor3 = palette.ink;
    this.storyLine.FontFace = palette.font;
    this.stats.TextColor3 = palette.ink;
  }

  // Normal: solo volver a la sala de espera. Difícil: «Otra vez» y, a su lado, volver.
  private showButtons(final: FinalScreen) {
    this.lobbyButton.Visible = true;
    const isHard = final.hard !== undefined;
    this.againButton.Visible = isHard;
    if (isHard) {
      this.lobbyHint.Destroy(); // el botón elegido con Enter/A es «Otra vez»
    }
    this.lobbyButton.AnchorPoint = new Vector2(isHard ? 0 : 0.5, 0);
    this.lobbyButton.Position = isHard
      ? new UDim2(0.5, HARD_BUTTON_HALF_GAP, 0.86, 0)
      : UDim2.fromScale(0.5, 0.86);
  }

  // Las líneas del final, luego el récord y el botón; en los finales 1 y 2, al rato se cierra.
  // Los últimos 20 s, en la caja. Misma idea que la tarjeta de la captura: FinalUi no importa hard/.
  private drawRoute(points: Vector2[] | undefined) {
    this.routeBox.ClearAllChildren();
    if (points === undefined || points.size() < 2) {
      this.routeBox.Visible = false;
      return;
    }
    this.routeBox.Visible = true;
    const box = 140;
    let minX = math.huge;
    let minY = math.huge;
    let maxX = -math.huge;
    let maxY = -math.huge;
    for (const point of points) {
      minX = math.min(minX, point.X);
      minY = math.min(minY, point.Y);
      maxX = math.max(maxX, point.X);
      maxY = math.max(maxY, point.Y);
    }
    const span = math.max(maxX - minX, maxY - minY, 1);
    const pad = 10;
    const inner = box - pad * 2;
    for (let index = 1; index < points.size(); index++) {
      const a = points[index - 1];
      const b = points[index];
      const ax = pad + ((a.X - minX) / span) * inner;
      const ay = pad + ((a.Y - minY) / span) * inner;
      const bx = pad + ((b.X - minX) / span) * inner;
      const by = pad + ((b.Y - minY) / span) * inner;
      const dx = bx - ax;
      const dy = by - ay;
      Ui.make(
        'Frame',
        {
          AnchorPoint: new Vector2(0.5, 0.5),
          Position: UDim2.fromOffset((ax + bx) / 2, (ay + by) / 2),
          Size: UDim2.fromOffset(math.max(math.sqrt(dx * dx + dy * dy), 1), 2),
          Rotation: math.deg(math.atan2(dy, dx)),
          BackgroundColor3: Colors.rose,
          BorderSizePixel: 0,
        },
        this.routeBox,
      );
    }
  }

  private playSequence(final: FinalScreen) {
    task.wait(1.6);
    for (const line of final.lines) {
      typeOut(this.storyLine, line);
      task.wait(PAUSE_BETWEEN_LINES);
    }
    if (final.continued !== undefined) {
      typeOut(this.storyLine, final.continued);
    }

    this.stats.Text = recordLines(final).join('\n');
    this.drawRoute(final.hard?.route);
    TweenService.Create(this.stats, new TweenInfo(1), { TextTransparency: 0 }).Play();
    this.showButtons(final);
    Ui.selectFirstButton(this.background);

    const isLoopable = final.kind === 'final1' || final.kind === 'final2';
    task.wait(isLoopable ? SECONDS_BEFORE_CLOSING_LOOPABLE : SECONDS_BEFORE_CLOSING_OTHERS);
    if (isLoopable) {
      TweenService.Create(this.background, new TweenInfo(1.5), { BackgroundTransparency: 1 }).Play();
      TweenService.Create(this.music, new TweenInfo(1.5), { Volume: 0 }).Play();
      task.wait(1.5);
      this.background.Visible = false;
    }
  }
}

export function startFinalUi() {
  new FinalScreenWindow().start();
}
