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
  const mode = ok && typeIs(data, 'table') ? (data as { mode?: unknown }).mode : undefined;
  const lines = ['Cierra los ojos.'];
  if (mode === 'normal' || mode === 'hard') {
    lines.push(
      'Sol perdió ocho cosas.',
      'Eco ya viene.',
      'No mires la Luna.',
      'Tres golpes de pala.',
      'La casa sigue igual de lejos.',
    );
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

function roundCorners(target: GuiObject) {
  const corner = new Instance('UICorner');
  corner.CornerRadius = new UDim(0.5, 0);
  corner.Parent = target;
}

function whiteBlob(parent: Instance, position: UDim2, size: UDim2): Frame {
  const blob = new Instance('Frame');
  blob.Position = position;
  blob.Size = size;
  blob.BackgroundColor3 = new Color3(1, 1, 1);
  blob.BorderSizePixel = 0;
  blob.Parent = parent;
  roundCorners(blob);
  return blob;
}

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

// La nube: cuatro bultos blancos y dos ojos que parpadean y miran de lado a lado
const cloud = new Instance('Frame');
cloud.Size = UDim2.fromOffset(260, 130);
cloud.Position = UDim2.fromScale(0.5, 0.4);
cloud.AnchorPoint = new Vector2(0.5, 0.5);
cloud.BackgroundTransparency = 1;
cloud.Parent = sky;
for (const [x, y, size] of [
  [0.05, 0.42, 0.42],
  [0.28, 0.12, 0.5],
  [0.52, 0.22, 0.46],
  [0.68, 0.45, 0.32],
]) {
  const puff = whiteBlob(cloud, UDim2.fromScale(x, y), UDim2.fromScale(size, size * 2));
  new Instance('UIAspectRatioConstraint').Parent = puff;
}
whiteBlob(cloud, UDim2.fromScale(0.08, 0.62), UDim2.fromScale(0.86, 0.32));
const eyes: Array<{
  frame: Frame;
  x: number;
}> = [];
for (const x of [0.38, 0.6]) {
  const eye = new Instance('Frame');
  eye.Position = UDim2.fromScale(x, 0.5);
  eye.Size = UDim2.fromOffset(18, 26);
  eye.AnchorPoint = new Vector2(0.5, 0.5);
  eye.BackgroundColor3 = INK;
  eye.BorderSizePixel = 0;
  eye.ZIndex = 2;
  eye.Parent = cloud;
  roundCorners(eye);
  const shine = whiteBlob(eye, UDim2.fromScale(0.3, 0.2), UDim2.fromScale(0.35, 0.25));
  shine.ZIndex = 3;
  eyes.push({ frame: eye, x });
}
// Cachetes rosas, para que la nube sea tierna (y un poco rara)
for (const x of [0.27, 0.71]) {
  const cheek = whiteBlob(cloud, UDim2.fromScale(x, 0.64), UDim2.fromOffset(20, 10));
  cheek.AnchorPoint = new Vector2(0.5, 0.5);
  cheek.BackgroundColor3 = Color3.fromRGB(255, 180, 205);
  cheek.BackgroundTransparency = 0.25;
  cheek.ZIndex = 2;
}
const cloudScale = new Instance('UIScale');
cloudScale.Scale = 0.6;
cloudScale.Parent = cloud;

function caption(
  text: string,
  height: number,
  y: number,
  color: Color3,
  font: Font,
  maxSize: number,
): TextLabel {
  const textLabel = new Instance('TextLabel');
  textLabel.Text = text;
  textLabel.Size = new UDim2(0.9, 0, 0, height);
  textLabel.Position = UDim2.fromScale(0.5, y);
  textLabel.AnchorPoint = new Vector2(0.5, 0.5);
  textLabel.BackgroundTransparency = 1;
  textLabel.TextColor3 = color;
  textLabel.TextTransparency = 1;
  textLabel.TextScaled = true;
  textLabel.FontFace = font;
  textLabel.Parent = sky;
  const limit = new Instance('UITextSizeConstraint');
  limit.MaxTextSize = maxSize;
  limit.Parent = textLabel;
  return textLabel;
}
const title = caption(
  'Objetos Perdidos',
  44,
  0.64,
  INK,
  new Font(Font.fromEnum(Enum.Font.JosefinSans).Family, Enum.FontWeight.Bold),
  44,
);
const line = caption(
  LINES[math.random(0, LINES.size() - 1)],
  26,
  0.71,
  Color3.fromRGB(122, 100, 116),
  Font.fromEnum(Enum.Font.SpecialElite),
  24,
);

// Tres puntitos que laten en ola (en vez de "• • •": así no dependen de la fuente)
const dots: Frame[] = [];
for (let i = 0; i < 3; i++) {
  const dot = whiteBlob(sky, new UDim2(0.5, (i - 1) * 18, 0.775, 0), UDim2.fromOffset(8, 8));
  dot.AnchorPoint = new Vector2(0.5, 0.5);
  dot.BackgroundColor3 = INK;
  dots.push(dot);
}

gui.Parent = player.WaitForChild('PlayerGui');
ReplicatedFirst.RemoveDefaultLoadingScreen();

// Entrada: la nube aparece con un rebote; el título y la frase suben desde abajo
tween(cloudScale, 0.8, { Scale: 1 }, Enum.EasingStyle.Back);
task.delay(0.25, () => {
  tween(title, 0.7, {
    TextTransparency: 0,
    Position: UDim2.fromScale(0.5, 0.62),
  });
  task.wait(0.2);
  tween(line, 0.7, {
    TextTransparency: 0,
    Position: UDim2.fromScale(0.5, 0.7),
  });
});

// Cada cuadro: la nube flota y se mece, los ojos miran de a poco y parpadean, los puntos laten.
// `closing` = la nube cierra los ojos para irse.
let closing = false;
let look = Vector2.zero;
let lookTarget = Vector2.zero;
let nextLook = 0;
let blinkStartedAt = -1;
let nextBlink = os.clock() + 1.5;
const animation = RunService.RenderStepped.Connect((dt) => {
  const now = os.clock();
  const t = now - startedAt;
  cloud.Position = new UDim2(0.5, 0, 0.4, math.sin(t * 1.6) * 7);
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
    eye.frame.Position = new UDim2(eye.x, look.X * 7, 0.5, look.Y * 4);
  }
  dots.forEach((dot, i) => {
    const pulse = 0.5 + 0.5 * math.sin(t * 5 - (i + 1) * 0.9);
    dot.Size = UDim2.fromOffset(6 + 4 * pulse, 6 + 4 * pulse);
    dot.BackgroundTransparency = 0.55 - 0.45 * pulse;
  });
});

// Las frases cambian con un fundido (nunca la misma dos veces seguidas)
task.spawn(() => {
  task.wait(3.5);
  while (!closing) {
    tween(
      line,
      0.35,
      { TextTransparency: 1 },
      Enum.EasingStyle.Sine,
      Enum.EasingDirection.In,
    ).Completed.Wait();
    let nextLine = line.Text;
    while (nextLine === line.Text) {
      nextLine = LINES[math.random(0, LINES.size() - 1)];
    }
    line.Text = nextLine;
    tween(line, 0.45, { TextTransparency: 0 });
    task.wait(3.2);
  }
});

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
tween(cloudScale, 1.1, { Scale: 1.08 });
tween(sky, 1.1, { GroupTransparency: 1 }, Enum.EasingStyle.Sine, Enum.EasingDirection.InOut).Completed.Wait();
animation.Disconnect();
gui.Destroy();
