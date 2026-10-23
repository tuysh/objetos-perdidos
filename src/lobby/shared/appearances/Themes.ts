// Decoración de los cuartos del lobby: una estética de internet por cuarto, todo low-poly.
//   dreamcore  nubes que flotan adentro, osito, margaritas en la alfombra, "estás a salvo aquí"
//   aero       Frutiger Aero: burbujas de vidrio, monitor viejo con colina verde, pecera
//   vaporwave  piso de ajedrez, busto de mármol, palmera, letrero de neón, atardecer con rejilla
//   kidcore    estrellas de papel, cubos S-O-L, arcoíris, pato de hule, una puerta en el techo
// y `hall`: el pasillo liminal (ajedrez, nubes pintadas, una silla mirando la pared).
//
// Cada tema recibe un RoomContext (lo arma server/Room.ts). Coordenadas del cuarto:
//   u = studs desde el centro hacia la pared de las camas (+half.X); -half.X es la pared del pasillo
//   v = studs desde el centro hacia la pared de la ventana (+half.Y); -half.Y es la pared divisoria
//   y = altura sobre la alfombra
// La puerta está en u = -half.X, v ≈ 0 y las camas en u > 2.5: los temas decoran el resto
// (o se apoyan en ctx.beds), así funcionan aunque cambie el número de camas.
import * as LowPoly from 'common/shared/LowPoly';
import type { RoomThemeId } from 'lobby/shared/Config';
import { Story } from 'lobby/shared/Story';
import * as Furniture from './Furniture';

export interface RoomContext {
  parent: Instance;
  color: Color3;
  half: Vector2;
  height: number; // del suelo al techo
  window: BasePart; // vidrio de la ventana; su cara Front mira al cuarto
  beds: CFrame[]; // suelo bajo cada cabecera, mirando hacia los pies
  at: (u: number, y: number, v: number) => Vector3;
  facing: (u: number, y: number, v: number, du: number, dv: number) => CFrame; // en (u,y,v), mirando hacia (du,dv)
}

export interface HallContext {
  parent: Instance;
  halfWidth: number;
  halfLength: number;
  wallX: number; // cara interior de las paredes del pasillo
}

const WHITE = Color3.fromRGB(252, 250, 255);
const BLACK = Color3.fromRGB(24, 20, 28);

function props(
  color: Color3,
  parent: Instance,
  extra?: LowPoly.PartProps,
): LowPoly.PartProps {
  return {
    Color: color,
    Parent: parent,
    ...extra,
  };
}

// El "afuera" pintado en una ventana o pantalla ---------------------------------------------

// SurfaceGui con un degradado de arriba abajo. Devuelve el cielo y el aspecto (ancho/alto).
function paint(
  target: BasePart,
  colors: Color3[],
): [
  Frame,
  number,
] {
  const gui = new Instance('SurfaceGui');
  gui.Face = Enum.NormalId.Front;
  gui.LightInfluence = 0; // brilla como si afuera hubiera sol
  gui.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud;
  gui.PixelsPerStud = 50;
  gui.Parent = target;

  const sky = new Instance('Frame');
  sky.Size = UDim2.fromScale(1, 1);
  sky.BorderSizePixel = 0;
  sky.BackgroundColor3 = new Color3(1, 1, 1);
  sky.ClipsDescendants = true;
  sky.Parent = gui;

  const keys = colors.map((color, i) => {
    return new ColorSequenceKeypoint(i / (colors.size() - 1), color);
  });
  const gradient = new Instance('UIGradient');
  gradient.Color = new ColorSequence(keys);
  gradient.Rotation = 90;
  gradient.Parent = sky;
  return [
    sky,
    target.Size.X / target.Size.Y,
  ];
}

function ellipse(
  parent: GuiObject,
  x: number,
  y: number,
  w: number,
  h: number,
  color: Color3,
): Frame {
  const frame = new Instance('Frame');
  frame.AnchorPoint = new Vector2(0.5, 0.5);
  frame.Position = UDim2.fromScale(x, y);
  frame.Size = UDim2.fromScale(w, h);
  frame.BackgroundColor3 = color;
  frame.BorderSizePixel = 0;
  frame.Parent = parent;
  const corner = new Instance('UICorner');
  corner.CornerRadius = new UDim(0.5, 0);
  corner.Parent = frame;
  return frame;
}

// Nube de tres óvalos; `s` es el ancho como fracción del cielo.
function guiCloud(sky: Frame, x: number, y: number, s: number, aspect: number) {
  ellipse(sky, x, y, s, s * 0.45 * aspect, WHITE);
  ellipse(
    sky,
    x - s * 0.28,
    y + s * 0.08 * aspect,
    s * 0.55,
    s * 0.32 * aspect,
    WHITE,
  );
  ellipse(
    sky,
    x + s * 0.3,
    y + s * 0.06 * aspect,
    s * 0.5,
    s * 0.3 * aspect,
    WHITE,
  );
}

function guiText(
  parent: GuiObject,
  text: string,
  font: Enum.Font,
  color: Color3,
): TextLabel {
  const label = new Instance('TextLabel');
  label.Size = UDim2.fromScale(0.9, 0.3);
  label.Position = UDim2.fromScale(0.05, 0.08);
  label.BackgroundTransparency = 1;
  label.Text = text;
  label.Font = font;
  label.TextScaled = true;
  label.TextColor3 = color;
  label.Parent = parent;
  return label;
}

// Colina verde bajo un cielo azul con nubes (el fondo de escritorio de los 2000).
function hillScene(target: BasePart): Frame {
  const [sky, aspect] = paint(target, [
    Color3.fromRGB(60, 130, 235),
    Color3.fromRGB(190, 228, 255),
  ]);
  guiCloud(sky, 0.25, 0.25, 0.3, aspect);
  guiCloud(sky, 0.75, 0.38, 0.22, aspect);
  const back = ellipse(sky, 0.95, 1.15, 1.3, 0.7, Color3.fromRGB(70, 160, 50));
  back.ZIndex = 2;
  const hill = ellipse(sky, 0.35, 1.2, 1.8, 0.8, Color3.fromRGB(110, 205, 70));
  hill.ZIndex = 3;
  return sky;
}

// Objetos 3D ------------------------------------------------------------------------------

function cloud3D(cf: CFrame, scale: number, parent: Instance, seed: number) {
  const white = props(WHITE, parent);
  const blobs: Array<
    [
      Vector3,
      Vector3,
    ]
  > = [
    [
      new Vector3(0, 0, 0),
      new Vector3(2.6, 1.7, 2),
    ],
    [
      new Vector3(-1.5, -0.25, 0.1),
      new Vector3(1.8, 1.3, 1.5),
    ],
    [
      new Vector3(1.4, -0.2, -0.1),
      new Vector3(2, 1.4, 1.6),
    ],
  ];
  blobs.forEach(([offset, size], i) => {
    LowPoly.blob(
      cf.mul(new CFrame(offset.mul(scale))),
      size.mul(scale),
      white,
      {
        jitter: 0.12,
        seed: seed + i + 1,
      },
    );
  });
}

function teddy(cf: CFrame, color: Color3, parent: Instance) {
  const fur = props(color, parent, {
    Material: Enum.Material.Fabric,
  });
  const piece = (
    offset: Vector3,
    size: Vector3,
    detail: 'octa' | 'ico',
    partProps?: LowPoly.PartProps,
  ) => {
    LowPoly.blob(cf.mul(new CFrame(offset)), size, partProps ?? fur, {
      detail,
      jitter: 0.08,
      seed: math.floor(offset.Y * 10),
    });
  };
  piece(new Vector3(0, 0.65, 0), new Vector3(1.1, 1.3, 0.95), 'ico'); // cuerpo
  piece(new Vector3(0, 1.7, -0.05), new Vector3(1.05, 0.95, 0.95), 'ico'); // cabeza
  piece(
    new Vector3(0, 1.58, -0.46),
    new Vector3(0.45, 0.32, 0.3),
    'octa',
    props(color.Lerp(WHITE, 0.45), parent),
  ); // hocico
  for (const x of [
    -1,
    1,
  ]) {
    piece(new Vector3(x * 0.4, 2.15, 0), new Vector3(0.38, 0.38, 0.25), 'octa'); // orejas
    piece(
      new Vector3(x * 0.62, 0.8, -0.1),
      new Vector3(0.35, 0.75, 0.35),
      'octa',
    ); // brazos
    piece(
      new Vector3(x * 0.32, 0.15, -0.45),
      new Vector3(0.45, 0.4, 0.6),
      'octa',
    ); // patas
    LowPoly.part(props(BLACK, parent), {
      Size: new Vector3(0.1, 0.12, 0.05),
      CFrame: cf.mul(new CFrame(x * 0.2, 1.82, -0.5)),
    });
  }
  LowPoly.part(props(BLACK, parent), {
    Size: new Vector3(0.14, 0.1, 0.05),
    CFrame: cf.mul(new CFrame(0, 1.66, -0.62)),
  });
}

function daisy(pos: Vector3, tilt: number, parent: Instance) {
  const green = props(Color3.fromRGB(120, 190, 110), parent);
  LowPoly.part(green, {
    Size: new Vector3(0.12, 1.3, 0.12),
    CFrame: new CFrame(pos.add(new Vector3(0, 0.65, 0))),
  });
  LowPoly.triangle(
    pos.add(new Vector3(0, 0.3, 0)),
    pos.add(new Vector3(0.45, 0.65, 0.1)),
    pos.add(new Vector3(0, 0.7, 0)),
    green,
  );
  const head = new CFrame(pos.add(new Vector3(0, 1.32, 0))).mul(
    CFrame.Angles(math.rad(-90 + tilt), 0, 0),
  );
  LowPoly.prism(
    LowPoly.starPoints(8, 0.55, 0.24),
    0,
    head,
    props(WHITE, parent),
  );
  LowPoly.blob(
    head.mul(new CFrame(0, 0, -0.05)),
    Vector3.one.mul(0.3),
    props(Color3.fromRGB(255, 214, 80), parent),
    {
      detail: 'octa',
    },
  );
}

function bubble(pos: Vector3, diameter: number, parent: Instance) {
  LowPoly.blob(
    new CFrame(pos),
    Vector3.one.mul(diameter),
    props(Color3.fromRGB(190, 240, 255), parent, {
      Material: Enum.Material.Glass,
      Transparency: 0.5,
      Reflectance: 0.3,
    }),
    {
      seed: math.floor(diameter * 100),
    },
  );
  // Brillo blanco arriba a un lado: lo que la hace "brillante"
  LowPoly.blob(
    new CFrame(pos.add(new Vector3(-0.22, 0.24, 0).mul(diameter))),
    Vector3.one.mul(diameter * 0.18),
    props(WHITE, parent, {
      Material: Enum.Material.Neon,
    }),
    {
      detail: 'octa',
    },
  );
}

function duck(cf: CFrame, parent: Instance) {
  const yellow = props(Color3.fromRGB(255, 220, 70), parent);
  LowPoly.blob(
    cf.mul(new CFrame(0, 0.75, 0)),
    new Vector3(2.2, 1.5, 2.8),
    yellow,
    {
      jitter: 0.05,
      seed: 7,
    },
  );
  LowPoly.blob(
    cf.mul(new CFrame(0, 2, -0.8)),
    new Vector3(1.4, 1.4, 1.4),
    yellow,
    {
      jitter: 0.05,
      seed: 8,
    },
  );
  LowPoly.blob(
    cf.mul(new CFrame(0, 1.2, 1.35)),
    new Vector3(0.8, 0.6, 0.8),
    yellow,
    {
      detail: 'octa',
    },
  ); // cola
  LowPoly.blob(
    cf.mul(new CFrame(0, 1.9, -1.55)),
    new Vector3(0.9, 0.35, 0.8),
    props(Color3.fromRGB(255, 140, 60), parent),
    {
      detail: 'octa',
    },
  ); // pico
  for (const x of [
    -1,
    1,
  ]) {
    LowPoly.part(props(BLACK, parent), {
      Size: new Vector3(0.14, 0.18, 0.05),
      CFrame: cf.mul(new CFrame(x * 0.36, 2.25, -1.42)),
    });
  }
}

// Arcoíris de bloques pegado a la pared: seis bandas de diez tramos cada una.
function rainbow(cf: CFrame, outer: number, parent: Instance) {
  const bands = [
    Color3.fromRGB(255, 110, 110),
    Color3.fromRGB(255, 180, 100),
    Color3.fromRGB(255, 235, 110),
    Color3.fromRGB(130, 220, 120),
    Color3.fromRGB(110, 170, 255),
    Color3.fromRGB(180, 130, 240),
  ];
  const width = 0.6;
  const segments = 10;
  bands.forEach((color, i) => {
    const radius = outer - (i + 0.5) * width;
    const length = 2 * radius * math.sin(math.pi / segments / 2) + 0.08;
    for (let s = 0; s < segments; s++) {
      const angle = ((s + 0.5) / segments) * math.pi;
      const seg = cf
        .mul(CFrame.Angles(0, 0, angle))
        .mul(new CFrame(radius, 0, 0))
        .mul(CFrame.Angles(0, 0, math.pi / 2));
      LowPoly.part(props(color, parent), {
        Size: new Vector3(length, width, 0.1),
        CFrame: seg,
      });
    }
  });
}

// Temas -----------------------------------------------------------------------------------

export function dreamcore(ctx: RoomContext) {
  const p = ctx.parent;
  const half = ctx.half;
  const pink = Color3.fromRGB(240, 120, 165);

  const [sky, aspect] = paint(ctx.window, [
    Color3.fromRGB(255, 196, 222),
    Color3.fromRGB(196, 226, 255),
  ]);
  guiCloud(sky, 0.3, 0.35, 0.35, aspect);
  guiCloud(sky, 0.72, 0.62, 0.28, aspect);

  const bed = ctx.beds[0];
  teddy(
    bed.mul(new CFrame(-1.1, 2.45, -1.5)),
    Color3.fromRGB(214, 168, 150),
    p,
  );
  const top = Furniture.nightstand(
    bed.mul(new CFrame(3.45, 0, -1.1)),
    Color3.fromRGB(255, 226, 236),
    p,
  );
  Furniture.lamp(top, Color3.fromRGB(255, 190, 215), p);

  // Nubes que flotan dentro del cuarto, sin hilos
  cloud3D(ctx.facing(-4, 9.2, -8, 1, 0.3), 1, p, 10);
  cloud3D(ctx.facing(0.5, 9.8, 5.5, -0.4, 1), 0.85, p, 20);
  cloud3D(ctx.facing(-6.5, 8.4, 10, 1, -0.2), 0.7, p, 30);

  // Margaritas creciendo de la alfombra, junto a la ventana
  const daisies: Array<
    [
      number,
      number,
    ]
  > = [
    [
      -7.5,
      13.2,
    ],
    [
      -5.8,
      12.5,
    ],
    [
      -2.4,
      13.4,
    ],
    [
      -0.9,
      12.7,
    ],
    [
      2.2,
      13.3,
    ],
    [
      6.5,
      12.8,
    ],
  ];
  daisies.forEach(([u, v], i) => {
    daisy(ctx.at(u, 0, v), (((i + 1) % 3) - 1) * 15, p);
  });

  // La frase en la pared divisoria, entre dos corazones
  const wall = -half.Y + 0.08;
  const plate = LowPoly.part(
    props(WHITE, p, {
      Transparency: 1,
    }),
    {
      Size: new Vector3(9, 1.4, 0.05),
      CFrame: ctx.facing(-1, 6.8, wall, 0, 1),
    },
  );
  Furniture.sign(
    plate,
    Enum.NormalId.Front,
    Story.dreamcoreWall,
    40,
    Color3.fromRGB(200, 90, 140),
    Enum.Font.PatrickHand,
  ).TextScaled = true;
  for (const u of [
    -6.6,
    4.6,
  ]) {
    LowPoly.prism(
      LowPoly.heartPoints(1.4),
      0,
      ctx.facing(u, 6.8, wall, 0, 1),
      props(pink, p),
    );
  }
}

export function aero(ctx: RoomContext) {
  const p = ctx.parent;
  const half = ctx.half;
  hillScene(ctx.window);

  // Burbujas de vidrio flotando
  const bubbles: Array<
    [
      number,
      number,
      number,
      number,
    ]
  > = [
    [
      -6,
      5.5,
      -4.8,
      1.6,
    ],
    [
      -2,
      7.5,
      2,
      2.2,
    ],
    [
      -7,
      8.5,
      6,
      1.2,
    ],
    [
      0,
      4.2,
      8,
      1,
    ],
    [
      -3.5,
      9.6,
      -8,
      1.8,
    ],
    [
      1.5,
      6.5,
      -6,
      1.3,
    ],
    [
      -8,
      3.6,
      10,
      0.9,
    ],
  ];
  for (const [u, y, v, d] of bubbles) {
    bubble(ctx.at(u, y, v), d, p);
  }

  // Escritorio con un monitor viejo, contra la pared divisoria
  const desk = ctx.facing(-5, 0, -half.Y + 1.4, 0, 1);
  const white = props(Color3.fromRGB(236, 242, 246), p, {
    CanCollide: true,
  });
  LowPoly.bevelBox(
    desk.mul(new CFrame(0, 2.8, 0)),
    new Vector3(5, 0.3, 2.4),
    0.1,
    white,
  );
  for (const x of [
    -2.2,
    2.2,
  ]) {
    for (const z of [
      -0.9,
      0.9,
    ]) {
      LowPoly.part(white, {
        Size: new Vector3(0.25, 2.65, 0.25),
        CFrame: desk.mul(new CFrame(x, 1.325, z)),
      });
    }
  }
  LowPoly.bevelBox(
    desk.mul(new CFrame(0, 4.15, 0.3)),
    new Vector3(2.8, 2.4, 2.2),
    0.35,
    props(Color3.fromRGB(220, 226, 232), p),
  );
  const screen = LowPoly.part(props(WHITE, p), {
    Size: new Vector3(2.2, 1.7, 0.05),
    CFrame: desk.mul(new CFrame(0, 4.25, -0.82)),
  });
  const sky = hillScene(screen);
  guiText(sky, Story.aeroScreen, Enum.Font.SourceSansItalic, WHITE).ZIndex = 4;
  const taskbar = new Instance('Frame');
  taskbar.Size = UDim2.fromScale(1, 0.1);
  taskbar.Position = UDim2.fromScale(0, 0.9);
  taskbar.BackgroundColor3 = Color3.fromRGB(40, 90, 220);
  taskbar.BorderSizePixel = 0;
  taskbar.ZIndex = 5;
  taskbar.Parent = sky;
  LowPoly.part(props(Color3.fromRGB(230, 232, 236), p), {
    Size: new Vector3(2.2, 0.12, 0.7),
    CFrame: desk.mul(new CFrame(0, 3.01, -0.6)),
  }); // teclado
  Furniture.chair(
    ctx.facing(-5, 0, -half.Y + 3.8, 0, -1),
    Color3.fromRGB(150, 220, 230),
    p,
  );

  // Pecera entre las dos primeras camas
  if (ctx.beds.size() >= 2) {
    const top = Furniture.nightstand(
      ctx.beds[0].Lerp(ctx.beds[1], 0.5).mul(new CFrame(0, 0, -1.1)),
      Color3.fromRGB(210, 245, 235),
      p,
    );
    const glass = props(Color3.fromRGB(200, 240, 255), p, {
      Material: Enum.Material.Glass,
      Transparency: 0.55,
    });
    LowPoly.blob(
      top.mul(new CFrame(0, 0.7, 0)),
      new Vector3(1.6, 1.4, 1.6),
      glass,
      {
        seed: 3,
      },
    );
    LowPoly.blob(
      top.mul(new CFrame(0, 0.5, 0)),
      new Vector3(1.35, 0.9, 1.35),
      props(Color3.fromRGB(90, 190, 230), p, {
        Transparency: 0.45,
      }),
      {
        seed: 4,
      },
    );
    LowPoly.blob(
      top.mul(new CFrame(0.05, 0.62, 0)),
      new Vector3(0.5, 0.32, 0.18),
      props(Color3.fromRGB(255, 140, 50), p),
      {
        detail: 'octa',
      },
    );
  }

  Furniture.plant(
    ctx.facing(-8.3, 0, half.Y - 1.3, 1, -1),
    Color3.fromRGB(240, 250, 255),
    Color3.fromRGB(90, 200, 120),
    p,
  );
}

export function vaporwave(ctx: RoomContext) {
  const p = ctx.parent;
  const half = ctx.half;

  // Atardecer: sol con franjas y una rejilla de neón en el suelo
  const [sky, aspect] = paint(ctx.window, [
    Color3.fromRGB(60, 20, 110),
    Color3.fromRGB(255, 90, 170),
    Color3.fromRGB(255, 180, 110),
  ]);
  const sun = ellipse(sky, 0.5, 0.52, 0.5 / aspect, 0.5, new Color3(1, 1, 1));
  const sunGradient = new Instance('UIGradient');
  sunGradient.Color = new ColorSequence(
    Color3.fromRGB(255, 240, 120),
    Color3.fromRGB(255, 80, 160),
  );
  sunGradient.Rotation = 90;
  sunGradient.Parent = sun;
  [
    0.6,
    0.66,
    0.71,
  ].forEach((y, i) => {
    const stripe = new Instance('Frame');
    stripe.AnchorPoint = new Vector2(0.5, 0.5);
    stripe.Position = UDim2.fromScale(0.5, y);
    stripe.Size = UDim2.fromScale(0.6 / aspect, 0.012 * (i + 1) + 0.01);
    stripe.BackgroundColor3 = Color3.fromRGB(255, 120, 150);
    stripe.BorderSizePixel = 0;
    stripe.Parent = sky;
  });
  const ground = new Instance('Frame');
  ground.Position = UDim2.fromScale(0, 0.74);
  ground.Size = UDim2.fromScale(1, 0.26);
  ground.BackgroundColor3 = Color3.fromRGB(30, 10, 60);
  ground.BorderSizePixel = 0;
  ground.Parent = sky;
  for (let i = 0; i <= 3; i++) {
    const line = new Instance('Frame');
    line.Position = UDim2.fromScale(0, i / 4);
    line.Size = new UDim2(1, 0, 0, 2);
    line.BackgroundColor3 = Color3.fromRGB(90, 240, 255);
    line.BorderSizePixel = 0;
    line.Parent = ground;
  }
  for (let i = 1; i <= 9; i++) {
    const line = new Instance('Frame');
    line.Position = UDim2.fromScale(i / 10, 0);
    line.Size = new UDim2(0, 2, 1, 0);
    line.BackgroundColor3 = Color3.fromRGB(90, 240, 255);
    line.BorderSizePixel = 0;
    line.Parent = ground;
  }

  // Piso de ajedrez rosa y celeste encima de la alfombra
  const nu = 8;
  const nv = 12;
  const tu = (half.X * 2) / nu;
  const tv = (half.Y * 2) / nv;
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const color =
        (i + j) % 2 === 0
          ? Color3.fromRGB(255, 170, 220)
          : Color3.fromRGB(120, 220, 230);
      LowPoly.part(
        props(color, p, {
          Reflectance: 0.12,
        }),
        {
          Size: new Vector3(tu, 0.05, tv),
          CFrame: ctx.facing(
            -half.X + (i + 0.5) * tu,
            0.025,
            -half.Y + (j + 0.5) * tv,
            0,
            1,
          ),
        },
      );
    }
  }

  // Busto de mármol sobre una columna hexagonal
  const marbleColor = Color3.fromRGB(238, 234, 242);
  const marble = props(marbleColor, p, {
    Material: Enum.Material.Marble,
  });
  const base = ctx.facing(-7.6, 0, -half.Y + 2.2, 1, 1);
  LowPoly.bevelBox(
    base.mul(new CFrame(0, 0.15, 0)),
    new Vector3(2, 0.3, 2),
    0.1,
    props(marbleColor, p, {
      Material: Enum.Material.Marble,
      CanCollide: true,
    }),
  );
  LowPoly.frustum(
    base.mul(new CFrame(0, 1.9, 0)),
    6,
    0.75,
    0.75,
    3.2,
    marble,
    true,
  );
  LowPoly.bevelBox(
    base.mul(new CFrame(0, 3.65, 0)),
    new Vector3(2, 0.3, 2),
    0.1,
    marble,
  );
  LowPoly.blob(
    base.mul(new CFrame(0, 4.3, 0)),
    new Vector3(2.4, 1, 1.3),
    marble,
    {
      jitter: 0.05,
      seed: 41,
    },
  );
  LowPoly.frustum(base.mul(new CFrame(0, 4.95, 0)), 6, 0.35, 0.3, 0.6, marble);
  LowPoly.blob(
    base.mul(new CFrame(0, 5.75, 0)),
    new Vector3(1.1, 1.35, 1.2),
    marble,
    {
      jitter: 0.12,
      seed: 42,
    },
  );
  LowPoly.blob(
    base.mul(new CFrame(0, 5.7, -0.6)),
    new Vector3(0.2, 0.35, 0.3),
    marble,
    {
      detail: 'octa',
    },
  ); // nariz

  // Palmera en maceta: tronco de bloques que se inclina y hojas de dos triángulos
  const palm = ctx.facing(-6.3, 0, half.Y - 3.4, 1, -1);
  LowPoly.frustum(
    palm.mul(new CFrame(0, 0.6, 0)),
    6,
    0.8,
    1,
    1.2,
    props(Color3.fromRGB(255, 160, 190), p),
    true,
  );
  const trunk = props(Color3.fromRGB(196, 156, 124), p, {
    Material: Enum.Material.Wood,
  });
  let seg = palm.mul(new CFrame(0, 1.2, 0));
  for (let i = 1; i <= 6; i++) {
    seg = seg.mul(CFrame.Angles(0, 0, math.rad(-5))).mul(new CFrame(0, 0.5, 0));
    const w = 0.55 - i * 0.04;
    LowPoly.part(trunk, {
      Size: new Vector3(w, 1.05, w),
      CFrame: seg.mul(CFrame.Angles(0, math.rad(i * 30), 0)),
    });
    seg = seg.mul(new CFrame(0, 0.5, 0));
  }
  const crown = seg.Position;
  const leaf = props(Color3.fromRGB(90, 220, 170), p);
  for (let i = 1; i <= 7; i++) {
    const angle = (i / 7) * 2 * math.pi;
    const dir = new Vector3(math.cos(angle), 0, math.sin(angle));
    const side = dir.Cross(Vector3.yAxis).mul(0.45);
    const mid = crown.add(dir.mul(1.6)).add(Vector3.yAxis.mul(0.5));
    const tip = crown.add(dir.mul(3.1)).sub(Vector3.yAxis.mul(0.7));
    LowPoly.triangle(crown, mid.add(side), mid.sub(side), leaf);
    LowPoly.triangle(mid.add(side), tip, mid.sub(side), leaf);
  }

  // Letrero de neón en la pared divisoria
  const plate = LowPoly.part(props(Color3.fromRGB(40, 20, 60), p), {
    Size: new Vector3(7.5, 1.8, 0.15),
    CFrame: ctx.facing(-1.5, 7.6, -half.Y + 0.1, 0, 1),
  });
  const label = Furniture.sign(
    plate,
    Enum.NormalId.Front,
    Story.vaporSign,
    40,
    Color3.fromRGB(255, 120, 220),
    Enum.Font.Arcade,
  );
  label.TextScaled = true;
  const neon = label.Parent as SurfaceGui;
  neon.LightInfluence = 0; // que brille aunque el cuarto esté oscuro
  LowPoly.part(
    props(Color3.fromRGB(90, 240, 255), p, {
      Material: Enum.Material.Neon,
    }),
    {
      Size: new Vector3(6.8, 0.12, 0.12),
      CFrame: plate.CFrame.mul(new CFrame(0, -1.1, -0.1)),
    },
  );
}

export function kidcore(ctx: RoomContext) {
  const p = ctx.parent;
  const half = ctx.half;

  const [sky, aspect] = paint(ctx.window, [
    Color3.fromRGB(120, 175, 255),
    Color3.fromRGB(210, 235, 255),
  ]);
  guiCloud(sky, 0.3, 0.62, 0.3, aspect);
  guiCloud(sky, 0.78, 0.75, 0.24, aspect);
  const question = guiText(sky, Story.kidcoreWindow, Enum.Font.Arial, WHITE);
  question.TextStrokeTransparency = 0.6;

  // Estrellas de papel colgando del techo
  const colors = [
    Color3.fromRGB(255, 220, 70),
    Color3.fromRGB(255, 110, 110),
    Color3.fromRGB(110, 170, 255),
    Color3.fromRGB(130, 220, 120),
  ];
  const stars: Array<
    [
      number,
      number,
      number,
    ]
  > = [
    [
      -6,
      8.6,
      -9,
    ],
    [
      -2.5,
      9.4,
      -3.5,
    ],
    [
      -6.5,
      9,
      4.5,
    ],
    [
      -1.5,
      9.6,
      10,
    ],
    [
      0.5,
      8.4,
      -11.5,
    ],
  ];
  stars.forEach(([u, y, v], i) => {
    const idx = i + 1;
    const cf = ctx.facing(u, y, v, math.cos(idx), math.sin(idx));
    LowPoly.prism(
      LowPoly.starPoints(5, 0.8, 0.36),
      0,
      cf,
      props(colors[idx % colors.size()], p),
    );
    const stringTop = ctx.height;
    const len = stringTop - (y + 0.8);
    LowPoly.part(props(WHITE, p), {
      Size: new Vector3(0.04, len, 0.04),
      CFrame: new CFrame(ctx.at(u, y + 0.8 + len / 2, v)),
    });
  });

  // Cubos de juguete: S y O en el suelo, L encima
  const letters = Story.kidcoreBlocks;
  const blocks: Array<
    [
      number,
      number,
      number,
      Color3,
    ]
  > = [
    [
      -7.6,
      0.8,
      -8,
      Color3.fromRGB(255, 90, 90),
    ],
    [
      -5.8,
      0.8,
      -8.3,
      Color3.fromRGB(255, 210, 60),
    ],
    [
      -6.7,
      2.4,
      -8.15,
      Color3.fromRGB(80, 150, 255),
    ],
  ];
  blocks.forEach(([u, y, v, blockColor], i) => {
    const cube = LowPoly.bevelBox(
      ctx.facing(u, y, v, 0.3, 1),
      Vector3.one.mul(1.6),
      0.2,
      props(blockColor, p, {
        CanCollide: true,
      }),
    );
    Furniture.sign(
      cube,
      Enum.NormalId.Front,
      letters[i] ?? '',
      48,
      WHITE,
      Enum.Font.LuckiestGuy,
    );
  });

  rainbow(ctx.facing(-2.5, 1.2, -half.Y + 0.12, 0, 1), 6.6, p);
  duck(ctx.facing(-4.5, 0, 5, 1, -0.5), p);

  // Una puerta en el techo. No lleva a ningún lado (o sí).
  const door = ctx.facing(-5.5, ctx.height - 0.05, -0.5, 0, 1);
  LowPoly.part(props(WHITE, p), {
    Size: new Vector3(3.6, 0.1, 6.4),
    CFrame: door,
  });
  LowPoly.part(props(Color3.fromRGB(240, 120, 140), p), {
    Size: new Vector3(3, 0.1, 5.8),
    CFrame: door.mul(new CFrame(0, -0.06, 0)),
  });
  LowPoly.blob(
    door.mul(new CFrame(1.1, -0.25, -1.5)),
    Vector3.one.mul(0.3),
    props(Color3.fromRGB(250, 220, 120), p, {
      Material: Enum.Material.Metal,
    }),
    {
      detail: 'octa',
    },
  );
}

// Pasillo: ajedrez blanco y negro, nubes pintadas en las paredes, una silla mirando la pared
// del fondo y dos plantas junto a la salida que no es una salida.
export function hall(ctx: HallContext) {
  const p = ctx.parent;
  const tile = 4;
  const cols = (ctx.halfWidth * 2) / tile;
  const rows = (ctx.halfLength * 2) / tile;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const color =
        (i + j) % 2 === 0
          ? Color3.fromRGB(240, 236, 226)
          : Color3.fromRGB(44, 40, 48);
      LowPoly.part(
        props(color, p, {
          Reflectance: 0.08,
          CanCollide: true,
        }),
        {
          Name: 'HallTile',
          Size: new Vector3(tile, 0.1, tile),
          CFrame: new CFrame(
            -ctx.halfWidth + (i + 0.5) * tile,
            0.05,
            -ctx.halfLength + (j + 0.5) * tile,
          ),
        },
      );
    }
  }

  for (const sx of [
    -1,
    1,
  ]) {
    for (const z of [
      -24,
      -7.5,
      7.5,
      24,
    ]) {
      const pos = new Vector3(sx * (ctx.wallX - 0.06), 7.8, z);
      LowPoly.prism(
        LowPoly.cloudPoints(4.6, 2.2),
        0,
        CFrame.lookAt(pos, new Vector3(0, 7.8, z)),
        props(WHITE, p),
      );
    }
  }

  const farWall = -ctx.halfLength;
  Furniture.chair(
    CFrame.lookAt(
      new Vector3(-5, 0.1, farWall + 3.5),
      new Vector3(-5, 0.1, farWall - 10),
    ),
    Color3.fromRGB(232, 206, 180),
    p,
  );
  for (const sx of [
    -1,
    1,
  ]) {
    Furniture.plant(
      new CFrame(sx * 6.2, 0.1, ctx.halfLength - 2.2),
      Color3.fromRGB(255, 196, 214),
      Color3.fromRGB(110, 190, 120),
      p,
    );
  }
}

export const ROOM_THEMES: Record<RoomThemeId, (ctx: RoomContext) => void> = {
  dreamcore,
  aero,
  vaporwave,
  kidcore,
};
