// Modelos de los eventos del mazo (server/events/*). Low-poly y dreamcore, como todo.
// Cada función recibe un CFrame en el SUELO (LookVector = frente) y el padre, y devuelve las
// Parts que el evento necesita (para prompts, luces o animarlas).
import * as LowPoly from 'common/shared/LowPoly';
import { Fonts } from 'common/shared/Theme';
import { EventCopy } from 'game/shared/story/EventCopy';

const CREAM = Color3.fromRGB(252, 246, 236);
const INK = Color3.fromRGB(50, 40, 46);

function props(
  color: Color3,
  parent: Instance,
  material: Enum.Material = Enum.Material.SmoothPlastic,
  solid = false,
): LowPoly.PartProps {
  return {
    Color: color,
    Material: material,
    CanCollide: solid,
    Parent: parent,
  };
}

function box(size: Vector3, cf: CFrame, boxProps: LowPoly.PartProps): Part {
  return LowPoly.part(boxProps, {
    Size: size,
    CFrame: cf,
  });
}

function surfaceGui(target: BasePart, canvas: Vector2): SurfaceGui {
  const gui = new Instance('SurfaceGui');
  gui.Face = Enum.NormalId.Front;
  gui.CanvasSize = canvas;
  gui.LightInfluence = 0.5;
  gui.Parent = target;
  return gui;
}

function label(
  parent: Instance,
  text: string,
  position: UDim2,
  size: UDim2,
  color: Color3,
  font: Font,
): TextLabel {
  const textLabel = new Instance('TextLabel');
  textLabel.BackgroundTransparency = 1;
  textLabel.Position = position;
  textLabel.Size = size;
  textLabel.Text = text;
  textLabel.TextColor3 = color;
  textLabel.FontFace = font;
  textLabel.TextScaled = true;
  textLabel.Parent = parent;
  return textLabel;
}

// Rectángulo plano de la interfaz (caras de la foto, siluetas, la cinta del noticiero).
function flatFrame(
  parent: Instance,
  position: UDim2,
  size: UDim2,
  color: Color3,
  cornerRadius?: number,
): Frame {
  const frame = new Instance('Frame');
  frame.Position = position;
  frame.Size = size;
  frame.BackgroundColor3 = color;
  frame.BorderSizePixel = 0;
  if (cornerRadius !== undefined) {
    const corner = new Instance('UICorner');
    corner.CornerRadius = new UDim(cornerRadius, 0);
    corner.Parent = frame;
  }
  frame.Parent = parent;
  return frame;
}

// Cartel SE BUSCA en un poste: la foto de la familia con una cara borrosa. Devuelve el papel.
export function poster(cf: CFrame, parent: Instance): BasePart {
  box(
    new Vector3(0.4, 6, 0.4),
    cf.mul(new CFrame(0, 3, 0.25)),
    props(Color3.fromRGB(150, 124, 104), parent, Enum.Material.Wood, true),
  );
  const paper = box(
    new Vector3(2.2, 3, 0.05),
    cf.mul(new CFrame(0, 4, 0)).mul(CFrame.Angles(0, 0, math.rad(2))),
    props(CREAM, parent),
  );
  const gui = surfaceGui(paper, new Vector2(110, 150));
  label(
    gui,
    EventCopy.poster.title,
    UDim2.fromScale(0.05, 0.02),
    UDim2.fromScale(0.9, 0.18),
    Color3.fromRGB(200, 40, 60),
    Font.fromEnum(Enum.Font.PermanentMarker),
  );
  const photo = flatFrame(
    gui,
    UDim2.fromScale(0.12, 0.22),
    UDim2.fromScale(0.76, 0.42),
    Color3.fromRGB(214, 196, 168),
  );
  [
    0.22,
    0.5,
    0.78,
  ].forEach((x, index) => {
    const face = flatFrame(
      photo,
      UDim2.fromScale(x, 0.45),
      UDim2.fromScale(0.2, 0.42),
      Color3.fromRGB(150, 110, 90),
      0.5,
    );
    face.AnchorPoint = new Vector2(0.5, 0.5);
    face.BackgroundTransparency = index === 1 ? 0.85 : 0.1; // la cara que ya no se distingue
  });
  label(
    gui,
    EventCopy.poster.body,
    UDim2.fromScale(0.05, 0.67),
    UDim2.fromScale(0.9, 0.3),
    INK,
    Font.fromEnum(Enum.Font.SpecialElite),
  );
  return paper;
}

// Televisor encendido sobre una mesita, con el noticiero. `ticker` es la cinta de abajo.
export function newsTv(
  cf: CFrame,
  parent: Instance,
): {
  screen: BasePart;
  ticker: TextLabel;
} {
  LowPoly.bevelBox(
    cf.mul(new CFrame(0, 1.2, 0)),
    new Vector3(2.4, 2.4, 2),
    0.25,
    props(Color3.fromRGB(255, 225, 235), parent, undefined, true),
  );
  LowPoly.bevelBox(
    cf.mul(new CFrame(0, 3.6, 0)),
    new Vector3(3.6, 2.6, 2.4),
    0.45,
    props(Color3.fromRGB(180, 170, 200), parent, undefined, true),
  );
  const screen = box(
    new Vector3(2.9, 2, 0.06),
    cf.mul(new CFrame(0, 3.65, -1.22)),
    props(Color3.fromRGB(30, 30, 50), parent),
  );
  const gui = surfaceGui(screen, new Vector2(145, 100));
  gui.LightInfluence = 0;
  const background = flatFrame(
    gui,
    new UDim2(),
    UDim2.fromScale(1, 1),
    Color3.fromRGB(40, 60, 120),
  );
  // Dos siluetas frente a un micrófono
  [
    0.32,
    0.62,
  ].forEach((x, index) => {
    const silhouette = flatFrame(
      background,
      UDim2.fromScale(x, 0.85),
      UDim2.fromScale(0.18, 0.5),
      Color3.fromRGB(15, 15, 25),
      0.4,
    );
    silhouette.AnchorPoint = new Vector2(0.5, 1);
    silhouette.Rotation = index === 1 ? 8 : 0; // la otra mira hacia el campo
  });
  const bar = flatFrame(
    background,
    UDim2.fromScale(0, 0.85),
    UDim2.fromScale(1, 0.15),
    Color3.fromRGB(200, 40, 60),
  );
  const ticker = label(
    bar,
    EventCopy.tvNews[0],
    UDim2.fromScale(0.02, 0),
    UDim2.fromScale(0.96, 1),
    new Color3(1, 1, 1),
    Fonts.pixel,
  );
  const light = new Instance('SurfaceLight');
  light.Face = Enum.NormalId.Front;
  light.Range = 14;
  light.Brightness = 1.2;
  light.Color = Color3.fromRGB(150, 170, 255);
  light.Parent = screen;
  return {
    screen,
    ticker,
  };
}

// Parche de pasto demasiado verde: polígono plano, briznas de triángulos y un brillo verde.
// `groundHeight(x, z)` da la altura del suelo (TerrainGen.groundAt).
export function greenPatch(
  center: Vector3,
  radius: number,
  parent: Instance,
  groundHeight: (x: number, z: number) => number,
) {
  const random = new Random(math.floor(center.X * 13 + center.Z));
  const outline: Vector2[] = [];
  for (let i = 0; i <= 9; i++) {
    const angle = (i / 10) * 2 * math.pi;
    outline.push(
      new Vector2(math.cos(angle), math.sin(angle)).mul(
        radius * (0.8 + random.NextNumber() * 0.3),
      ),
    );
  }
  const up = new CFrame(
    center.X,
    groundHeight(center.X, center.Z) + 0.12,
    center.Z,
  ).mul(CFrame.Angles(math.rad(-90), 0, 0));
  LowPoly.prism(
    outline,
    0,
    up,
    props(Color3.fromRGB(90, 255, 120), parent, Enum.Material.Grass),
  );
  for (let i = 0; i < 40; i++) {
    const angle = random.NextNumber() * math.pi * 2;
    const distance = random.NextNumber() * radius * 0.9;
    const x = center.X + math.cos(angle) * distance;
    const z = center.Z + math.sin(angle) * distance;
    const base = new Vector3(x, groundHeight(x, z), z);
    const height = 0.8 + random.NextNumber() * 1.2;
    const side = new Vector3(
      math.cos(angle + 1.6),
      0,
      math.sin(angle + 1.6),
    ).mul(0.18);
    const tip = base.add(new Vector3(random.NextNumber() * 0.4, height, 0));
    LowPoly.triangle(
      base.add(side),
      base.sub(side),
      tip,
      props(Color3.fromRGB(110, 255, 140), parent),
    );
  }
  const glowPart = LowPoly.part(
    {
      Transparency: 1,
      Parent: parent,
    },
    {
      Size: Vector3.one,
      CFrame: up,
    },
  );
  const glow = new Instance('PointLight');
  glow.Color = Color3.fromRGB(120, 255, 150);
  glow.Range = radius + 8;
  glow.Brightness = 0.6;
  glow.Parent = glowPart;
}

// Agua oscura que llena una piscina, y algo que brilla en el fondo.
export function poolWater(
  cf: CFrame,
  size: Vector3,
  parent: Instance,
): {
  water: BasePart;
  shine: BasePart;
} {
  const water = LowPoly.part(
    {
      Color: Color3.fromRGB(20, 30, 50),
      Material: Enum.Material.Glass,
      Transparency: 0.25,
      Reflectance: 0.3,
      Parent: parent,
    },
    {
      Name: 'AguaOscura',
      Size: size,
      CFrame: cf.mul(new CFrame(0, size.Y / 2, 0)),
    },
  );
  const shine = LowPoly.part(
    {
      Color: Color3.fromRGB(255, 240, 180),
      Material: Enum.Material.Neon,
      Parent: parent,
    },
    {
      Name: 'Brillo',
      Size: Vector3.one.mul(0.5),
      CFrame: cf
        .mul(new CFrame(0, 0.3, 0))
        .mul(CFrame.Angles(math.rad(45), 0, math.rad(45))),
    },
  );
  const light = new Instance('PointLight');
  light.Color = Color3.fromRGB(255, 230, 170);
  light.Range = 10;
  light.Brightness = 1.5;
  light.Parent = shine;
  return {
    water,
    shine,
  };
}

// La ropa del avatar boca abajo, acomodada como si alguien siguiera adentro. Devuelve el Model.
export function clothes(
  cf: CFrame,
  shirt: Color3,
  pants: Color3,
  parent: Instance,
): Model {
  const model = new Instance('Model');
  model.Name = 'RopaConTuForma';
  const cloth = props(shirt, model, Enum.Material.Fabric);
  const lying = CFrame.Angles(math.rad(90), 0, 0);
  LowPoly.bevelBox(
    cf.mul(new CFrame(0, 0.35, 0)).mul(lying),
    new Vector3(2, 2, 0.7),
    0.3,
    cloth,
  );
  for (const sx of [
    -1,
    1,
  ]) {
    LowPoly.bevelBox(
      cf
        .mul(new CFrame(sx * 1.35, 0.25, 0.2))
        .mul(CFrame.Angles(math.rad(90), 0, sx * 0.15)),
      new Vector3(0.7, 1.9, 0.5),
      0.2,
      cloth,
    ); // manga
    LowPoly.bevelBox(
      cf.mul(new CFrame(sx * 0.5, 0.25, -2)).mul(lying),
      new Vector3(0.85, 2, 0.5),
      0.2,
      props(pants, model, Enum.Material.Fabric),
    ); // pierna
    LowPoly.bevelBox(
      cf.mul(new CFrame(sx * 0.5, 0.3, -3.2)),
      new Vector3(0.8, 0.5, 1.1),
      0.15,
      props(Color3.fromRGB(60, 50, 60), model),
    ); // zapato
  }
  model.WorldPivot = cf;
  model.Parent = parent;
  return model;
}

// Vela de la Vigilia sobre una base: la llama y su luz.
export function vigilCandle(
  cf: CFrame,
  parent: Instance,
): {
  flame: BasePart;
  light: PointLight;
} {
  LowPoly.frustum(
    cf.mul(new CFrame(0, 0.4, 0)),
    6,
    0.6,
    0.5,
    0.8,
    props(Color3.fromRGB(196, 170, 236), parent, undefined, true),
    true,
  );
  LowPoly.frustum(
    cf.mul(new CFrame(0, 1.4, 0)),
    6,
    0.25,
    0.22,
    1.2,
    props(CREAM, parent),
    true,
  );
  const flame = LowPoly.part(
    props(Color3.fromRGB(255, 190, 120), parent, Enum.Material.Neon),
    {
      Name: 'Llama',
      Size: new Vector3(0.3, 0.6, 0.3),
      CFrame: cf
        .mul(new CFrame(0, 2.3, 0))
        .mul(CFrame.Angles(0, math.rad(45), 0)),
    },
  );
  const light = new Instance('PointLight');
  light.Color = Color3.fromRGB(255, 200, 150);
  light.Range = 18;
  light.Brightness = 1.6;
  light.Parent = flame;
  return {
    flame,
    light,
  };
}
