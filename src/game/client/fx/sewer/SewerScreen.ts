// Lo que la alcantarilla pone en la pantalla: fundidos a negro o a blanco, el mensaje de abajo,
// el CORRE rojo que tiembla durante la persecución y el texto a máquina cuando te atrapan.
import { TweenService } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import { Fonts } from 'common/shared/Theme';
import { SystemLines } from 'game/shared/story/SystemLines';

const BLACK = new Color3(0, 0, 0);
const WHITE = new Color3(1, 1, 1);
const MESSAGE_COLOR = Color3.fromRGB(220, 200, 200);
const RUN_COLOR = Color3.fromRGB(255, 20, 20);
const CAUGHT_LETTER_DELAY = 0.045;
const CAUGHT_LINE_PAUSE = 0.6;

export class SewerScreen {
  private readonly gui: ScreenGui;
  private readonly blackCover: Frame;
  private readonly whiteCover: Frame;
  private readonly message: TextLabel;
  private readonly runLabel: TextLabel;
  private readonly caughtText: TextLabel;
  // Cada mensaje o secuencia nueva sube este número: así se cancelan los anteriores.
  private sequenceToken = 0;

  constructor() {
    this.gui = Ui.screenGui('SewerFx', true);
    this.gui.DisplayOrder = 90; // debajo del VHS: las líneas y el ruido quedan encima

    this.blackCover = this.makeCover(BLACK);
    this.whiteCover = this.makeCover(WHITE);
    this.message = this.makeText({
      Size: UDim2.fromScale(0.8, 0.07),
      Position: UDim2.fromScale(0.1, 0.72),
      TextColor3: MESSAGE_COLOR,
    });
    this.runLabel = this.makeText({
      Text: SystemLines.sewer.run,
      Size: UDim2.fromScale(0.7, 0.3),
      Position: UDim2.fromScale(0.5, 0.5),
      AnchorPoint: new Vector2(0.5, 0.5),
      TextColor3: RUN_COLOR,
      Visible: false,
    });
    this.caughtText = this.makeText({
      Size: UDim2.fromScale(0.8, 0.5),
      Position: UDim2.fromScale(0.1, 0.25),
      TextScaled: false,
      TextSize: 28,
      TextWrapped: true,
      TextYAlignment: Enum.TextYAlignment.Center,
      FontFace: Fonts.pixel,
    });
  }

  // Un cuadro que tapa toda la pantalla, invisible hasta que se usa.
  private makeCover(color: Color3): Frame {
    return Ui.make(
      'Frame',
      {
        Size: UDim2.fromScale(1, 1),
        BackgroundColor3: color,
        BackgroundTransparency: 1,
        BorderSizePixel: 0,
        Active: false,
        Interactable: false,
      },
      this.gui,
    );
  }

  // Texto a máquina blanco, invisible hasta que se usa.
  private makeText(props: Ui.Props<'TextLabel'>): TextLabel {
    return Ui.label(
      {
        TextColor3: WHITE,
        FontFace: Fonts.typewriter,
        TextTransparency: 1,
        TextStrokeTransparency: 1,
        ZIndex: 2,
        Active: false,
        Interactable: false,
        ...props,
      },
      this.gui,
    );
  }

  // La pantalla se pone de golpe en negro (o blanco) y se aclara en `seconds`.
  fadeFromBlack(seconds: number) {
    this.fadeOut(this.blackCover, seconds);
  }

  fadeFromWhite(seconds: number) {
    this.fadeOut(this.whiteCover, seconds);
  }

  private fadeOut(cover: Frame, seconds: number) {
    cover.BackgroundTransparency = 0;
    TweenService.Create(cover, new TweenInfo(seconds), { BackgroundTransparency: 1 }).Play();
  }

  // Mensaje abajo; se desvanece tras `holdSeconds` (salvo que llegue otro antes).
  showMessage(text: string, holdSeconds: number) {
    this.sequenceToken += 1;
    const myToken = this.sequenceToken;
    this.message.Text = text;
    this.message.TextTransparency = 0;
    this.message.TextStrokeTransparency = 0.5;
    task.delay(holdSeconds, () => {
      if (this.sequenceToken !== myToken) {
        return;
      }
      TweenService.Create(this.message, new TweenInfo(1.5), {
        TextTransparency: 1,
        TextStrokeTransparency: 1,
      }).Play();
    });
  }

  showRun(visible: boolean) {
    this.runLabel.Visible = visible;
    this.runLabel.TextTransparency = visible ? 0 : 1;
  }

  // El CORRE late más grande y tiembla más cuanto más cerca está el ahogado (0 a 1).
  animateRun(closeness: number) {
    const now = os.clock();
    const pulse = 1 + 0.12 * math.sin(now * 10) + 0.1 * closeness;
    const jitter = 6 + 20 * closeness;
    this.runLabel.Size = UDim2.fromScale(0.7 * pulse, 0.3 * pulse);
    this.runLabel.Position = new UDim2(
      0.5,
      (math.random() - 0.5) * jitter,
      0.5,
      (math.random() - 0.5) * jitter,
    );
    this.runLabel.TextTransparency = (0.15 * (1 + math.sin(now * 14))) / 2;
  }

  // Te atraparon: pantalla negra y las líneas escritas letra por letra. Llama a `onFinished` al
  // terminar de escribir (si nadie la canceló) y luego vuelve a aclarar la pantalla.
  playCaught(lines: string[], onFinished: () => void) {
    this.sequenceToken += 1;
    const myToken = this.sequenceToken;
    const isCancelled = () => this.sequenceToken !== myToken;

    this.blackCover.BackgroundTransparency = 0;
    this.caughtText.Text = '';
    this.caughtText.TextTransparency = 0;

    task.spawn(() => {
      let finishedLines = '';
      for (const line of lines) {
        let typed = '';
        for (const [, code] of utf8.codes(line)) {
          if (isCancelled()) {
            return;
          }
          typed += utf8.char(code);
          this.caughtText.Text = finishedLines + typed;
          task.wait(CAUGHT_LETTER_DELAY);
        }
        finishedLines += `${line}\n`;
        task.wait(CAUGHT_LINE_PAUSE);
      }
      if (isCancelled()) {
        return;
      }

      onFinished();
      task.wait(2.5);
      if (!isCancelled()) {
        this.caughtText.TextTransparency = 1;
        this.fadeFromBlack(1.5);
      }
    });
  }
}
