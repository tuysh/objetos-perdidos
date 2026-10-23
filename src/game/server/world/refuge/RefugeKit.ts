// Ayudas para armar el campamento del refugio: dónde poner las cosas sobre la tarima, los prompts
// de las estaciones y sus etiquetas flotantes. Las usan World, Camp, SolTable y Shop (el prompt
// de vender en el cajón).
import { Colors, Fonts } from 'common/shared/Theme';
import * as Config from 'game/shared/Config';

// Altura de la tarima: las cosas del campamento se apoyan aquí.
export const FLOOR_TOP = 0.4;

// Separación vertical entre prompts de una misma parte (si no, se dibujan uno encima de otro).
const STACKED_PROMPT_OFFSET = 72;

// Sobre la tarima en (dx, dz) desde el centro del refugio, mirando hacia el centro.
export function onFloor(dx: number, dz: number): CFrame {
  const center = Config.REFUGE_CENTER;
  const position = new Vector3(center.X + dx, FLOOR_TOP, center.Z + dz);
  return CFrame.lookAt(position, new Vector3(center.X, FLOOR_TOP, center.Z));
}

// Prompt instantáneo de una estación. Con mando, PromptUi cambia la tecla por un botón.
export function addPrompt(
  target: BasePart,
  actionText: string,
  onTriggered: (player: Player) => void,
  key: Enum.KeyCode = Enum.KeyCode.E,
): ProximityPrompt {
  const stacked = target
    .GetChildren()
    .filter((child) => {
      return child.IsA('ProximityPrompt');
    })
    .size();
  const prompt = new Instance('ProximityPrompt');
  prompt.ActionText = actionText;
  prompt.ObjectText = '';
  prompt.HoldDuration = 0;
  prompt.MaxActivationDistance = 10;
  prompt.RequiresLineOfSight = false;
  prompt.KeyboardKeyCode = key;
  prompt.UIOffset = new Vector2(0, STACKED_PROMPT_OFFSET * stacked);
  prompt.Triggered.Connect(onTriggered);
  prompt.Parent = target;
  return prompt;
}

// Nombre flotante sobre una estación (se ve de lejos, a través de las paredes).
export function addLabel(target: BasePart, text: string, color: Color3) {
  const gui = new Instance('BillboardGui');
  gui.Size = UDim2.fromOffset(160, 40);
  gui.StudsOffset = new Vector3(0, target.Size.Y / 2 + 2, 0);
  gui.AlwaysOnTop = true;
  gui.MaxDistance = 80;
  const label = new Instance('TextLabel');
  label.Size = UDim2.fromScale(1, 1);
  label.BackgroundTransparency = 1;
  label.Text = text;
  label.TextColor3 = color;
  label.TextStrokeColor3 = Colors.ink;
  label.TextStrokeTransparency = 0.1;
  label.TextScaled = true;
  label.FontFace = Fonts.title;
  label.Parent = gui;
  gui.Parent = target;
}
