// Fallos sin sentido de la interfaz, raros (uno cada 60-120 s). Nunca bloquean la entrada.
//   alguien entró (sin nombre) · la imagen se congela · un mensaje de chat que no es de nadie ·
//   una palabra roja en el centro · tu nombre, dudando de ti
import { Players, TweenService } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Fonts } from 'common/shared/Theme';
import { WorldCopy } from 'game/shared/story/WorldCopy';

const MIN_SECONDS_BETWEEN = 60;
const MAX_SECONDS_BETWEEN = 120;
const WHITE = new Color3(1, 1, 1);

// Espera, desvanece el texto (y su fondo) y lo borra.
function fadeOutAndDestroy(label: TextLabel, delaySeconds: number, fadeSeconds: number) {
  task.wait(delaySeconds);
  TweenService.Create(label, new TweenInfo(fadeSeconds), {
    TextTransparency: 1,
    BackgroundTransparency: 1,
  }).Play();
  task.wait(fadeSeconds);
  label.Destroy();
}

class Glitches {
  private readonly gui: ScreenGui;

  constructor() {
    this.gui = Ui.screenGui('Glitches', true);
    this.gui.DisplayOrder = 50;
  }

  start() {
    const glitches = [
      () => this.someoneJoined(),
      () => this.freezeImage(),
      () => this.ghostChatMessage(),
      () => this.flashWord(),
      () => this.doubtYourName(),
    ];
    task.spawn(() => {
      for (;;) {
        task.wait(math.random(MIN_SECONDS_BETWEEN, MAX_SECONDS_BETWEEN));
        task.spawn(glitches[math.random(0, glitches.size() - 1)]);
      }
    });
  }

  // "Alguien entró al servidor:" arriba a la derecha, sin nombre.
  private someoneJoined() {
    const toast = Ui.label(
      {
        TextColor3: WHITE,
        Text: WorldCopy.glitchJoin,
        Size: UDim2.fromOffset(300, 32),
        Position: new UDim2(1, -312, 0, 12),
        BackgroundTransparency: 0.35,
        BackgroundColor3: Color3.fromRGB(25, 25, 30),
        FontFace: Fonts.body,
        TextXAlignment: Enum.TextXAlignment.Left,
        Active: false,
        Interactable: false,
      },
      this.gui,
    );
    Ui.make('UIPadding', { PaddingLeft: new UDim(0, 10) }, toast);
    fadeOutAndDestroy(toast, 4, 1);
  }

  // Pantalla gris con "SEÑAL PERDIDA" un instante.
  private freezeImage() {
    const cover = Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(1, 1),
        BackgroundColor3: Color3.fromRGB(128, 128, 128),
        BackgroundTransparency: 0.25,
        BorderSizePixel: 0,
        Active: false,
        Interactable: false,
      },
      this.gui,
    );
    Ui.label(
      {
        TextColor3: WHITE,
        Text: WorldCopy.glitchSignal,
        Size: UDim2.fromScale(0.5, 0.08),
        Position: UDim2.fromScale(0.25, 0.46),
        FontFace: Fonts.pixel,
        Active: false,
        Interactable: false,
      },
      cover,
    );
    Sfx.play('static', { volume: 0.5 });
    task.wait(0.6);
    cover.Destroy();
  }

  // Una línea de chat de "Sol" abajo a la izquierda.
  private ghostChatMessage() {
    const line = Ui.label(
      {
        Text: WorldCopy.glitchChat,
        Size: UDim2.fromOffset(260, 24),
        Position: new UDim2(0, 16, 1, -140),
        FontFace: Fonts.body,
        TextColor3: Color3.fromRGB(255, 240, 170),
        TextStrokeTransparency: 0.5,
        TextXAlignment: Enum.TextXAlignment.Left,
        Active: false,
        Interactable: false,
      },
      this.gui,
    );
    fadeOutAndDestroy(line, 3, 2);
  }

  // Una palabra roja en el centro, apenas un parpadeo.
  private flashWord() {
    const words = WorldCopy.glitchFlashes;
    const flash = Ui.label(
      {
        Text: words[math.random(0, words.size() - 1)],
        Size: UDim2.fromScale(0.6, 0.15),
        Position: UDim2.fromScale(0.2, 0.42),
        TextColor3: Color3.fromRGB(200, 0, 0),
        FontFace: Fonts.pixel,
        Active: false,
        Interactable: false,
      },
      this.gui,
    );
    Sfx.play('glitch', { volume: 0.5 });
    task.wait(0.15);
    flash.Destroy();
  }

  // "¿TuNombre?" sobre tu cabeza, dos segundos.
  private doubtYourName() {
    const player = Players.LocalPlayer;
    const head = player.Character?.FindFirstChild('Head');
    if (!head?.IsA('BasePart')) {
      return;
    }
    const tag = Ui.make(
      'BillboardGui',
      {
        Size: UDim2.fromOffset(200, 40),
        StudsOffset: new Vector3(0, 2.5, 0),
        AlwaysOnTop: true,
        Adornee: head,
      },
      head,
    );
    Ui.label(
      {
        TextColor3: WHITE,
        Text: WorldCopy.glitchName(player.DisplayName),
        Size: UDim2.fromScale(1, 1),
        FontFace: Fonts.title,
      },
      tag,
    );
    task.wait(2);
    tag.Destroy();
  }
}

export function startGlitches() {
  new Glitches().start();
}
