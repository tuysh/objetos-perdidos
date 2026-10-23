// Las cosas vacías y raras del campo: marcos de puerta sin pared, pedazos de muro, alfombras,
// lámparas de oficina, sillas, puertas de salida, escaleras a ninguna parte, letreros, piscinas
// vacías, teles con estática, columpios, camas y las puertas rosas que llevan a otra puerta.
// Cada función arma una en `model` con el suelo en `at` (sólida, salvo alfombras, agua y adornos).
// world/Liminal decide cuáles y dónde (y registra las puertas rosas y las piscinas).
import * as LowPoly from 'common/shared/LowPoly';
import { Fonts } from 'common/shared/Theme';
import { WorldCopy } from 'game/shared/story/WorldCopy';
import { Flicker } from './Flicker';
import {
  bevel,
  ceilingLight,
  DOOR_COLOR,
  doorFrame,
  EXIT_SIGN_COLOR,
  EXIT_TEXT_COLOR,
  knob,
  part,
  pickRandom,
  surfaceText,
  WALL_BASE_COLOR,
  WALL_COLOR,
} from './LiminalKit';

export type PropBuilder = (model: Model, at: CFrame) => void;

const PASTELS = [
  Color3.fromRGB(255, 220, 235),
  Color3.fromRGB(225, 215, 255),
  Color3.fromRGB(215, 245, 235),
  Color3.fromRGB(255, 245, 220),
];
const SIGN_TEXT_COLOR = Color3.fromRGB(20, 20, 20);

export function emptyDoor(model: Model, at: CFrame) {
  doorFrame(model, at);
}

export function wallFragment(model: Model, at: CFrame) {
  const width = math.random(8, 16);
  part(model, at, new Vector3(0, 4, 0), new Vector3(width, 8, 0.6), WALL_COLOR);
  part(
    model,
    at,
    new Vector3(0, 0.5, -0.05),
    new Vector3(width, 1, 0.7),
    WALL_BASE_COLOR,
  );
}

export function carpet(model: Model, at: CFrame) {
  const size = new Vector3(math.random(10, 18), 0.2, math.random(10, 18));
  part(model, at, new Vector3(0, 0.1, 0), size, Color3.fromRGB(190, 170, 125), {
    collide: false,
    material: Enum.Material.Fabric,
  });
}

// Lámpara de oficina en dos postes, en medio del pasto.
export function lamp(model: Model, at: CFrame) {
  const pole = Color3.fromRGB(90, 90, 90);
  part(model, at, new Vector3(-2, 4, 0), new Vector3(0.3, 8, 0.3), pole);
  part(model, at, new Vector3(2, 4, 0), new Vector3(0.3, 8, 0.3), pole);
  const panel = part(
    model,
    at,
    new Vector3(0, 8.2, 0),
    new Vector3(5, 0.3, 2),
    Color3.fromRGB(255, 250, 200),
    {
      material: Enum.Material.Neon,
    },
  );
  Flicker.addLamp(ceilingLight(panel, 22, 2), panel);
}

export function chair(model: Model, at: CFrame) {
  const color = Color3.fromRGB(200, 200, 195);
  bevel(model, at, new Vector3(0, 1.6, 0), new Vector3(2, 0.3, 2), 0.1, color);
  bevel(
    model,
    at,
    new Vector3(0, 3, -0.85),
    new Vector3(2, 2.6, 0.3),
    0.6,
    color,
  );
  for (const sx of [
    -0.8,
    0.8,
  ]) {
    for (const sz of [
      -0.8,
      0.8,
    ]) {
      part(
        model,
        at,
        new Vector3(sx, 0.75, sz),
        new Vector3(0.2, 1.5, 0.2),
        color,
      );
    }
  }
}

// Puerta cerrada con su letrero de salida (no se abre).
export function exitDoor(model: Model, at: CFrame) {
  doorFrame(model, at);
  part(model, at, new Vector3(0, 3.5, 0), new Vector3(4, 7, 0.3), DOOR_COLOR);
  knob(model, at.mul(new CFrame(1.4, 3.4, -0.3)));
  const sign = part(
    model,
    at,
    new Vector3(0, 7.9, -0.2),
    new Vector3(1.6, 0.6, 0.2),
    EXIT_SIGN_COLOR,
  );
  surfaceText(
    sign,
    Enum.NormalId.Back,
    WorldCopy.exitSign,
    EXIT_TEXT_COLOR,
    Fonts.pixel,
  );
}

// Escalera a ninguna parte.
export function stairs(model: Model, at: CFrame) {
  const color = pickRandom(PASTELS);
  const steps = math.random(8, 12);
  for (let step = 1; step <= steps; step++) {
    part(
      model,
      at,
      new Vector3(0, step * 0.5 - 0.25, -step * 1.2),
      new Vector3(5, step * 0.5, 1.2),
      color,
    );
  }
}

// Letrero con texto por las dos caras, sujeto por dos postes a los lados (uno central lo
// atravesaría y taparía el texto).
export function signPost(model: Model, at: CFrame) {
  const boardSize = new Vector3(7, 3, 0.3);
  const postX = boardSize.X / 2 + 0.2;
  const post: LowPoly.PartProps = {
    Color: Color3.fromRGB(150, 150, 150),
    Material: Enum.Material.Metal,
    CanCollide: true,
    Parent: model,
  };
  for (const side of [
    -1,
    1,
  ]) {
    LowPoly.frustum(
      at
        .mul(new CFrame(side * postX, 4.25, 0))
        .mul(CFrame.Angles(0, math.rad(45), 0)),
      4,
      0.28,
      0.22,
      8.5,
      post,
      true,
    );
  }
  const board = bevel(
    model,
    at,
    new Vector3(0, 7, 0),
    boardSize,
    0.3,
    Color3.fromRGB(245, 245, 235),
  );
  const text = pickRandom(WorldCopy.signs);
  surfaceText(board, Enum.NormalId.Front, text, SIGN_TEXT_COLOR);
  surfaceText(board, Enum.NormalId.Back, text, SIGN_TEXT_COLOR);
}

// Piscina de azulejos con un charco al fondo y su silla de salvavidas (la carta Piscina la llena).
export function pool(model: Model, at: CFrame) {
  const tile = Color3.fromRGB(245, 248, 250);
  part(model, at, new Vector3(0, 0.25, 0), new Vector3(14, 0.5, 10), tile);
  for (const z of [
    -5.5,
    5.5,
  ]) {
    part(model, at, new Vector3(0, 0.75, z), new Vector3(15, 1.5, 1), tile);
  }
  for (const x of [
    -7.25,
    7.25,
  ]) {
    part(model, at, new Vector3(x, 0.75, 0), new Vector3(1.5, 1.5, 10), tile);
  }
  const water = part(
    model,
    at,
    new Vector3(0, 0.55, 0),
    new Vector3(13, 0.2, 9),
    Color3.fromRGB(170, 225, 245),
    {
      collide: false,
      material: Enum.Material.Glass,
    },
  );
  water.Transparency = 0.5;
  part(
    model,
    at,
    new Vector3(0, 0.1, 0),
    new Vector3(13, 0.2, 9),
    Color3.fromRGB(120, 190, 215),
    {
      collide: false,
    },
  );
  // silla de salvavidas
  const white = Color3.fromRGB(235, 235, 235);
  const chairAt = at.mul(new CFrame(11, 0, 0));
  part(model, chairAt, new Vector3(0, 4, 0), new Vector3(2, 0.3, 2), white);
  part(
    model,
    chairAt,
    new Vector3(0, 5.5, 0.9),
    new Vector3(2, 2.6, 0.3),
    Color3.fromRGB(255, 120, 110),
  );
  for (const sx of [
    -0.8,
    0.8,
  ]) {
    for (const sz of [
      -0.8,
      0.8,
    ]) {
      part(
        model,
        chairAt,
        new Vector3(sx, 2, sz),
        new Vector3(0.2, 4, 0.2),
        white,
      );
    }
  }
  part(
    model,
    chairAt,
    new Vector3(0, 1.8, 1.4),
    new Vector3(2, 0.2, 0.8),
    white,
  );
}

// Tele rosa con antenas de conejo sobre un pedestal; la pantalla la anima ./Flicker.
export function television(model: Model, at: CFrame) {
  bevel(
    model,
    at,
    new Vector3(0, 1.5, 0),
    new Vector3(2, 3, 2),
    0.3,
    Color3.fromRGB(255, 225, 235),
  );
  bevel(
    model,
    at,
    new Vector3(0, 4.1, 0),
    new Vector3(3.6, 2.8, 2.6),
    0.5,
    Color3.fromRGB(255, 185, 210),
  );
  for (const sx of [
    -1,
    1,
  ]) {
    const rod = at
      .mul(new CFrame(sx * 0.5, 5.5, 0.4))
      .mul(CFrame.Angles(0, 0, sx * math.rad(-28)))
      .mul(new CFrame(0, 0.9, 0));
    part(
      model,
      rod,
      Vector3.zero,
      new Vector3(0.08, 1.8, 0.08),
      Color3.fromRGB(200, 200, 210),
      {
        collide: false,
        material: Enum.Material.Metal,
      },
    );
    LowPoly.blob(
      rod.mul(new CFrame(0, 0.95, 0)),
      Vector3.one.mul(0.25),
      {
        Color: Color3.fromRGB(255, 120, 160),
        Parent: model,
      },
      {
        detail: 'octa',
      },
    );
  }
  const glass = part(
    model,
    at,
    new Vector3(0, 4.1, -1.31),
    new Vector3(3, 2.2, 0.1),
    Color3.fromRGB(20, 20, 20),
  );
  const gui = new Instance('SurfaceGui');
  gui.Face = Enum.NormalId.Front;
  gui.Parent = glass;
  const screen = new Instance('Frame');
  screen.Size = UDim2.fromScale(1, 1);
  screen.BorderSizePixel = 0;
  screen.Parent = gui;
  const text = new Instance('TextLabel');
  text.Size = UDim2.fromScale(1, 1);
  text.BackgroundTransparency = 1;
  text.Text = '';
  text.TextScaled = true;
  text.FontFace = Fonts.pixel;
  text.TextColor3 = Color3.fromRGB(255, 255, 255);
  text.Parent = screen;
  const light = new Instance('SurfaceLight');
  light.Face = Enum.NormalId.Front;
  light.Range = 12;
  light.Brightness = 1;
  light.Parent = glass;
  Flicker.addTelevision(screen, text, light);
}

export function swing(model: Model, at: CFrame) {
  const pink = Color3.fromRGB(235, 130, 150);
  for (const sx of [
    -3.5,
    3.5,
  ]) {
    for (const [z, tilt] of [
      [
        1.5,
        15,
      ],
      [
        -1.5,
        -15,
      ],
    ]) {
      const leg = part(
        model,
        at,
        new Vector3(sx, 3, z),
        new Vector3(0.3, 6.4, 0.3),
        pink,
      );
      leg.CFrame = leg.CFrame.mul(CFrame.Angles(math.rad(tilt), 0, 0));
    }
  }
  part(model, at, new Vector3(0, 6, 0), new Vector3(7.6, 0.3, 0.3), pink);
  for (const sx of [
    -1,
    1,
  ]) {
    part(
      model,
      at,
      new Vector3(sx, 3.6, 0),
      new Vector3(0.1, 5, 0.1),
      Color3.fromRGB(80, 80, 80),
      {
        collide: false,
      },
    );
    bevel(
      model,
      at,
      new Vector3(sx, 1, 0),
      new Vector3(1.2, 0.2, 0.8),
      0.08,
      Color3.fromRGB(250, 235, 150),
    );
  }
}

export function bed(model: Model, at: CFrame) {
  const fabric = Enum.Material.Fabric;
  bevel(
    model,
    at,
    new Vector3(0, 1, 0),
    new Vector3(4, 1, 7),
    0.3,
    Color3.fromRGB(235, 225, 210),
  );
  bevel(
    model,
    at,
    new Vector3(0, 1.7, 0.5),
    new Vector3(3.8, 0.5, 5.8),
    0.2,
    Color3.fromRGB(250, 250, 250),
    fabric,
  );
  bevel(
    model,
    at,
    new Vector3(0, 1.95, -2.5),
    new Vector3(3, 0.5, 1.4),
    0.2,
    Color3.fromRGB(255, 200, 215),
    fabric,
  );
  bevel(
    model,
    at,
    new Vector3(0, 2.2, -3.7),
    new Vector3(4, 3, 0.4),
    0.7,
    Color3.fromRGB(190, 160, 130),
    Enum.Material.Wood,
  );
}

// La puerta rosa con dos tableros por cara. Devuelve la hoja (ahí va su prompt).
export function pinkDoor(model: Model, at: CFrame): Part {
  doorFrame(model, at);
  const leaf = part(
    model,
    at,
    new Vector3(0, 3.5, 0),
    new Vector3(4, 7, 0.3),
    Color3.fromRGB(235, 200, 215),
  );
  for (const z of [
    -0.18,
    0.18,
  ]) {
    for (const y of [
      2,
      5,
    ]) {
      part(
        model,
        at,
        new Vector3(0, y, z),
        new Vector3(2.8, 2.3, 0.06),
        Color3.fromRGB(245, 216, 228),
        {
          collide: false,
        },
      );
    }
  }
  knob(model, at.mul(new CFrame(1.4, 3.4, -0.3)));
  return leaf;
}
