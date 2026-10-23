// Fallos sin sentido de la interfaz, raros (uno cada 60-120 s). Nunca bloquean la entrada.
import { Players, TweenService } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import * as Sfx from 'common/shared/Sfx';
import { Fonts } from 'common/shared/Theme';
import { WorldCopy } from 'game/shared/story/WorldCopy';

function fadeOutTextLabel(
  label: TextLabel,
  delaySeconds: number,
  fadeSeconds: number,
) {
  task.wait(delaySeconds);
  TweenService.Create(label, new TweenInfo(fadeSeconds), {
    TextTransparency: 1,
    BackgroundTransparency: 1,
  }).Play();
  task.wait(fadeSeconds);
  label.Destroy();
}

export function startGlitches() {
  const player = Players.LocalPlayer;
  const gui = Ui.screenGui('Glitches', true);
  gui.DisplayOrder = 50;

  const glitches: Array<() => void> = [
    // (a) Alguien entró, sin nombre.
    () => {
      const toast = Ui.label(
        {
          TextColor3: new Color3(1, 1, 1),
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
        gui,
      );
      Ui.make(
        'UIPadding',
        {
          PaddingLeft: new UDim(0, 10),
        },
        toast,
      );
      fadeOutTextLabel(toast, 4, 1);
    },

    // (b) La imagen se congela.
    () => {
      const frame = Ui.make(
        'Frame',
        {
          Size: UDim2.fromScale(1, 1),
          BackgroundColor3: Color3.fromRGB(128, 128, 128),
          BackgroundTransparency: 0.25,
          BorderSizePixel: 0,
          Active: false,
          Interactable: false,
        },
        gui,
      );
      Ui.label(
        {
          TextColor3: new Color3(1, 1, 1),
          Text: WorldCopy.glitchSignal,
          Size: UDim2.fromScale(0.5, 0.08),
          Position: UDim2.fromScale(0.25, 0.46),
          FontFace: Fonts.pixel,
          Active: false,
          Interactable: false,
        },
        frame,
      );
      Sfx.play('static', {
        volume: 0.5,
      });
      task.wait(0.6);
      frame.Destroy();
    },

    // (c) Un mensaje de chat que no es de nadie.
    () => {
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
        gui,
      );
      fadeOutTextLabel(line, 3, 2);
    },

    // (d) Un destello de texto en el centro.
    () => {
      const words = WorldCopy.glitchFlashes;
      const word = words[math.random(0, words.size() - 1)];
      const flash = Ui.label(
        {
          Text: word,
          Size: UDim2.fromScale(0.6, 0.15),
          Position: UDim2.fromScale(0.2, 0.42),
          TextColor3: Color3.fromRGB(200, 0, 0),
          FontFace: Fonts.pixel,
          Active: false,
          Interactable: false,
        },
        gui,
      );
      Sfx.play('glitch', {
        volume: 0.5,
      });
      task.wait(0.15);
      flash.Destroy();
    },

    // (e) Tu nombre, dudando de ti.
    () => {
      const head = player.Character?.FindFirstChild('Head') as
        | BasePart
        | undefined;
      if (!head) {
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
          TextColor3: new Color3(1, 1, 1),
          Text: `¿${player.DisplayName}?`,
          Size: UDim2.fromScale(1, 1),
          FontFace: Fonts.title,
        },
        tag,
      );
      task.wait(2);
      tag.Destroy();
    },
  ];

  task.spawn(() => {
    for (;;) {
      task.wait(math.random(60, 120));
      const pick = glitches[math.random(0, glitches.size() - 1)];
      task.spawn(pick);
    }
  });
}
