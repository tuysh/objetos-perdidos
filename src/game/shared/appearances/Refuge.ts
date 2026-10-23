// El campamento (refugio): suelo, fogata, troncos, tiendas de campaña, las tres estaciones
// (tienda, tablero del mapa, contenedor de venta), la mesa de Sol (nota, álbum, bote,
// teléfono, platos), el reloj y las partes que se compran (docs/diseno-loop.md, sección 8):
// postes rotos, Cerca, Puerta, Luces fluorescentes, Paredes amarillas, Alarma y Refuerzo.
//
// Solo modelos: los prompts, etiquetas, niveles y parpadeos están en server/World (y los platos
// de la Mesa para tres, en su evento). Cada función recibe un CFrame en el SUELO; su LookVector
// es el frente (hacia el jugador). Las estaciones devuelven una Part invisible del tamaño del
// puesto, para el prompt y la etiqueta.
import * as LowPoly from 'common/shared/LowPoly';
import { Fonts } from 'common/shared/Theme';
import * as Items from 'game/shared/appearances/Items';
import { WorldCopy } from 'game/shared/story/WorldCopy';

const Copy = WorldCopy.refuge;

const WOOD = Color3.fromRGB(196, 150, 116);
const DARK_WOOD = Color3.fromRGB(150, 108, 84);
const CREAM = Color3.fromRGB(252, 246, 236);
const PINK = Color3.fromRGB(255, 170, 200);
const MINT = Color3.fromRGB(170, 230, 210);
const LAVENDER = Color3.fromRGB(206, 196, 240);
const BUTTER = Color3.fromRGB(255, 222, 130);
const INK = Color3.fromRGB(60, 44, 56);
const ROSE = Color3.fromRGB(230, 90, 140);
const METAL = Color3.fromRGB(110, 104, 130);
const SILVERWARE = Color3.fromRGB(214, 214, 228);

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

// Part invisible que envuelve un puesto (prompt + etiqueta flotante).
function anchor(
  name: string,
  size: Vector3,
  cf: CFrame,
  parent: Instance,
): Part {
  return LowPoly.part(
    {
      Name: name,
      Transparency: 1,
      Parent: parent,
    },
    {
      Size: size,
      CFrame: cf.mul(new CFrame(0, size.Y / 2, 0)),
    },
  );
}

// Letrero: un texto que llena la cara de enfrente de `target`.
function signText(
  target: BasePart,
  text: string,
  color: Color3,
  font: Font,
): TextLabel {
  const gui = new Instance('SurfaceGui');
  gui.Face = Enum.NormalId.Front;
  gui.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud;
  gui.PixelsPerStud = 40;
  gui.LightInfluence = 0.4;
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

// Suelo y alrededores ----------------------------------------------------------------------

// Tarima de 12 lados, apenas sobre el terreno.
export function floor(center: Vector3, radius: number, parent: Instance) {
  const top = new CFrame(center.add(new Vector3(0, 0.2, 0)));
  LowPoly.frustum(
    top,
    12,
    radius,
    radius,
    0.4,
    props(
      Color3.fromRGB(226, 206, 178),
      parent,
      Enum.Material.WoodPlanks,
      true,
    ),
    true,
  );
}

// Tapete hexagonal con una estrella: marca dónde aparece la gente.
export function rug(cf: CFrame, radius: number, parent: Instance) {
  const up = cf
    .mul(new CFrame(0, 0.45, 0))
    .mul(CFrame.Angles(math.rad(-90), 0, 0));
  LowPoly.prism(
    LowPoly.regularPolygon(6, radius),
    0,
    up,
    props(PINK, parent, Enum.Material.Fabric),
  );
  LowPoly.prism(
    LowPoly.starPoints(5, radius * 0.55, radius * 0.24),
    0,
    up.mul(new CFrame(0, 0, 0.05)),
    props(CREAM, parent, Enum.Material.Fabric),
  );
}

const FLAMES = [
  {
    radius: 0.75,
    height: 2.4,
    color: Color3.fromRGB(255, 150, 90),
  },
  {
    radius: 0.5,
    height: 1.8,
    color: Color3.fromRGB(255, 120, 170),
  },
  {
    radius: 0.32,
    height: 1.3,
    color: Color3.fromRGB(255, 236, 140),
  },
];

// Fogata: piedras, leña en tipi y tres llamas de neón. Devuelve su luz (World la hace titilar).
export function campfire(cf: CFrame, parent: Instance): PointLight {
  const stone = props(
    Color3.fromRGB(196, 186, 206),
    parent,
    Enum.Material.Slate,
  );
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * 2 * math.pi;
    const at = cf
      .mul(new CFrame(math.cos(angle) * 1.7, 0.25, math.sin(angle) * 1.7))
      .mul(CFrame.Angles(0, -angle, 0));
    LowPoly.blob(at, new Vector3(0.9, 0.55, 0.7), stone, {
      detail: 'octa',
      jitter: 0.2,
      seed: i,
    });
  }
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * 2 * math.pi;
    const firewood = cf
      .mul(CFrame.Angles(0, angle, 0))
      .mul(new CFrame(0.6, 1.2, 0))
      .mul(CFrame.Angles(0, 0, math.rad(55)));
    LowPoly.frustum(
      firewood,
      5,
      0.22,
      0.18,
      2.4,
      props(DARK_WOOD, parent, Enum.Material.Wood),
      true,
    );
  }
  FLAMES.forEach((flame, index) => {
    const at = cf
      .mul(new CFrame(0, 0.45 + flame.height / 2, 0))
      .mul(CFrame.Angles(0, (index + 1) * 0.7, 0));
    LowPoly.frustum(
      at,
      5,
      flame.radius,
      0,
      flame.height,
      props(flame.color, parent, Enum.Material.Neon),
    );
  });
  const core = LowPoly.part(
    {
      Name: 'FireLight',
      Transparency: 1,
      Parent: parent,
    },
    {
      Size: Vector3.one,
      CFrame: cf.mul(new CFrame(0, 1.6, 0)),
    },
  );
  const light = new Instance('PointLight');
  light.Color = Color3.fromRGB(255, 176, 130);
  light.Range = 24;
  light.Brightness = 1.6;
  light.Parent = core;
  const sparks = new Instance('ParticleEmitter');
  sparks.Color = new ColorSequence(
    Color3.fromRGB(255, 190, 140),
    Color3.fromRGB(255, 130, 190),
  );
  sparks.LightEmission = 1;
  sparks.Size = new NumberSequence(0.18, 0);
  sparks.Lifetime = new NumberRange(1, 1.8);
  sparks.Rate = 6;
  sparks.Speed = new NumberRange(2, 4);
  sparks.SpreadAngle = new Vector2(15, 15);
  sparks.Parent = core;
  return light;
}

// Tronco para sentarse (eje a lo largo de X local).
export function log(cf: CFrame, length: number, parent: Instance) {
  const lying = cf
    .mul(new CFrame(0, 0.55, 0))
    .mul(CFrame.Angles(0, 0, math.rad(90)));
  LowPoly.frustum(
    lying,
    6,
    0.55,
    0.5,
    length,
    props(WOOD, parent, Enum.Material.Wood, true),
    true,
  );
  for (const sx of [
    -1,
    1,
  ]) {
    // los anillos claros de cada punta
    const cap = cf
      .mul(new CFrame(sx * (length / 2 + 0.05), 0.55, 0))
      .mul(CFrame.Angles(0, math.rad(90), 0));
    LowPoly.prism(
      LowPoly.regularPolygon(6, 0.4),
      0,
      cap,
      props(Color3.fromRGB(240, 210, 170), parent, Enum.Material.Wood),
    );
  }
}

// Tienda de campaña: un prisma triangular con la entrada abierta y un banderín.
export function tent(cf: CFrame, color: Color3, parent: Instance) {
  const halfWidth = 2.6;
  const height = 4;
  const halfDepth = 3.2;
  const at = (x: number, y: number, z: number) => {
    return cf.mul(new Vector3(x, y, z));
  };
  const cloth = props(color, parent, Enum.Material.Fabric, true);
  const frontLeft = at(-halfWidth, 0, -halfDepth);
  const frontRight = at(halfWidth, 0, -halfDepth);
  const backLeft = at(-halfWidth, 0, halfDepth);
  const backRight = at(halfWidth, 0, halfDepth);
  const ridgeFront = at(0, height, -halfDepth);
  const ridgeBack = at(0, height, halfDepth);
  LowPoly.triangle(frontLeft, ridgeFront, ridgeBack, cloth);
  LowPoly.triangle(frontLeft, ridgeBack, backLeft, cloth);
  LowPoly.triangle(frontRight, ridgeFront, ridgeBack, cloth);
  LowPoly.triangle(frontRight, ridgeBack, backRight, cloth);
  LowPoly.triangle(backLeft, backRight, ridgeBack, cloth);
  // Entrada: interior oscuro y dos solapas recogidas hacia afuera
  LowPoly.triangle(
    at(-0.9, 0, -halfDepth + 0.1),
    at(0.9, 0, -halfDepth + 0.1),
    at(0, height * 0.8, -halfDepth + 0.1),
    props(INK, parent),
  );
  const flap = props(
    color.Lerp(new Color3(1, 1, 1), 0.35),
    parent,
    Enum.Material.Fabric,
  );
  LowPoly.triangle(frontLeft, ridgeFront, at(-1, 0, -halfDepth - 0.5), flap);
  LowPoly.triangle(frontRight, ridgeFront, at(1, 0, -halfDepth - 0.5), flap);
  // Banderín
  box(
    new Vector3(0.1, 1.4, 0.1),
    cf.mul(new CFrame(0, height + 0.6, -halfDepth)),
    props(DARK_WOOD, parent),
  );
  LowPoly.triangle(
    at(0, height + 1.25, -halfDepth),
    at(0, height + 0.75, -halfDepth),
    at(0.9, height + 1, -halfDepth),
    props(PINK, parent),
  );
}

// Estaciones -------------------------------------------------------------------------------

// Puesto de mercado con toldo a rayas rosa y blanco, mostrador menta y cosas a la venta.
export function shop(cf: CFrame, parent: Instance): BasePart {
  LowPoly.bevelBox(
    cf.mul(new CFrame(0, 1.6, 0)),
    new Vector3(10, 3.2, 2.6),
    0.35,
    props(MINT, parent, undefined, true),
  );
  LowPoly.bevelBox(
    cf.mul(new CFrame(0, 3.35, 0)),
    new Vector3(10.6, 0.3, 3),
    0.1,
    props(CREAM, parent, Enum.Material.Wood, true),
  );
  for (const x of [
    -3,
    0,
    3,
  ]) {
    // estrellitas en el frente del mostrador
    LowPoly.prism(
      LowPoly.starPoints(5, 0.55, 0.24),
      0,
      cf.mul(new CFrame(x, 1.8, -1.32)),
      props(BUTTER, parent),
    );
  }
  for (const x of [
    -5.15,
    5.15,
  ]) {
    for (const z of [
      -1.25,
      1.25,
    ]) {
      box(
        new Vector3(0.35, 7.2, 0.35),
        cf.mul(new CFrame(x, 3.6, z)),
        props(CREAM, parent, Enum.Material.Wood, true),
      );
    }
  }

  // Toldo: franjas inclinadas hacia el frente, con un borde de picos que alterna colores
  for (let i = 0; i < 8; i++) {
    const stripeProps = props(
      i % 2 === 0 ? PINK : CREAM,
      parent,
      Enum.Material.Fabric,
    );
    const stripe = cf
      .mul(new CFrame(-5.6 + 0.7 + i * 1.4, 7.1, -0.3))
      .mul(CFrame.Angles(math.rad(-14), 0, 0));
    box(new Vector3(1.4, 0.15, 4), stripe, stripeProps);
    LowPoly.triangle(
      stripe.mul(new Vector3(-0.7, 0, -2)),
      stripe.mul(new Vector3(0.7, 0, -2)),
      stripe.mul(new Vector3(0, -0.7, -2)),
      stripeProps,
    );
  }

  const sign = box(
    new Vector3(5, 1.3, 0.15),
    cf.mul(new CFrame(0, 8.2, 0.9)),
    props(CREAM, parent, Enum.Material.Wood),
  );
  signText(sign, Copy.shopSign, ROSE, Fonts.title);
  const smallSign = box(
    new Vector3(3, 0.5, 0.06),
    cf.mul(new CFrame(0, 2.75, -1.33)),
    props(CREAM, parent),
  );
  signText(smallSign, Copy.shopSignSmall, INK, Fonts.hand);

  // Mercancía sobre el mostrador
  [
    'Gema',
    'Reliquia',
    'Moneda',
    'Lata',
    'Cuchara',
  ].forEach((id, index) => {
    Items.build(
      id,
      cf
        .mul(new CFrame(-4 + index * 2, 3.5, -0.2))
        .mul(CFrame.Angles(0, (index + 1) * 0.8, 0)),
      1.2,
      parent,
    );
  });
  LowPoly.blob(
    cf.mul(new CFrame(4.4, 3.75, 0.6)),
    new Vector3(0.6, 0.5, 0.6),
    props(Color3.fromRGB(246, 206, 110), parent, Enum.Material.Metal),
    {
      detail: 'octa',
    },
  ); // timbre

  return anchor('Shop', new Vector3(11.5, 9, 3.5), cf, parent);
}

// El mapa dibujado del tablero: el refugio, caminos, equis y la casa lejana en una esquina.
function drawMap(paper: BasePart) {
  const gui = new Instance('SurfaceGui');
  gui.Face = Enum.NormalId.Front;
  gui.CanvasSize = new Vector2(300, 195);
  gui.LightInfluence = 0.5;
  gui.Parent = paper;
  const mark = (
    text: string,
    x: number,
    y: number,
    size: number,
    color: Color3,
    rotation = 0,
  ) => {
    const label = new Instance('TextLabel');
    label.AnchorPoint = new Vector2(0.5, 0.5);
    label.Position = UDim2.fromScale(x, y);
    label.Size = UDim2.fromOffset(size * 10, size);
    label.BackgroundTransparency = 1;
    label.Text = text;
    label.TextSize = size;
    label.TextColor3 = color;
    label.Font = Enum.Font.PermanentMarker;
    label.Rotation = rotation;
    label.Parent = gui;
  };
  // El refugio: un círculo rosa
  const camp = new Instance('Frame');
  camp.AnchorPoint = new Vector2(0.5, 0.5);
  camp.Position = UDim2.fromScale(0.5, 0.55);
  camp.Size = UDim2.fromOffset(34, 34);
  camp.BackgroundTransparency = 1;
  const corner = new Instance('UICorner');
  corner.CornerRadius = new UDim(0.5, 0);
  corner.Parent = camp;
  const stroke = new Instance('UIStroke');
  stroke.Color = ROSE;
  stroke.Thickness = 3;
  stroke.Parent = camp;
  camp.Parent = gui;
  mark(Copy.mapHere, 0.5, 0.75, 16, ROSE);
  for (const [x, y] of [
    [
      0.18,
      0.3,
    ],
    [
      0.8,
      0.28,
    ],
    [
      0.3,
      0.82,
    ],
    [
      0.84,
      0.74,
    ],
  ]) {
    mark('X', x, y, 22, Color3.fromRGB(200, 60, 70));
  }
  mark('- - - - -', 0.33, 0.42, 14, INK, -25);
  mark('- - - - -', 0.67, 0.4, 14, INK, 20);
  mark(Copy.mapUnknown, 0.82, 0.1, 18, INK, 8);
  // La casa lejana: un techo (cuadro girado) sobre un cuerpo; no hay símbolo de casa en las fuentes de consola
  for (const [width, height, offsetY, rotation] of [
    [
      15,
      15,
      -4,
      45,
    ],
    [
      18,
      12,
      5,
      0,
    ],
  ]) {
    const shape = new Instance('Frame');
    shape.AnchorPoint = new Vector2(0.5, 0.5);
    shape.Position = new UDim2(0.92, 0, 0.12, offsetY);
    shape.Size = UDim2.fromOffset(width, height);
    shape.Rotation = rotation;
    shape.BackgroundColor3 = INK;
    shape.BorderSizePixel = 0;
    shape.Parent = gui;
  }
}

// Tablero de corcho bajo un tejadito, con un mapa dibujado, chinchetas e hilo rojo.
export function mapBoard(cf: CFrame, parent: Instance): BasePart {
  const wood = props(WOOD, parent, Enum.Material.Wood, true);
  for (const x of [
    -4.7,
    4.7,
  ]) {
    LowPoly.bevelBox(
      cf.mul(new CFrame(x, 4, 0)),
      new Vector3(0.45, 8, 0.45),
      0.1,
      wood,
    );
  }
  LowPoly.bevelBox(
    cf.mul(new CFrame(0, 4.6, 0)),
    new Vector3(9.8, 6, 0.4),
    0.3,
    wood,
  );
  box(
    new Vector3(9, 5.2, 0.1),
    cf.mul(new CFrame(0, 4.6, -0.22)),
    props(Color3.fromRGB(214, 172, 124), parent, Enum.Material.Cardboard),
  );
  for (const sx of [
    -1,
    1,
  ]) {
    // tejadito
    box(
      new Vector3(5.8, 0.25, 1.4),
      cf
        .mul(new CFrame(sx * 2.6, 8.6, 0))
        .mul(CFrame.Angles(0, 0, sx * math.rad(-20))),
      props(PINK, parent),
    );
  }

  const paper = box(
    new Vector3(6, 3.9, 0.04),
    cf.mul(new CFrame(-0.7, 4.6, -0.29)).mul(CFrame.Angles(0, 0, math.rad(2))),
    props(CREAM, parent),
  );
  drawMap(paper);

  // Chinchetas en las esquinas del papel e hilo rojo entre dos de ellas
  const pinSpots = [
    [
      -3.5,
      6.3,
    ],
    [
      2.1,
      6.4,
    ],
    [
      -3.4,
      2.9,
    ],
    [
      2.2,
      2.8,
    ],
  ];
  const pins = pinSpots.map(([x, y], index) => {
    const at = cf.mul(new CFrame(x, y, -0.38));
    const color =
      index % 2 === 1
        ? Color3.fromRGB(110, 170, 255)
        : Color3.fromRGB(240, 80, 100);
    LowPoly.blob(at, Vector3.one.mul(0.3), props(color, parent), {
      detail: 'octa',
    });
    return at.Position;
  });
  const thread = (from: Vector3, to: Vector3) => {
    box(
      new Vector3(0.04, 0.04, to.sub(from).Magnitude),
      CFrame.lookAt(from.add(to).div(2), to),
      props(Color3.fromRGB(220, 40, 60), parent),
    );
  };
  thread(pins[0], pins[3]);
  thread(pins[1], pins[2]);
  // Dos notitas al lado
  box(
    new Vector3(1.4, 1.4, 0.04),
    cf.mul(new CFrame(3.5, 5.6, -0.29)).mul(CFrame.Angles(0, 0, math.rad(-6))),
    props(Color3.fromRGB(255, 214, 230), parent),
  );
  box(
    new Vector3(1.4, 1.2, 0.04),
    cf.mul(new CFrame(3.4, 3.7, -0.29)).mul(CFrame.Angles(0, 0, math.rad(5))),
    props(Color3.fromRGB(200, 230, 255), parent),
  );

  return anchor('MapBoard', new Vector3(10.5, 9, 1.6), cf, parent);
}

// Caja amarilla de OBJETOS PERDIDOS con ranura en la tapa, banderita y cosas al lado.
export function sellBin(cf: CFrame, parent: Instance): BasePart {
  LowPoly.bevelBox(
    cf.mul(new CFrame(0, 1.5, 0)),
    new Vector3(4.4, 3, 3.6),
    0.4,
    props(BUTTER, parent, undefined, true),
  );
  const lid = cf
    .mul(new CFrame(0, 3.2, 0))
    .mul(CFrame.Angles(math.rad(-8), 0, 0));
  LowPoly.bevelBox(
    lid,
    new Vector3(4.7, 0.3, 3.9),
    0.1,
    props(LAVENDER, parent, undefined, true),
  );
  box(
    new Vector3(2.4, 0.1, 0.5),
    lid.mul(new CFrame(0, 0.16, -0.3)),
    props(INK, parent),
  ); // ranura
  const plate = box(
    new Vector3(3.4, 1.2, 0.1),
    cf.mul(new CFrame(0, 1.95, -1.84)),
    props(CREAM, parent),
  );
  signText(plate, Copy.sellSign, ROSE, Fonts.title);
  LowPoly.prism(
    LowPoly.heartPoints(0.6),
    0,
    cf.mul(new CFrame(0, 0.85, -1.83)),
    props(PINK, parent),
  );

  // Banderita "se compran"
  box(
    new Vector3(0.18, 4.8, 0.18),
    cf.mul(new CFrame(2.6, 2.4, -0.8)),
    props(CREAM, parent, Enum.Material.Wood),
  );
  const flag = box(
    new Vector3(1.8, 0.8, 0.06),
    cf.mul(new CFrame(3.5, 4.3, -0.8)),
    props(PINK, parent),
  );
  signText(flag, Copy.sellFlag, CREAM, Fonts.hand);

  // Cosas que alguien dejó al lado, sin vender
  Items.build('Lata', cf.mul(new CFrame(-2.9, 0, -1.2)), 1.3, parent);
  Items.build(
    'Caja',
    cf.mul(new CFrame(-2.7, 0, 0.6)).mul(CFrame.Angles(0, 0.6, 0)),
    1.2,
    parent,
  );

  return anchor('SellBin', new Vector3(5, 4, 4.2), cf, parent);
}

// Estructura por nivel ---------------------------------------------------------------------
// Para los tramos del anillo, `cf` es tangente: Z local a lo largo del anillo, X hacia el centro.
// Para las entradas (Puerta), `cf` mira hacia el centro: X local a lo ancho del hueco.

// Nivel 0: un poste roto, astillado arriba.
export function brokenPost(cf: CFrame, height: number, parent: Instance) {
  const wood = props(
    Color3.fromRGB(150, 124, 104),
    parent,
    Enum.Material.Wood,
    true,
  );
  LowPoly.frustum(
    cf.mul(new CFrame(0, height / 2, 0)),
    4,
    0.32,
    0.26,
    height,
    wood,
    true,
  );
  LowPoly.frustum(
    cf.mul(new CFrame(0.08, height + 0.25, 0)).mul(CFrame.Angles(0, 0, 0.3)),
    4,
    0.24,
    0,
    0.6,
    wood,
  );
}

// Cerca: tramo de estacas blancas con punta, un poste y dos travesaños.
export function fence(cf: CFrame, length: number, parent: Instance) {
  const white = props(CREAM, parent, Enum.Material.Wood, true);
  box(
    new Vector3(0.5, 4, 0.5),
    cf.mul(new CFrame(0, 2, 0)),
    props(PINK, parent, Enum.Material.Wood, true),
  );
  for (const y of [
    1.3,
    2.7,
  ]) {
    box(new Vector3(0.2, 0.35, length), cf.mul(new CFrame(0.3, y, 0)), white);
  }
  for (const z of [
    -length * 0.375,
    -length * 0.125,
    length * 0.125,
    length * 0.375,
  ]) {
    box(new Vector3(0.16, 2.8, 0.55), cf.mul(new CFrame(0.42, 1.4, z)), white);
    box(
      new Vector3(0.16, 0.39, 0.39),
      cf.mul(new CFrame(0.42, 2.8, z)).mul(CFrame.Angles(math.rad(45), 0, 0)),
      white,
    ); // punta
  }
}

// Paredes: tramo de pared de oficina con zócalo, moldura y cornisa. Con `window`, una ventana
// al centro (la oficina amarilla "con ventanas"). `color` = papel tapiz (cosmético).
export function wall(
  cf: CFrame,
  length: number,
  height: number,
  parent: Instance,
  window = false,
  color = Color3.fromRGB(226, 214, 150),
) {
  const wallpaper = props(color, parent, Enum.Material.SmoothPlastic, true);
  if (window && length > 3) {
    const windowWidth = 2.2;
    const bottom = 3.6;
    const top = 6.2;
    const middle = (bottom + top) / 2;
    box(
      new Vector3(1, bottom, length),
      cf.mul(new CFrame(0, bottom / 2, 0)),
      wallpaper,
    );
    box(
      new Vector3(1, height - top, length),
      cf.mul(new CFrame(0, (top + height) / 2, 0)),
      wallpaper,
    );
    const side = (length - windowWidth) / 2;
    for (const sz of [
      -1,
      1,
    ]) {
      box(
        new Vector3(1, top - bottom, side),
        cf.mul(new CFrame(0, middle, sz * (windowWidth / 2 + side / 2))),
        wallpaper,
      );
    }
    const glass = {
      ...props(
        Color3.fromRGB(190, 220, 245),
        parent,
        Enum.Material.Glass,
        true,
      ),
      Transparency: 0.5,
    };
    box(
      new Vector3(0.15, top - bottom, windowWidth),
      cf.mul(new CFrame(0, middle, 0)),
      glass,
    );
    box(
      new Vector3(1.15, 0.2, windowWidth + 0.3),
      cf.mul(new CFrame(0, bottom, 0)),
      props(CREAM, parent),
    ); // alféizar
    box(
      new Vector3(1.15, 0.12, windowWidth),
      cf.mul(new CFrame(0, middle, 0)),
      props(CREAM, parent),
    ); // travesaño
  } else {
    box(
      new Vector3(1, height, length),
      cf.mul(new CFrame(0, height / 2, 0)),
      wallpaper,
    );
  }
  box(
    new Vector3(1.2, 0.6, length),
    cf.mul(new CFrame(0, 0.3, 0)),
    props(CREAM, parent),
  ); // zócalo
  box(
    new Vector3(1.1, 0.25, length),
    cf.mul(new CFrame(0, 3.3, 0)),
    props(Color3.fromRGB(200, 186, 120), parent),
  ); // moldura
  box(
    new Vector3(1.2, 0.4, length),
    cf.mul(new CFrame(0, height - 0.2, 0)),
    props(CREAM, parent),
  ); // cornisa
}

// Refuerzo: una cruz de metal clavada sobre el tramo (cerca o pared).
export function brace(
  cf: CFrame,
  length: number,
  height: number,
  parent: Instance,
) {
  const metal = props(
    Color3.fromRGB(150, 146, 170),
    parent,
    Enum.Material.DiamondPlate,
    true,
  );
  const diagonal = math.sqrt(length * length + height * height);
  const angle = math.atan2(height, length);
  for (const sign of [
    -1,
    1,
  ]) {
    box(
      new Vector3(0.2, 0.35, diagonal * 0.95),
      cf
        .mul(new CFrame(0.65, height / 2, 0))
        .mul(CFrame.Angles(sign * angle, 0, 0)),
      metal,
    );
  }
}

// Puerta en una entrada del anillo. `kind`: "gate" (portón de estacas para la cerca) o
// "door" (marco con puerta entreabierta: para las paredes, o sola, sin pared, si no hay nada).
export function entrance(
  cf: CFrame,
  width: number,
  kind: 'gate' | 'door',
  parent: Instance,
) {
  const white = props(CREAM, parent, Enum.Material.Wood, true);
  if (kind === 'gate') {
    for (const sx of [
      -1,
      1,
    ]) {
      box(
        new Vector3(0.5, 4.4, 0.5),
        cf.mul(new CFrame((sx * width) / 2, 2.2, 0)),
        props(PINK, parent, Enum.Material.Wood, true),
      );
      // Hoja del portón, abierta hacia dentro como una bisagra
      const leaf = cf
        .mul(new CFrame((sx * width) / 2, 0, 0))
        .mul(CFrame.Angles(0, sx * math.rad(-35), 0))
        .mul(new CFrame((-sx * width) / 4, 0, 0));
      for (const y of [
        1.1,
        2.5,
      ]) {
        box(
          new Vector3(width / 2 - 0.2, 0.3, 0.16),
          leaf.mul(new CFrame(0, y, 0)),
          white,
        );
      }
      for (let k = -1; k <= 1; k++) {
        box(
          new Vector3(0.4, 2.8, 0.14),
          leaf.mul(new CFrame((k * width) / 7, 1.5, 0)),
          white,
        );
      }
    }
    return;
  }
  const doorHeight = 7.4;
  for (const sx of [
    -1,
    1,
  ]) {
    box(
      new Vector3(0.5, doorHeight, 0.6),
      cf.mul(new CFrame(sx * (width / 2 + 0.25), doorHeight / 2, 0)),
      white,
    );
  }
  box(
    new Vector3(width + 1, 0.5, 0.6),
    cf.mul(new CFrame(0, doorHeight + 0.25, 0)),
    white,
  );
  const hinge = cf
    .mul(new CFrame(-width / 2, 0, 0))
    .mul(CFrame.Angles(0, math.rad(55), 0));
  const door = box(
    new Vector3(width, doorHeight - 0.2, 0.25),
    hinge.mul(new CFrame(width / 2, doorHeight / 2, 0)),
    props(Color3.fromRGB(240, 200, 214), parent, Enum.Material.Wood, true),
  );
  LowPoly.blob(
    door.CFrame.mul(new CFrame(width / 2 - 0.5, -0.2, -0.2)),
    Vector3.one.mul(0.3),
    props(BUTTER, parent, Enum.Material.Metal),
    {
      detail: 'octa',
    },
  ); // pomo
}

// Alarma: una sirena rosa sobre un poste. Devuelve la sirena (World la hace destellar).
export function alarm(cf: CFrame, parent: Instance): BasePart {
  const metal = props(METAL, parent, Enum.Material.Metal, true);
  box(new Vector3(0.35, 7, 0.35), cf.mul(new CFrame(0, 3.5, 0)), metal);
  box(new Vector3(1.4, 0.8, 1), cf.mul(new CFrame(0, 7.2, 0)), metal);
  const siren = LowPoly.part(
    props(Color3.fromRGB(255, 90, 120), parent, Enum.Material.Neon),
    {
      Name: 'Siren',
      Size: new Vector3(0.9, 0.9, 0.9),
      CFrame: cf
        .mul(new CFrame(0, 8, 0))
        .mul(CFrame.Angles(math.rad(45), 0, math.rad(45))),
    },
  );
  LowPoly.frustum(
    cf.mul(new CFrame(0, 7.9, 0)),
    6,
    0.7,
    0.15,
    0.9,
    props(Color3.fromRGB(255, 140, 160), parent, Enum.Material.Glass),
  );
  return siren;
}

// Restos de una parte rota: tablas tiradas donde estaba.
export function debris(cf: CFrame, parent: Instance) {
  const wood = props(Color3.fromRGB(170, 140, 116), parent, Enum.Material.Wood);
  for (let i = 1; i <= 3; i++) {
    box(
      new Vector3(0.3, 0.2, 2.2 + i * 0.4),
      cf
        .mul(new CFrame((i - 2) * 0.8, 0.1 + i * 0.05, 0))
        .mul(CFrame.Angles(0, i * 0.9, math.rad(8 * i))),
      wood,
    );
  }
}

// Una parte robada tirada en el campo: un portón caído (Puerta) o una lámpara acostada (Luces).
// Devuelve su Part invisible "Stolen_<kind>".
export function stolenPart(
  kind: string,
  cf: CFrame,
  parent: Instance,
): BasePart {
  if (kind === 'Luces') {
    box(
      new Vector3(0.4, 0.4, 7),
      cf.mul(new CFrame(0, 0.3, 0)),
      props(METAL, parent, Enum.Material.Metal),
    );
    box(
      new Vector3(0.6, 0.25, 2.4),
      cf.mul(new CFrame(0, 0.45, 3.3)),
      props(Color3.fromRGB(230, 240, 255), parent, Enum.Material.Neon),
    );
  } else {
    const white = props(CREAM, parent, Enum.Material.Wood);
    for (let k = -2; k <= 2; k++) {
      box(
        new Vector3(0.45, 0.16, 3),
        cf
          .mul(new CFrame(k * 0.7, 0.12, 0))
          .mul(CFrame.Angles(0, 0, math.rad(3 * k))),
        white,
      );
    }
    box(new Vector3(3.6, 0.2, 0.35), cf.mul(new CFrame(0, 0.26, 0.8)), white);
    box(new Vector3(3.6, 0.2, 0.35), cf.mul(new CFrame(0, 0.26, -0.8)), white);
  }
  return anchor(`Stolen_${kind}`, new Vector3(5, 3, 7), cf, parent);
}

// La mesa de Sol: la Part invisible (prompts de entregar, álbum, donar) y dónde va cada cosa.
export interface SolTable {
  anchor: BasePart;
  note: CFrame;
  album: CFrame;
  pot: CFrame;
  phone: CFrame;
  plates: CFrame[];
  lightSwitch: CFrame;
}

// Mesa de Sol: larga, con mantel a cuadros, y el poste del interruptor al lado.
export function solTable(cf: CFrame, parent: Instance): SolTable {
  const wood = props(WOOD, parent, Enum.Material.Wood, true);
  const top = 2.5;
  LowPoly.bevelBox(
    cf.mul(new CFrame(0, top - 0.15, 0)).mul(CFrame.Angles(0, math.pi / 2, 0)),
    new Vector3(3, 0.3, 6.4),
    0.1,
    wood,
  );
  for (const x of [
    -2.8,
    2.8,
  ]) {
    for (const z of [
      -1.1,
      1.1,
    ]) {
      box(
        new Vector3(0.3, top - 0.3, 0.3),
        cf.mul(new CFrame(x, (top - 0.3) / 2, z)),
        wood,
      );
    }
  }
  // Mantel a cuadros rosa y blanco (picnic de sueño)
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 3; j++) {
      const square = props(
        (i + j) % 2 === 0 ? PINK : CREAM,
        parent,
        Enum.Material.Fabric,
      );
      box(
        new Vector3(1.05, 0.04, 0.98),
        cf.mul(new CFrame(-2.625 + i * 1.05, top + 0.02, -0.98 + j * 0.98)),
        square,
      );
    }
  }
  const surface = cf.mul(new CFrame(0, top + 0.04, 0));
  // Interruptor de las luces del refugio en una tablita al lado
  box(new Vector3(0.3, 3.4, 0.3), cf.mul(new CFrame(3.8, 1.7, 0)), wood);
  return {
    anchor: anchor('SolTable', new Vector3(7, 4, 3.6), cf, parent),
    note: surface.mul(new CFrame(-1.6, 0, 0.2)),
    album: surface.mul(new CFrame(0.2, 0, 0.3)),
    pot: surface.mul(new CFrame(2.4, 0, -0.5)),
    phone: surface.mul(new CFrame(2.2, 0, 0.7)),
    plates: [
      surface.mul(new CFrame(-2.2, 0, -0.7)),
      surface.mul(new CFrame(-0.6, 0, -0.75)),
      surface.mul(new CFrame(1, 0, -0.7)),
    ],
    lightSwitch: cf.mul(new CFrame(3.8, 3.5, 0)),
  };
}

// Álbum de fragmentos: un libro gordo rosa con un corazón. Devuelve el libro.
export function album(cf: CFrame, parent: Instance): BasePart {
  const turned = CFrame.Angles(0, 0.3, 0);
  const book = LowPoly.bevelBox(
    cf.mul(new CFrame(0, 0.2, 0)).mul(turned),
    new Vector3(1.4, 0.4, 1.8),
    0.08,
    props(Color3.fromRGB(255, 150, 190), parent, Enum.Material.Fabric),
  );
  box(
    new Vector3(1.3, 0.32, 1.7),
    cf.mul(new CFrame(0.06, 0.2, 0)).mul(turned),
    props(CREAM, parent),
  ); // páginas
  LowPoly.prism(
    LowPoly.heartPoints(0.5),
    0,
    cf.mul(new CFrame(0, 0.42, 0)).mul(CFrame.Angles(math.rad(-90), 0.3, 0)),
    props(Color3.fromRGB(255, 90, 140), parent),
  );
  return book;
}

// Bote del refugio: un frasco de vidrio con monedas. Devuelve su Part invisible "Pot".
export function pot(cf: CFrame, parent: Instance): BasePart {
  const glass = {
    ...props(Color3.fromRGB(210, 240, 255), parent, Enum.Material.Glass),
    Transparency: 0.5,
  };
  LowPoly.frustum(
    cf.mul(new CFrame(0, 0.45, 0)),
    6,
    0.4,
    0.35,
    0.9,
    glass,
    true,
  );
  for (let i = 1; i <= 4; i++) {
    const coin = new CFrame(
      ((i % 2) - 0.5) * 0.25,
      0.08 + i * 0.07,
      (math.floor(i / 3) - 0.5) * 0.2,
    );
    Items.build(
      'Moneda',
      cf.mul(coin).mul(CFrame.Angles(0, i, 0)),
      0.5,
      parent,
    );
  }
  box(
    new Vector3(0.6, 0.12, 0.6),
    cf.mul(new CFrame(0, 0.95, 0)),
    props(PINK, parent),
  ); // tapa
  return anchor('Pot', new Vector3(1, 1.2, 1), cf, parent);
}

// Teléfono de disco (Llamada de las 3:17). Devuelve la base: ahí suena y ahí está el prompt.
export function phone(cf: CFrame, parent: Instance): BasePart {
  const red = props(Color3.fromRGB(230, 90, 110), parent);
  const base = LowPoly.bevelBox(
    cf.mul(new CFrame(0, 0.2, 0)),
    new Vector3(0.9, 0.4, 0.8),
    0.1,
    red,
  );
  LowPoly.frustum(
    cf.mul(new CFrame(0, 0.42, 0.05)),
    8,
    0.3,
    0.3,
    0.05,
    props(CREAM, parent),
    true,
  ); // disco
  for (const x of [
    -0.4,
    0.4,
  ]) {
    LowPoly.blob(
      cf.mul(new CFrame(x, 0.55, -0.15)),
      new Vector3(0.3, 0.22, 0.3),
      red,
      {
        detail: 'octa',
      },
    );
  }
  box(new Vector3(0.8, 0.12, 0.14), cf.mul(new CFrame(0, 0.62, -0.15)), red); // auricular
  return base;
}

// Un plato con cubiertos (Mesa para tres). Devuelve su Part invisible "Plate" (para el prompt).
export function plate(cf: CFrame, parent: Instance): BasePart {
  LowPoly.prism(
    LowPoly.regularPolygon(8, 0.5),
    0,
    cf.mul(new CFrame(0, 0.04, 0)).mul(CFrame.Angles(math.rad(-90), 0, 0)),
    props(CREAM, parent),
  );
  for (const x of [
    -0.65,
    0.65,
  ]) {
    box(
      new Vector3(0.08, 0.03, 0.6),
      cf.mul(new CFrame(x, 0.03, 0)),
      props(SILVERWARE, parent, Enum.Material.Metal),
    );
  }
  return anchor('Plate', new Vector3(1.2, 0.4, 1.2), cf, parent);
}

// Interruptor de pared. Devuelve la tecla (cambia de color con las luces).
export function lightSwitch(cf: CFrame, parent: Instance): BasePart {
  box(new Vector3(0.6, 0.9, 0.12), cf, props(CREAM, parent));
  return box(
    new Vector3(0.22, 0.4, 0.15),
    cf.mul(new CFrame(0, 0, -0.05)),
    props(Color3.fromRGB(255, 230, 140), parent, Enum.Material.Neon),
  );
}

// Reloj del refugio sobre un poste: la noche va de 21:00 a 6:00. Devuelve el texto de la hora.
export function clock(cf: CFrame, parent: Instance): TextLabel {
  box(
    new Vector3(0.4, 6.5, 0.4),
    cf.mul(new CFrame(0, 3.25, 0)),
    props(DARK_WOOD, parent, Enum.Material.Wood, true),
  );
  const face = cf
    .mul(new CFrame(0, 7.4, 0))
    .mul(CFrame.Angles(math.rad(90), 0, 0));
  LowPoly.frustum(face, 12, 1.5, 1.5, 0.4, props(PINK, parent), true);
  const screen = box(
    new Vector3(2.2, 1, 0.05),
    cf.mul(new CFrame(0, 7.4, -0.23)),
    props(CREAM, parent),
  );
  return signText(screen, '7:00', INK, Fonts.pixel);
}

// Luces fluorescentes: poste con brazo y un tubo blanco que zumba. Devuelve el tubo y su luz
// (World los hace parpadear y los apaga con el interruptor).
export function lamp(
  cf: CFrame,
  parent: Instance,
): {
  bulb: BasePart;
  light: PointLight;
} {
  const metal = props(METAL, parent, Enum.Material.Metal, true);
  box(new Vector3(0.9, 0.5, 0.9), cf.mul(new CFrame(0, 0.25, 0)), metal);
  LowPoly.frustum(cf.mul(new CFrame(0, 4.7, 0)), 4, 0.22, 0.15, 8.4, metal);
  box(new Vector3(0.25, 0.25, 2.4), cf.mul(new CFrame(0, 8.9, -1.1)), metal); // brazo
  box(
    new Vector3(1.1, 0.35, 2.8),
    cf.mul(new CFrame(0, 8.7, -2.2)),
    props(Color3.fromRGB(230, 226, 236), parent, Enum.Material.Metal),
  );
  const bulb = LowPoly.part(
    props(Color3.fromRGB(235, 245, 255), parent, Enum.Material.Neon),
    {
      Name: 'Bulb',
      Size: new Vector3(0.5, 0.2, 2.5),
      CFrame: cf.mul(new CFrame(0, 8.45, -2.2)),
    },
  );
  const light = new Instance('PointLight');
  light.Color = Color3.fromRGB(235, 245, 255);
  light.Range = 30;
  light.Brightness = 1.4;
  light.Parent = bulb;
  return {
    bulb,
    light,
  };
}
