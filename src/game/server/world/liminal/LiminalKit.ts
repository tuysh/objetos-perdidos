// Ayudas para armar lo liminal (world/Liminal y las piezas de esta carpeta): partes ancladas
// relativas a un CFrame, el marco de una puerta, letreros con texto, prompts y teleportes.
import * as LowPoly from 'common/shared/LowPoly';
import { Fonts } from 'common/shared/Theme';
import { WorldCopy } from 'game/shared/story/WorldCopy';

export const WALL_COLOR = Color3.fromRGB(226, 214, 140);
export const WALL_BASE_COLOR = Color3.fromRGB(120, 105, 60);
export const DOOR_COLOR = Color3.fromRGB(150, 120, 80);
export const KNOB_COLOR = Color3.fromRGB(230, 200, 90);
export const EXIT_SIGN_COLOR = Color3.fromRGB(10, 40, 10);
export const EXIT_TEXT_COLOR = Color3.fromRGB(60, 255, 90);
export const PANEL_COLOR = Color3.fromRGB(255, 252, 225); // paneles fluorescentes del techo
export const PANEL_LIGHT_COLOR = Color3.fromRGB(255, 245, 190);
export const NOTE_COLOR = Color3.fromRGB(240, 235, 200); // las notas pegadas a la pared
export const NOTE_TEXT_COLOR = Color3.fromRGB(110, 20, 20);

// Delante del refugio: adonde te devuelven las salidas de la Habitación y del Pasillo, y la noche.
export const REFUGE_RETURN = new CFrame(0, 3, 8);

export const PROMPT_TEXT = WorldCopy.prompts;

export interface PartOptions {
  collide?: boolean; // true por defecto
  material?: Enum.Material; // SmoothPlastic por defecto
}

// Parte anclada en `origin` desplazada `offset` (en el espacio de `origin`).
export function part(
  parent: Instance,
  origin: CFrame,
  offset: Vector3,
  size: Vector3,
  color: Color3,
  options: PartOptions = {},
): Part {
  const result = new Instance('Part');
  result.Anchored = true;
  result.CanCollide = options.collide ?? true;
  result.Size = size;
  result.Color = color;
  result.Material = options.material ?? Enum.Material.SmoothPlastic;
  result.CFrame = origin.mul(new CFrame(offset));
  result.Parent = parent;
  return result;
}

// Caja biselada (low-poly) y sólida. Devuelve su caja ancha, por si lleva un letrero.
export function bevel(
  parent: Instance,
  origin: CFrame,
  offset: Vector3,
  size: Vector3,
  bevelSize: number,
  color: Color3,
  material: Enum.Material = Enum.Material.SmoothPlastic,
): Part {
  const props: LowPoly.PartProps = {
    Color: color,
    Material: material,
    CanCollide: true,
    Parent: parent,
  };
  return LowPoly.bevelBox(
    origin.mul(new CFrame(offset)),
    size,
    bevelSize,
    props,
  );
}

// Marco de puerta de 4 × 7 (dos postes y el dintel), sin pared alrededor.
export function doorFrame(parent: Instance, origin: CFrame) {
  part(
    parent,
    origin,
    new Vector3(-2, 3.5, 0),
    new Vector3(0.5, 7, 0.6),
    WALL_COLOR,
  );
  part(
    parent,
    origin,
    new Vector3(2, 3.5, 0),
    new Vector3(0.5, 7, 0.6),
    WALL_COLOR,
  );
  part(
    parent,
    origin,
    new Vector3(0, 7.25, 0),
    new Vector3(5, 0.5, 0.6),
    WALL_COLOR,
  );
}

// La perilla dorada de una puerta.
export function knob(parent: Instance, at: CFrame) {
  const props: LowPoly.PartProps = {
    Color: KNOB_COLOR,
    Material: Enum.Material.Metal,
    Parent: parent,
  };
  LowPoly.blob(at, Vector3.one.mul(0.35), props, {
    detail: 'octa',
  });
}

// Texto que llena una cara de `target`. Los letreros liminales van en máquina de escribir.
export function surfaceText(
  target: BasePart,
  face: Enum.NormalId,
  text: string,
  color: Color3,
  font: Font = Fonts.typewriter,
): TextLabel {
  const gui = new Instance('SurfaceGui');
  gui.Face = face;
  gui.PixelsPerStud = 40;
  gui.Parent = target;
  const label = new Instance('TextLabel');
  label.Size = UDim2.fromScale(1, 1);
  label.BackgroundTransparency = 1;
  label.Text = text;
  label.TextColor3 = color;
  label.TextScaled = true;
  label.FontFace = font;
  label.Parent = gui;
  return label;
}

// Panel fluorescente del techo con su luz hacia abajo (los hace parpadear ./Flicker).
export function ceilingLight(
  panel: BasePart,
  range: number,
  brightness: number,
): SurfaceLight {
  const light = new Instance('SurfaceLight');
  light.Face = Enum.NormalId.Bottom;
  light.Range = range;
  light.Brightness = brightness;
  light.Color = PANEL_LIGHT_COLOR;
  light.Parent = panel;
  return light;
}

export function addPrompt(
  target: BasePart,
  actionText: string,
  holdSeconds: number,
  onTriggered: (player: Player) => void,
) {
  const prompt = new Instance('ProximityPrompt');
  prompt.ActionText = actionText;
  prompt.ObjectText = '';
  prompt.KeyboardKeyCode = Enum.KeyCode.E;
  prompt.HoldDuration = holdSeconds;
  prompt.MaxActivationDistance = 8;
  prompt.Parent = target;
  prompt.Triggered.Connect(onTriggered);
}

export function teleport(player: Player, to: CFrame) {
  player.Character?.PivotTo(to);
}

export function rootPosition(player: Player): Vector3 | undefined {
  const root = player.Character?.FindFirstChild('HumanoidRootPart') as
    | BasePart
    | undefined;
  return root?.Position;
}

export function pickRandom<T>(list: readonly T[]): T {
  return list[math.random(0, list.size() - 1)];
}
