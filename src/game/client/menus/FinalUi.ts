// Pantallas finales (server/Endings): el texto del final escrito a máquina y después el
// récord, los fragmentos que faltan (la pista en silueta) y el modificador más cercano.
// Siempre muestra una meta siguiente (docs/diseno-loop.md, sección 11). Con mando, el botón de
// volver a la casa ya está elegido (A).
import { SoundService, TweenService } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Colors, Fonts } from 'common/shared/Theme';
import { type FinalKind, type FinalScreen, Remotes } from 'game/shared/Remotes';
import { Endings } from 'game/shared/story/Endings';

interface FinalPalette {
  bg: Color3;
  ink: Color3;
  font: Font;
}

const PALETTE: Record<FinalKind, FinalPalette> = {
  final1: {
    bg: Color3.fromRGB(255, 250, 240),
    ink: Color3.fromRGB(70, 60, 60),
    font: Fonts.hand,
  },
  final2: {
    bg: Color3.fromRGB(232, 238, 255),
    ink: Color3.fromRGB(50, 60, 96),
    font: Fonts.hand,
  },
  final3: {
    bg: Color3.fromRGB(14, 0, 4),
    ink: Color3.fromRGB(232, 120, 120),
    font: Fonts.typewriter,
  },
  gameover: {
    bg: Color3.fromRGB(12, 8, 16),
    ink: Color3.fromRGB(232, 206, 222),
    font: Fonts.typewriter,
  },
};

function typeOutLine(label: TextLabel, line: string) {
  label.Text = line;
  label.MaxVisibleGraphemes = 0;
  let graphemeCount = 0;
  for (const [, code] of utf8.codes(line)) {
    graphemeCount += 1;
    label.MaxVisibleGraphemes = graphemeCount;
    if (code !== 32 && graphemeCount % 2 === 0) {
      Sfx.play('ui.type', {
        volume: 0.25,
        vary: 0.08,
      });
    }
    task.wait(0.06);
  }
  label.MaxVisibleGraphemes = -1;
}

function buildRecordLines(data: FinalScreen): string[] {
  const recordCopy = Endings.record;
  const rows: string[] = [
    recordCopy.nights(data.night),
  ];
  if (data.newBest) {
    rows.push(recordCopy.newBest);
  } else {
    rows.push(recordCopy.best(data.best));
    if (data.missing > 0) {
      rows.push(recordCopy.missing(data.missing));
    }
  }
  rows.push(recordCopy.fragments(data.fragments, data.totalFragments));
  if (data.hint !== undefined) {
    rows.push(recordCopy.nextFragment(data.hint));
  }
  if (data.nextMod !== undefined) {
    rows.push(recordCopy.nextModifier(data.nextMod.name, data.nextMod.unlock));
  }
  return rows;
}

export function startFinalUi() {
  const gui = Ui.screenGui('FinalUi', true);
  gui.DisplayOrder = 240;

  const background = Ui.make(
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

  const titleLabel = Ui.label(
    {
      Size: UDim2.fromScale(0.8, 0.1),
      Position: UDim2.fromScale(0.5, 0.17),
      AnchorPoint: new Vector2(0.5, 0.5),
      FontFace: Fonts.title,
    },
    background,
  );

  const lineLabel = Ui.label(
    {
      Size: UDim2.fromScale(0.72, 0.14),
      Position: UDim2.fromScale(0.5, 0.4),
      AnchorPoint: new Vector2(0.5, 0.5),
      TextWrapped: true,
    },
    background,
  );
  Ui.make(
    'UITextSizeConstraint',
    {
      MaxTextSize: 40,
    },
    lineLabel,
  );

  const statsLabel = Ui.label(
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
    background,
  );

  const lobbyButton = Ui.button(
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
    background,
    () => {
      Remotes.FinalChoice.fireServer();
    },
  );
  Ui.glyphHint(lobbyButton, Enum.KeyCode.Return, Enum.KeyCode.ButtonA);
  Ui.fitToScreen(lobbyButton);

  // Es el final: B no lo cierra
  Ui.registerModal(background, {
    silent: true,
    onBack: () => {},
  });

  const music = Sfx.loop('mus.nocturne', SoundService, {
    volume: 0,
  });

  Remotes.Final.onClient((data) => {
    const palette = PALETTE[data.kind] ?? PALETTE.gameover;
    background.BackgroundColor3 = palette.bg;
    titleLabel.TextColor3 = palette.ink;
    lineLabel.TextColor3 = palette.ink;
    statsLabel.TextColor3 = palette.ink;
    lineLabel.FontFace = palette.font;
    titleLabel.Text = data.title;
    lineLabel.Text = '';
    statsLabel.Text = '';
    statsLabel.TextTransparency = 1;
    lobbyButton.Visible = false;
    background.Visible = true;
    background.BackgroundTransparency = 1;

    TweenService.Create(background, new TweenInfo(1.5), {
      BackgroundTransparency: 0,
    }).Play();
    music.Stop(); // el nocturno empieza desde el principio
    music.Play();
    TweenService.Create(music, new TweenInfo(3), {
      Volume: 0.45,
    }).Play();

    task.spawn(() => {
      task.wait(1.6);
      for (const line of data.lines) {
        typeOutLine(lineLabel, line);
        task.wait(1.8);
      }
      if (data.continued !== undefined) {
        typeOutLine(lineLabel, data.continued);
      }

      statsLabel.Text = buildRecordLines(data).join('\n');
      TweenService.Create(statsLabel, new TweenInfo(1), {
        TextTransparency: 0,
      }).Play();
      lobbyButton.Visible = true;
      Ui.selectFirstButton(background);

      const isLoopableEnding = data.kind === 'final1' || data.kind === 'final2';
      task.wait(isLoopableEnding ? 12 : 30);

      // En los finales 1 y 2 sigue la partida (o el voto): la pantalla se va sola
      if (isLoopableEnding) {
        TweenService.Create(background, new TweenInfo(1.5), {
          BackgroundTransparency: 1,
        }).Play();
        TweenService.Create(music, new TweenInfo(1.5), {
          Volume: 0,
        }).Play();
        task.wait(1.5);
        background.Visible = false;
      }
    });
  });
}
