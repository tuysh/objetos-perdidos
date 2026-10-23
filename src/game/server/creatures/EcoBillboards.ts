// Los letreros sobre la cabeza de Eco: el globo de papel con letra a mano (Speech) y su nombre
// (NameTag), con los colores del tema. Los usa creatures/Eco. El cliente busca los BillboardGui
// llamados "Speech" y escribe su "Text" letra por letra con la voz de Eco (client Speech).
import { Colors, Fonts } from 'common/shared/Theme';

const SHOW_SECONDS = 5;
const DEFAULT_BUSY_SECONDS = 5.5;

function billboard(
  head: BasePart,
  name: string,
  offsetY: number,
  size: UDim2,
): [
  BillboardGui,
  TextLabel,
] {
  const gui = new Instance('BillboardGui');
  gui.Name = name;
  gui.Size = size;
  gui.StudsOffset = new Vector3(0, offsetY, 0);
  gui.MaxDistance = 80;
  gui.LightInfluence = 0;
  const label = new Instance('TextLabel');
  label.Name = 'Text';
  label.Size = UDim2.fromScale(1, 1);
  label.TextScaled = true;
  label.Parent = gui;
  gui.Parent = head;
  return [
    gui,
    label,
  ];
}

export function addNameTag(head: BasePart, text: string) {
  const [, label] = billboard(head, 'NameTag', 1.2, UDim2.fromOffset(80, 20));
  label.Text = text;
  label.BackgroundTransparency = 1;
  label.FontFace = Fonts.title;
  label.TextColor3 = Colors.paper;
  label.TextStrokeColor3 = Colors.ink;
  label.TextStrokeTransparency = 0.2;
}

// El globo. Es el único que cambia su texto: cada frase reemplaza a la anterior y cancela lo que
// esa tenía pendiente (apagarse, su segunda parte).
export class SpeechBubble {
  private readonly gui: BillboardGui;
  private readonly label: TextLabel;
  private phrase = 0; // cuenta las frases: lo pendiente solo sigue si nadie habló después
  private busyUntil = 0;

  constructor(head: BasePart, maxDistance: number) {
    [this.gui, this.label] = billboard(
      head,
      'Speech',
      3,
      UDim2.fromOffset(220, 50),
    );
    this.gui.MaxDistance = maxDistance;
    this.gui.Enabled = false;
    const label = this.label;
    label.TextColor3 = Colors.ink;
    label.BackgroundColor3 = Colors.paper;
    label.BackgroundTransparency = 0.04;
    label.FontFace = Fonts.hand;
    const corner = new Instance('UICorner');
    corner.CornerRadius = new UDim(0, 12);
    corner.Parent = label;
    const stroke = new Instance('UIStroke');
    stroke.Color = Colors.ink;
    stroke.Thickness = 2;
    stroke.ApplyStrokeMode = Enum.ApplyStrokeMode.Border;
    stroke.Parent = label;
    const padding = new Instance('UIPadding');
    padding.PaddingLeft = new UDim(0, 10);
    padding.PaddingRight = new UDim(0, 10);
    padding.PaddingTop = new UDim(0, 4);
    padding.PaddingBottom = new UDim(0, 4);
    padding.Parent = label;
  }

  // Muestra `text` SHOW_SECONDS s; Eco no dice otra cosa por su cuenta durante `busySeconds`.
  say(text: string, busySeconds = DEFAULT_BUSY_SECONDS) {
    this.phrase += 1;
    const phrase = this.phrase;
    this.busyUntil = os.clock() + busySeconds;
    this.label.Text = text;
    this.gui.Enabled = true;
    task.delay(SHOW_SECONDS, () => {
      if (this.phrase === phrase) {
        this.gui.Enabled = false;
      }
    });
  }

  // "a|b" de story/EcoLines: dice a y, 3 s después, b (si no dijo otra cosa entretanto).
  sayInTwoParts(first: string, second: string) {
    this.say(first, 9);
    const phrase = this.phrase;
    task.delay(3, () => {
      if (this.phrase === phrase) {
        this.say(second);
      }
    });
  }

  isBusy(): boolean {
    return os.clock() < this.busyUntil;
  }
}
