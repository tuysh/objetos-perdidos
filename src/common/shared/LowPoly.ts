// Primitivas low-poly hechas solo con Parts (nada de assets ni EditableMesh):
//   triangle  un triángulo cualquiera = dos WedgeParts        slab  triángulo con grosor (suelo)
//   blob      sólido facetado (octaedro o icosaedro deformado): almohadas, nubes, cabezas
//   prism     polígono 2D extruido (o plano si depth = 0): corazones, estrellas, nubes de pared
//   frustum   cono truncado de n lados: lámparas, macetas, columnas
//   band      prisma de n lados sin tapas, una tabla por cara (más barato que un frustum)
//   bevelBox  caja con las 4 aristas del eje Z biseladas: muebles gruesos
//
// `props` se copia a cada Part (Color, Material, Parent, CanCollide…). Por defecto todo es
// decorado: anclado, sin colisión, sin consultas ni toques.
// Para algo que se mueve con física (una herramienta, una criatura), constrúyelo anclado en su
// sitio dentro de un contenedor y luego llama a attach(contenedor, base).

export type PartProps = Partial<WritableInstanceProperties<Part>>;

const TRIANGLE_THICKNESS = 0.08;
const DEFAULTS: PartProps = {
  Anchored: true,
  CanCollide: false,
  CanQuery: false,
  CanTouch: false,
  Material: Enum.Material.SmoothPlastic,
  TopSurface: Enum.SurfaceType.Smooth,
  BottomSurface: Enum.SurfaceType.Smooth,
};

function applyProps(instance: Instance, props: object) {
  for (const [key, value] of pairs(props)) {
    if (key !== 'Parent') {
      (instance as unknown as Record<string, unknown>)[key as string] = value;
    }
  }
}

function makePart(
  className: 'Part' | 'WedgePart',
  props: PartProps,
  extra?: PartProps,
): BasePart {
  const part = new Instance(className);
  applyProps(part, DEFAULTS);
  applyProps(part, props);
  if (extra) {
    applyProps(part, extra);
  }
  part.Parent = extra?.Parent ?? props.Parent; // al final: más barato
  return part;
}

export function part(props: PartProps, extra?: PartProps): Part {
  return makePart('Part', props, extra) as Part;
}

// Triángulo a-b-c con dos WedgeParts (el método clásico de EgoMoose): se parte por la altura
// sobre el lado más largo. Los triángulos degenerados se ignoran. Con `up`, el grosor va todo
// hacia el lado contrario (una losa que se pisa).
function wedges(
  a: Vector3,
  b: Vector3,
  c: Vector3,
  props: PartProps,
  thickness: number,
  up?: Vector3,
) {
  let ab = b.sub(a);
  let ac = c.sub(a);
  let bc = c.sub(b);
  const abLength = ab.Dot(ab);
  const acLength = ac.Dot(ac);
  const bcLength = bc.Dot(bc);
  if (abLength > acLength && abLength > bcLength) {
    [c, a] = [
      a,
      c,
    ];
  } else if (acLength > bcLength && acLength > abLength) {
    [a, b] = [
      b,
      a,
    ];
  }
  ab = b.sub(a);
  ac = c.sub(a);
  bc = c.sub(b);
  const normal = ac.Cross(ab);
  if (normal.Magnitude < 1e-6) {
    return;
  }
  const right = normal.Unit;
  const vertical = bc.Cross(right).Unit;
  const back = bc.Unit;
  const height = math.abs(ab.Dot(vertical));
  let shift = Vector3.zero;
  if (up) {
    shift = (right.Dot(up) >= 0 ? right.mul(-1) : right).mul(thickness / 2);
  }

  makePart('WedgePart', props, {
    Size: new Vector3(thickness, height, math.abs(ab.Dot(back))),
    CFrame: CFrame.fromMatrix(
      a.add(b).div(2).add(shift),
      right,
      vertical,
      back,
    ),
  });
  makePart('WedgePart', props, {
    Size: new Vector3(thickness, height, math.abs(ac.Dot(back))),
    CFrame: CFrame.fromMatrix(
      a.add(c).div(2).add(shift),
      right.mul(-1),
      vertical,
      back.mul(-1),
    ),
  });
}

export function triangle(a: Vector3, b: Vector3, c: Vector3, props: PartProps) {
  wedges(a, b, c, props, TRIANGLE_THICKNESS);
}

// Triángulo con grosor hacia abajo (contra `up`, +Y por defecto): suelo que se puede pisar.
export function slab(
  a: Vector3,
  b: Vector3,
  c: Vector3,
  thickness: number,
  props: PartProps,
  up = Vector3.yAxis,
) {
  wedges(a, b, c, props, thickness, up);
}

// Malla: vértices locales + caras (tres índices desde 0), colocada en `cf`.
export function mesh(
  vertices: Vector3[],
  faces: Array<
    [
      number,
      number,
      number,
    ]
  >,
  cf: CFrame,
  props: PartProps,
) {
  for (const [i, j, k] of faces) {
    triangle(
      cf.mul(vertices[i]),
      cf.mul(vertices[j]),
      cf.mul(vertices[k]),
      props,
    );
  }
}

const PHI = (1 + math.sqrt(5)) / 2;
const ICOSAHEDRON_VERTICES = [
  [
    -1,
    PHI,
    0,
  ],
  [
    1,
    PHI,
    0,
  ],
  [
    -1,
    -PHI,
    0,
  ],
  [
    1,
    -PHI,
    0,
  ],
  [
    0,
    -1,
    PHI,
  ],
  [
    0,
    1,
    PHI,
  ],
  [
    0,
    -1,
    -PHI,
  ],
  [
    0,
    1,
    -PHI,
  ],
  [
    PHI,
    0,
    -1,
  ],
  [
    PHI,
    0,
    1,
  ],
  [
    -PHI,
    0,
    -1,
  ],
  [
    -PHI,
    0,
    1,
  ],
].map(([x, y, z]) => {
  return new Vector3(x, y, z).Unit;
});
const ICOSAHEDRON_FACES: Array<
  [
    number,
    number,
    number,
  ]
> = [
  [
    0,
    11,
    5,
  ],
  [
    0,
    5,
    1,
  ],
  [
    0,
    1,
    7,
  ],
  [
    0,
    7,
    10,
  ],
  [
    0,
    10,
    11,
  ],
  [
    1,
    5,
    9,
  ],
  [
    5,
    11,
    4,
  ],
  [
    11,
    10,
    2,
  ],
  [
    10,
    7,
    6,
  ],
  [
    7,
    1,
    8,
  ],
  [
    3,
    9,
    4,
  ],
  [
    3,
    4,
    2,
  ],
  [
    3,
    2,
    6,
  ],
  [
    3,
    6,
    8,
  ],
  [
    3,
    8,
    9,
  ],
  [
    4,
    9,
    5,
  ],
  [
    2,
    4,
    11,
  ],
  [
    6,
    2,
    10,
  ],
  [
    8,
    6,
    7,
  ],
  [
    9,
    8,
    1,
  ],
];
const OCTAHEDRON_VERTICES = [
  Vector3.xAxis,
  Vector3.xAxis.mul(-1),
  Vector3.yAxis,
  Vector3.yAxis.mul(-1),
  Vector3.zAxis,
  Vector3.zAxis.mul(-1),
];
const OCTAHEDRON_FACES: Array<
  [
    number,
    number,
    number,
  ]
> = [
  [
    2,
    0,
    4,
  ],
  [
    2,
    4,
    1,
  ],
  [
    2,
    1,
    5,
  ],
  [
    2,
    5,
    0,
  ],
  [
    3,
    4,
    0,
  ],
  [
    3,
    1,
    4,
  ],
  [
    3,
    5,
    1,
  ],
  [
    3,
    0,
    5,
  ],
];

export interface BlobOptions {
  detail?: 'octa' | 'ico'; // 8 caras (piezas chicas) o 20 (por defecto)
  jitter?: number; // deformación de cada vértice, 0..1 (0 = sólido perfecto)
  seed?: number; // misma semilla = misma forma
}

// Sólido facetado que cabe en una caja `size`, centrado en `cf`.
export function blob(
  cf: CFrame,
  size: Vector3,
  props: PartProps,
  options: BlobOptions = {},
) {
  const octahedron = options.detail === 'octa';
  const base = octahedron ? OCTAHEDRON_VERTICES : ICOSAHEDRON_VERTICES;
  const faces = octahedron ? OCTAHEDRON_FACES : ICOSAHEDRON_FACES;
  const random = new Random(options.seed ?? 1);
  const jitter = options.jitter ?? 0;
  const vertices = base.map((v) => {
    return v.mul(size.div(2)).mul(1 + (random.NextNumber() * 2 - 1) * jitter);
  });
  mesh(vertices, faces, cf, props);
}

// Polígono en el plano XY local de `cf`, extruido `depth` en Z (0 = una sola cara, plano). Se
// triangula en abanico desde el centroide: vale para formas "estrelladas" (estrella, corazón,
// nube), no para cualquier polígono cóncavo.
export function prism(
  points: Vector2[],
  depth: number,
  cf: CFrame,
  props: PartProps,
) {
  let center = Vector2.zero;
  for (const p of points) {
    center = center.add(p);
  }
  center = center.div(points.size());
  const count = points.size();
  const at = (p: Vector2, z: number) => {
    return cf.mul(new Vector3(p.X, p.Y, z));
  };
  const faces =
    depth > 0
      ? [
          depth / 2,
          -depth / 2,
        ]
      : [
          0,
        ];
  for (const z of faces) {
    for (let i = 0; i < count; i++) {
      triangle(
        at(center, z),
        at(points[i], z),
        at(points[(i + 1) % count], z),
        props,
      );
    }
  }
  if (depth > 0) {
    const [front, backZ] = faces;
    for (let i = 0; i < count; i++) {
      const p = points[i];
      const q = points[(i + 1) % count];
      triangle(at(p, front), at(q, front), at(q, backZ), props);
      triangle(at(p, front), at(q, backZ), at(p, backZ), props);
    }
  }
}

// Cono truncado de `sides` lados, de alto `height`, centrado en `cf` (eje Y local).
export function frustum(
  cf: CFrame,
  sides: number,
  bottomRadius: number,
  topRadius: number,
  height: number,
  props: PartProps,
  caps = false,
) {
  const ring = (radius: number, y: number) => {
    const points: Vector3[] = [];
    for (let i = 0; i < sides; i++) {
      const angle = (i / sides) * 2 * math.pi;
      points.push(
        cf.mul(
          new Vector3(math.cos(angle) * radius, y, math.sin(angle) * radius),
        ),
      );
    }
    return points;
  };
  const bottom = ring(bottomRadius, -height / 2);
  const top = ring(topRadius, height / 2);
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    triangle(bottom[i], bottom[j], top[j], props);
    triangle(bottom[i], top[j], top[i], props);
  }
  if (caps) {
    for (const [ringPoints, y] of [
      [
        bottom,
        -height / 2,
      ],
      [
        top,
        height / 2,
      ],
    ] as const) {
      const center = cf.mul(new Vector3(0, y, 0));
      for (let i = 0; i < sides; i++) {
        triangle(center, ringPoints[i], ringPoints[(i + 1) % sides], props);
      }
    }
  }
}

// Prisma recto de `sides` lados, sin tapas, con una tabla por cara: `sides` Parts en vez de las
// 4 cuñas por cara de un frustum. Las caras coinciden con las de frustum (con 6 lados, una cara
// mira justo a -Z: ahí van caras, estampados, ventanas). El grosor va hacia adentro.
export function band(
  cf: CFrame,
  sides: number,
  radius: number,
  height: number,
  props: PartProps,
  thickness = 0.08,
) {
  const apothem = radius * math.cos(math.pi / sides);
  const width = 2 * radius * math.sin(math.pi / sides);
  for (let i = 0; i < sides; i++) {
    const angle = ((i + 0.5) / sides) * 2 * math.pi;
    const out = new Vector3(math.cos(angle), 0, math.sin(angle));
    const center = out.mul(apothem - thickness / 2);
    makePart('Part', props, {
      Size: new Vector3(width, height, thickness),
      CFrame: cf.mul(CFrame.lookAt(center, center.add(out))),
    });
  }
}

// Caja con las cuatro aristas paralelas al eje Z local biseladas `bevel`. Son 6 Parts: dos cajas
// en cruz y un cuadrado girado 45° en cada esquina (su diagonal es el bisel). Devuelve la caja
// ancha, por si hay que pegarle un SurfaceGui en Front.
export function bevelBox(
  cf: CFrame,
  size: Vector3,
  bevel: number,
  props: PartProps,
): Part {
  const b = math.min(bevel, size.X / 2 - 0.01, size.Y / 2 - 0.01);
  const wide = part(props, {
    Size: new Vector3(size.X, size.Y - 2 * b, size.Z),
    CFrame: cf,
  });
  part(props, {
    Size: new Vector3(size.X - 2 * b, size.Y, size.Z),
    CFrame: cf,
  });
  const side = b * math.sqrt(2);
  for (const sx of [
    -1,
    1,
  ]) {
    for (const sy of [
      -1,
      1,
    ]) {
      const corner = cf
        .mul(new CFrame(sx * (size.X / 2 - b), sy * (size.Y / 2 - b), 0))
        .mul(CFrame.Angles(0, 0, math.pi / 4));
      part(props, {
        Size: new Vector3(side, side, size.Z),
        CFrame: corner,
      });
    }
  }
  return wide;
}

// Suelda a `base` todas las Parts dentro de `container` (tal como están colocadas) y las suelta:
// desancladas, sin masa ni colisión. Así una pieza low-poly sigue a la Part que la mueve.
export function attach(container: Instance, base: BasePart) {
  for (const descendant of container.GetDescendants()) {
    if (descendant.IsA('BasePart') && descendant !== base) {
      const weld = new Instance('WeldConstraint');
      weld.Part0 = base;
      weld.Part1 = descendant;
      weld.Parent = descendant;
      descendant.Anchored = false;
      descendant.Massless = true;
      descendant.CanCollide = false;
    }
  }
}

// Formas 2D para prism --------------------------------------------------------------------

export function starPoints(
  spikes: number,
  outerRadius: number,
  innerRadius: number,
): Vector2[] {
  const points: Vector2[] = [];
  for (let i = 0; i < spikes * 2; i++) {
    const angle = math.pi / 2 + (i / (spikes * 2)) * 2 * math.pi;
    const radius = i % 2 === 0 ? outerRadius : innerRadius;
    points.push(
      new Vector2(math.cos(angle) * radius, math.sin(angle) * radius),
    );
  }
  return points;
}

const HEART = [
  [
    0,
    -1,
  ],
  [
    0.6,
    -0.4,
  ],
  [
    0.95,
    0.1,
  ],
  [
    0.95,
    0.5,
  ],
  [
    0.7,
    0.85,
  ],
  [
    0.35,
    0.9,
  ],
  [
    0,
    0.6,
  ],
  [
    -0.35,
    0.9,
  ],
  [
    -0.7,
    0.85,
  ],
  [
    -0.95,
    0.5,
  ],
  [
    -0.95,
    0.1,
  ],
  [
    -0.6,
    -0.4,
  ],
];
export function heartPoints(size: number): Vector2[] {
  return HEART.map(([x, y]) => {
    return new Vector2(x, y).mul(size / 2);
  });
}

// Contorno de nube: un óvalo con 6 bultos y la base más plana.
export function cloudPoints(width: number, height: number): Vector2[] {
  const points: Vector2[] = [];
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * 2 * math.pi;
    const bump = 1 + 0.18 * math.abs(math.sin(angle * 3));
    let y = ((math.sin(angle) * height) / 2) * bump;
    if (y < 0) {
      y *= 0.45;
    }
    points.push(new Vector2(((math.cos(angle) * width) / 2) * bump, y));
  }
  return points;
}

// Polígono regular de `sides` lados (hexágonos de ojos, platos, tapetes). `rotation` en radianes.
export function regularPolygon(
  sides: number,
  radius: number,
  rotation = 0,
): Vector2[] {
  const points: Vector2[] = [];
  for (let i = 0; i < sides; i++) {
    const angle = (i / sides) * 2 * math.pi + rotation;
    points.push(new Vector2(math.cos(angle), math.sin(angle)).mul(radius));
  }
  return points;
}
