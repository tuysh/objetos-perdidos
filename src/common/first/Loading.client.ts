// Pantalla de carga propia (docs/direccion-arte.md, sección 9), para los dos places. Corre en
// ReplicatedFirst, antes que todo: quita la de Roblox y muestra una nube con ojos sobre un cielo
// pastel hasta que el juego cargó y ya hay personaje (o pasaron unos segundos: de noche se espera
// mirando). La nube entra con un rebote, flota, mira y parpadea; al irse cierra los ojos.
// No importa nada (ni siquiera @rbxts/services): todavía no llegó ReplicatedStorage. Por eso sus
// frases y colores están aquí y no en Story ni en el tema.
const Players = game.GetService('Players');
const ReplicatedFirst = game.GetService('ReplicatedFirst');
const RunService = game.GetService('RunService');
const TweenService = game.GetService('TweenService');

// ReplicatedFirst aún no tiene los módulos comunes. El dato local solo elige las frases de espera.
function loadingLines() {
  const [ok, data] = pcall(() => game.GetService('TeleportService').GetLocalPlayerTeleportData());
  const trip = ok && typeIs(data, 'table') ? (data as { mode?: unknown; mods?: unknown }) : undefined;
  const lines = ['Cierra los ojos.'];
  if (trip?.mode === 'normal' || trip?.mode === 'hard') {
    lines.push(
      'Sol perdió ocho cosas.',
      'No mires la Luna.',
      'Tres golpes de pala.',
      'La casa sigue igual de lejos.',
    );
    if (!typeIs(trip.mods, 'table') || !(trip.mods as defined[]).includes('SinEco')) {
      lines.push('Eco ya viene.');
    }
  } else {
    lines.push('Cinco minutos más.', 'Son las siete.', '¿Dejaste la luz encendida?');
  }
  return lines;
}
const LINES = loadingLines();
const INK = Color3.fromRGB(60, 44, 56);
const MIN_SECONDS = 2.5;
const MAX_WAIT_FOR_CHARACTER = 8;

const startedAt = os.clock();
const player = Players.LocalPlayer;

function tween(
  target: Instance,
  seconds: number,
  goal: Record<string, unknown>,
  style: Enum.EasingStyle = Enum.EasingStyle.Sine,
  direction: Enum.EasingDirection = Enum.EasingDirection.Out,
): Tween {
  const animation = TweenService.Create(target, new TweenInfo(seconds, style, direction), goal as never);
  animation.Play();
  return animation;
}

const gui = new Instance('ScreenGui');
gui.Name = 'Loading';
gui.IgnoreGuiInset = true;
gui.ScreenInsets = Enum.ScreenInsets.None;
gui.DisplayOrder = 1000;
gui.ResetOnSpawn = false;
gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling;

const sky = new Instance('CanvasGroup');
sky.Size = UDim2.fromScale(1, 1);
sky.BackgroundColor3 = new Color3(1, 1, 1);
sky.BorderSizePixel = 0;
sky.Parent = gui;
const gradient = new Instance('UIGradient');
gradient.Rotation = 90;
gradient.Color = new ColorSequence([
  new ColorSequenceKeypoint(0, Color3.fromRGB(206, 196, 240)),
  new ColorSequenceKeypoint(0.55, Color3.fromRGB(255, 192, 216)),
  new ColorSequenceKeypoint(1, Color3.fromRGB(255, 218, 194)),
]);
gradient.Parent = sky;

// Composición de la portada en píxeles de diseño. Se escala como una sola lámina.
// (no está en el anexo)
const WIDTH = 420;
const HEIGHT = 338;
const CLOUD_Y = 116;
const TITLE_Y = 225;
const LINE_Y = 276;
const DOT_Y = 316;
const CENTER = new Vector2(0.5, 0.5);
const PAPER = Color3.fromRGB(252, 246, 236);
const MOON = Color3.fromRGB(232, 228, 255);
const BUTTER = Color3.fromRGB(255, 222, 130);
const WHITE = new Color3(1, 1, 1);
const reduced = game.GetService('GuiService').ReducedMotionEnabled || game.GetService('VRService').VREnabled;

function layer(parent: Instance, name: string, size: UDim2, position: UDim2): Frame {
  const frame = new Instance('Frame');
  frame.Name = name;
  frame.AnchorPoint = CENTER;
  frame.Position = position;
  frame.Size = size;
  frame.BackgroundTransparency = 1;
  frame.Parent = parent;
  return frame;
}

function oval(parent: Instance, x: number, y: number, w: number, h: number, color: Color3): Frame {
  const shape = layer(parent, 'Forma', UDim2.fromOffset(w, h), UDim2.fromOffset(x, y));
  shape.BorderSizePixel = 0;
  shape.BackgroundColor3 = color;
  shape.BackgroundTransparency = 0;
  const corner = new Instance('UICorner');
  corner.CornerRadius = new UDim(0.5, 0);
  corner.Parent = shape;
  return shape;
}

// Dos orillas de papel. El cielo conserva espacio libre bajo las letras en vertical y horizontal.
function bank(right: boolean) {
  const sign = right ? -1 : 1;
  const bank = layer(sky, 'Bruma', UDim2.fromOffset(0, 0), UDim2.fromScale(right ? 1 : 0, 1));
  const scale = new Instance('UIScale');
  scale.Parent = bank;
  const shift = right ? 35 : 0;
  for (const [x, y, d] of [
    [-10, 12, 440],
    [160, 53, 332],
    [290, 69, 244],
    [395, 74, 174],
  ]) {
    oval(bank, x * sign, y + shift, d, d, MOON);
  }
  for (const [x, y, d] of [
    [-32, 54, 380],
    [130, 70, 245],
    [230, 82, 196],
  ]) {
    oval(bank, x * sign, y + shift * 0.5, d, d, PAPER);
  }
  return scale;
}

const leftBank = bank(false);
const rightBank = bank(true);
const cover = layer(sky, 'Portada', UDim2.fromOffset(WIDTH, HEIGHT), UDim2.fromScale(0.5, 0.5));
const fit = new Instance('UIScale');
fit.Parent = cover;
function layout() {
  const { X: width, Y: height } = sky.AbsoluteSize;
  if (width < 1 || height < 1) return;
  fit.Scale = math.min(1.25, (width * 0.94) / WIDTH, (height * 0.92) / HEIGHT);
  const edge = math.min(width / 820, height / 620);
  leftBank.Scale = edge;
  rightBank.Scale = edge;
}

// El amanecer y los destellos están detrás de la nube. No necesitan imágenes ni precarga.
function sunrise() {
  oval(cover, 282, 86, 158, 158, PAPER).BackgroundTransparency = 0.85;
  oval(cover, 282, 86, 132, 132, PAPER).BackgroundTransparency = 0.7;
  const sun = oval(cover, 282, 86, 104, 104, WHITE);
  sun.Name = 'Amanecer';
  const light = new Instance('UIGradient');
  light.Rotation = 90;
  light.Color = new ColorSequence(PAPER, BUTTER);
  light.Parent = sun;
  for (const [x, y, length] of [
    [56, 136, 17],
    [115, 56, 20],
    [199, 24, 9],
    [368, 104, 23],
    [331, 168, 10],
  ]) {
    oval(cover, x, y, length * 0.7, 3, PAPER);
    oval(cover, x, y, 3, length, PAPER);
    const size = length * 0.34;
    const spark = layer(cover, 'Destello', UDim2.fromOffset(size, size), UDim2.fromOffset(x, y));
    spark.Rotation = 45;
    spark.BorderSizePixel = 0;
    spark.BackgroundColor3 = PAPER;
    spark.BackgroundTransparency = 0;
  }
  for (const [x, y, d] of [
    [82, 95, 6],
    [143, 36, 4],
    [75, 162, 4],
    [346, 67, 5],
    [353, 142, 5],
  ]) {
    oval(cover, x, y, d, d, PAPER);
  }
}
sunrise();

const cloud = layer(cover, 'Nube', UDim2.fromOffset(246, 128), new UDim2(0.5, 0, 0, CLOUD_Y));
// El borde malva queda al pie, en la sombra. Los lóbulos tienen un perfil continuo al flotar.
for (const offset of [6, 0]) {
  const color = offset > 0 ? MOON : WHITE;
  for (const [x, y, diameter] of [
    [50, 80, 92],
    [104, 63, 124],
    [166, 73, 104],
    [204, 88, 76],
  ]) {
    oval(cloud, x, y + offset, diameter, diameter, color);
  }
  oval(cloud, 127, 100 + offset, 199, 52, color);
}
const eyes: { frame: Frame; x: number }[] = [];
for (const x of [94, 152]) {
  const eye = oval(cloud, x, 74, 18, 26, INK);
  eye.Name = 'Ojo';
  const shine = oval(eye, 0, 0, 6, 6, WHITE);
  shine.Position = UDim2.fromScale(0.38, 0.31);
  shine.Size = UDim2.fromScale(0.34, 0.24);
  eyes.push({ frame: eye, x });
}
for (const x of [69, 177]) {
  oval(cloud, x, 92, 23, 11, Color3.fromRGB(255, 180, 205)).BackgroundTransparency = 0.2;
}
const cloudScale = new Instance('UIScale');
cloudScale.Scale = reduced ? 1 : 0.6;
cloudScale.Parent = cloud;

function caption(
  name: string,
  text: string,
  height: number,
  y: number,
  font: Font,
  maxSize: number,
): TextLabel {
  const label = new Instance('TextLabel');
  label.Name = name;
  label.Text = text;
  label.Size = new UDim2(1, -8, 0, height);
  label.Position = new UDim2(0.5, 0, 0, y + (reduced ? 0 : 8));
  label.AnchorPoint = CENTER;
  label.BackgroundTransparency = 1;
  label.TextColor3 = INK;
  label.TextTransparency = 1;
  label.TextScaled = true;
  label.FontFace = font;
  label.Parent = cover;
  const limit = new Instance('UITextSizeConstraint');
  limit.MaxTextSize = maxSize;
  limit.Parent = label;
  return label;
}
const title = caption(
  'Titulo',
  'Objetos Perdidos',
  52,
  TITLE_Y,
  new Font(Font.fromEnum(Enum.Font.JosefinSans).Family, Enum.FontWeight.Bold),
  46,
);
let lineIndex = math.random(0, LINES.size() - 1);
const line = caption('Frase', LINES[lineIndex], 32, LINE_Y, Font.fromEnum(Enum.Font.SpecialElite), 22);
line.TextColor3 = INK.Lerp(Color3.fromRGB(122, 100, 116), 0.36);
const dots: Frame[] = [];
for (const offset of [-18, 0, 18]) {
  const dot = oval(cover, WIDTH / 2 + offset, DOT_Y, 7, 7, INK);
  dot.Name = 'Punto';
  dots.push(dot);
}

gui.Parent = player.WaitForChild('PlayerGui');
ReplicatedFirst.RemoveDefaultLoadingScreen();
const resized = sky.GetPropertyChangedSignal('AbsoluteSize').Connect(layout);
layout();

if (!reduced) tween(cloudScale, 0.8, { Scale: 1 }, Enum.EasingStyle.Back);
task.delay(0.25, () => {
  tween(title, 0.7, { TextTransparency: 0, Position: new UDim2(0.5, 0, 0, TITLE_Y) });
  task.wait(0.2);
  tween(line, 0.7, { TextTransparency: 0, Position: new UDim2(0.5, 0, 0, LINE_Y) });
});

// Cada cuadro: la nube flota y se mece, los ojos miran de a poco y parpadean, los puntos laten.
// `closing` = la nube cierra los ojos para irse.
let closing = false;
let look = Vector2.zero;
let lookTarget = Vector2.zero;
let nextLook = 0;
let blinkStartedAt = -1;
let nextBlink = os.clock() + 1.5;
function animateCloud(dt: number) {
  const now = os.clock();
  const t = now - startedAt;
  cloud.Position = new UDim2(0.5, 0, 0, CLOUD_Y + math.sin(t * 1.6) * 6);
  cloud.Rotation = math.sin(t * 0.9) * 2;
  if (now > nextLook) {
    nextLook = now + 1.1 + math.random() * 1.4;
    lookTarget = new Vector2(math.random() * 2 - 1, math.random() * 1.2 - 0.6);
  }
  look = look.Lerp(lookTarget, math.min(1, dt * 7));
  if (now > nextBlink) {
    blinkStartedAt = now;
    nextBlink = now + 2.2 + math.random() * 2.8;
  }
  // parpadeo: se aplasta y vuelve en 0.18 s; cerrando, se queda en una rayita
  const blink = (now - blinkStartedAt) / 0.18;
  let openness = 1;
  if (closing) {
    openness = 0.12;
  } else if (blink < 1) {
    openness = 0.12 + 0.88 * math.abs(math.cos(blink * math.pi));
  }
  for (const eye of eyes) {
    eye.frame.Size = UDim2.fromOffset(18, 26 * openness);
    eye.frame.Position = UDim2.fromOffset(eye.x + look.X * 7, 74 + look.Y * 4);
  }
  dots.forEach((dot, i) => {
    const pulse = 0.5 + 0.5 * math.sin(t * 5 - (i + 1) * 0.9);
    dot.Size = UDim2.fromOffset(6 + 4 * pulse, 6 + 4 * pulse);
    dot.BackgroundTransparency = 0.55 - 0.45 * pulse;
  });
}
const animation = reduced ? undefined : RunService.RenderStepped.Connect(animateCloud);

// Elige entre las otras frases en un solo paso, incluso con el generador aleatorio fijado.
function advanceLine() {
  if (closing) return;
  tween(line, 0.35, { TextTransparency: 1 }, Enum.EasingStyle.Sine, Enum.EasingDirection.In).Completed.Wait();
  if (closing) return;
  lineIndex = (lineIndex + math.random(1, LINES.size() - 1)) % LINES.size();
  line.Text = LINES[lineIndex];
  tween(line, 0.45, { TextTransparency: 0 });
  task.delay(3.2, advanceLine);
}
task.delay(3.5, advanceLine);

if (!game.IsLoaded()) {
  game.Loaded.Wait();
}
const loadedAt = os.clock();
while (!player.Character && os.clock() - loadedAt < MAX_WAIT_FOR_CHARACTER) {
  task.wait(0.2);
}
task.wait(math.max(0.3, MIN_SECONDS - (os.clock() - startedAt)));
// Salida: cierra los ojos, sube un poco y todo se desvanece
closing = true;
task.wait(0.35);
if (!reduced) tween(cloudScale, 1.1, { Scale: 1.08 });
tween(sky, 1.1, { GroupTransparency: 1 }, Enum.EasingStyle.Sine, Enum.EasingDirection.InOut).Completed.Wait();
animation?.Disconnect();
resized.Disconnect();
gui.Destroy();
