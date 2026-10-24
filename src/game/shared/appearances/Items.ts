// Los objetos que se encuentran: los que se venden (Config.ITEMS), las 8 cosas de Sol
// (Config.LOST_ITEMS) y algunos más (el bulto de una muerte, el sobre del Cartero, la vela, la
// venda). Low-poly, colores de cuento. Miden ~1 stud a escala 1.
//
// build(id, cf, scale, parent) devuelve un Model anclado con la base en `cf` (apoyado en el
// suelo). Lo usan los objetos tirados y lo que sale del hoyo (server/Digging), la muerte, el
// Cartero, los consumibles, los finales, el icono del inventario (client/Hotbar) y los adornos
// del refugio (appearances/Refuge).
import * as LowPoly from 'common/shared/LowPoly';

const GOLD = Color3.fromRGB(246, 206, 110);
const SILVER = Color3.fromRGB(214, 214, 228);
const CREAM = Color3.fromRGB(252, 246, 232);
const PINK = Color3.fromRGB(255, 160, 196);

const FLAT_UP = math.rad(-90); // gira el plano XY de un prism para que mire hacia arriba

// Lápiz a escala: cada objeto escribe sus medidas a escala 1 y el lápiz las escala.
// Las posiciones salen de `at` (ya escaladas); los tamaños y radios se escalan al dibujar.
class ItemPen {
  constructor(
    private readonly base: CFrame,
    private readonly scale: number,
    private readonly parent: Instance,
  ) {}

  // Punto (x, y, z) con giro (rx, ry, rz) en radianes, relativo a la base del objeto.
  at(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): CFrame {
    const s = this.scale;
    return this.base.mul(new CFrame(x * s, y * s, z * s)).mul(CFrame.Angles(rx, ry, rz));
  }

  box(size: Vector3, cf: CFrame, color: Color3, material?: Enum.Material): Part {
    return LowPoly.part(this.props(color, material), { Size: size.mul(this.scale), CFrame: cf });
  }

  bevel(size: Vector3, cf: CFrame, bevel: number, color: Color3, material?: Enum.Material): Part {
    return LowPoly.bevelBox(cf, size.mul(this.scale), bevel * this.scale, this.props(color, material));
  }

  blob(size: Vector3, cf: CFrame, color: Color3, material?: Enum.Material, detail: 'octa' | 'ico' = 'octa') {
    LowPoly.blob(cf, size.mul(this.scale), this.props(color, material), { detail });
  }

  // Disco o cilindro de `sides` lados (eje Y local), con tapas.
  disc(cf: CFrame, sides: number, radius: number, height: number, color: Color3, material?: Enum.Material) {
    const s = this.scale;
    LowPoly.frustum(cf, sides, radius * s, radius * s, height * s, this.props(color, material), true);
  }

  // Cono truncado sin tapas.
  cone(
    cf: CFrame,
    sides: number,
    bottomRadius: number,
    topRadius: number,
    height: number,
    color: Color3,
    material?: Enum.Material,
  ) {
    const s = this.scale;
    LowPoly.frustum(cf, sides, bottomRadius * s, topRadius * s, height * s, this.props(color, material));
  }

  // Polígono plano.
  flat(points: Vector2[], cf: CFrame, color: Color3, material?: Enum.Material) {
    LowPoly.prism(
      points.map((p) => p.mul(this.scale)),
      0,
      cf,
      this.props(color, material),
    );
  }

  private props(color: Color3, material: Enum.Material = Enum.Material.SmoothPlastic): LowPoly.PartProps {
    return {
      Color: color,
      Material: material,
      Parent: this.parent,
    };
  }
}

type ItemBuilder = (pen: ItemPen) => void;

// Por id de objeto. Los ids sin modelo salen como un regalito (giftBox).
const BUILDERS: Record<string, ItemBuilder> = {
  // Comunes -----------------------------------------------------------------------------------
  Lata: (pen) => {
    const rust = Color3.fromRGB(184, 104, 82);
    const body = pen.at(0, 0.3, 0, 0, 0, math.rad(80)); // tirada de lado
    pen.disc(body, 6, 0.3, 0.8, rust, Enum.Material.Metal);
    pen.cone(body, 6, 0.32, 0.32, 0.32, Color3.fromRGB(160, 200, 240)); // etiqueta descolorida
  },
  Moneda: (pen) => {
    pen.disc(pen.at(0, 0.06, 0, 0.15, 0, 0.1), 6, 0.36, 0.1, GOLD, Enum.Material.Metal);
    pen.flat(
      LowPoly.starPoints(5, 0.18, 0.08),
      pen.at(0, 0.12, 0, FLAT_UP + 0.15, 0, 0.1),
      Color3.fromRGB(255, 236, 170),
      Enum.Material.Metal,
    );
  },
  Cuchara: (pen) => {
    pen.box(new Vector3(0.12, 0.05, 0.85), pen.at(0, 0.05, 0.3, 0, 0.4, 0), SILVER, Enum.Material.Metal);
    pen.blob(
      new Vector3(0.42, 0.12, 0.55),
      pen.at(-0.2, 0.07, -0.25, 0, 0.4, 0),
      SILVER,
      Enum.Material.Metal,
    );
  },
  Reliquia: (pen) => {
    const teal = Color3.fromRGB(110, 200, 196);
    pen.cone(pen.at(0, 0.25, 0), 5, 0.28, 0.38, 0.5, teal);
    pen.cone(pen.at(0, 0.7, 0), 5, 0.38, 0.16, 0.4, teal);
    pen.cone(pen.at(0, 0.95, 0), 5, 0.16, 0.24, 0.1, GOLD, Enum.Material.Metal);
    pen.box(new Vector3(0.6, 0.08, 0.6), pen.at(0, 0.48, 0, 0, math.rad(36), 0), GOLD, Enum.Material.Metal);
  },
  Gema: (pen) => {
    pen.blob(new Vector3(0.55, 0.85, 0.55), pen.at(0, 0.45, 0, 0, 0, 0.2), PINK, Enum.Material.Neon);
    pen.blob(
      new Vector3(0.3, 0.45, 0.3),
      pen.at(0.35, 0.25, 0.1, 0.3, 0, -0.4),
      Color3.fromRGB(200, 180, 255),
      Enum.Material.Neon,
    );
  },

  // Las 8 cosas de Sol ------------------------------------------------------------------------
  Reloj: (pen) => {
    const hands = Color3.fromRGB(40, 30, 40);
    pen.disc(pen.at(0, 0.5, 0, math.rad(90), 0, 0), 6, 0.45, 0.14, GOLD, Enum.Material.Metal); // de pie, mirando hacia -Z
    pen.flat(LowPoly.regularPolygon(6, 0.36), pen.at(0, 0.5, -0.08), CREAM);
    // Manecillas: las 3:17
    pen.box(new Vector3(0.22, 0.04, 0.02), pen.at(0.11, 0.5, -0.1), hands);
    pen.box(new Vector3(0.03, 0.28, 0.02), pen.at(0.05, 0.6, -0.1, 0, 0, math.rad(-35)), hands);
    pen.box(new Vector3(0.12, 0.14, 0.08), pen.at(0, 0.98, 0), GOLD, Enum.Material.Metal); // corona
  },
  Llave: (pen) => {
    const brass = Color3.fromRGB(226, 186, 110);
    pen.disc(pen.at(-0.4, 0.04, 0), 6, 0.22, 0.08, brass, Enum.Material.Metal);
    pen.box(new Vector3(0.7, 0.08, 0.09), pen.at(0.1, 0.04, 0), brass, Enum.Material.Metal);
    pen.box(new Vector3(0.08, 0.08, 0.2), pen.at(0.36, 0.04, 0.1), brass, Enum.Material.Metal);
    pen.box(new Vector3(0.08, 0.08, 0.14), pen.at(0.24, 0.04, 0.07), brass, Enum.Material.Metal);
  },
  Foto: (pen) => {
    const frameColor = Color3.fromRGB(200, 160, 130);
    const frame = pen.at(0, 0.45, 0, math.rad(-12), 0, 0);
    pen.bevel(new Vector3(0.9, 0.72, 0.06), frame, 0.08, frameColor, Enum.Material.Wood);
    const photo = pen.box(
      new Vector3(0.72, 0.54, 0.02),
      frame.mul(new CFrame(0, 0, -0.04)),
      Color3.fromRGB(230, 214, 186),
    );
    // Una familia: tres caras, una ya no se distingue
    const gui = new Instance('SurfaceGui');
    gui.Face = Enum.NormalId.Front;
    gui.CanvasSize = new Vector2(72, 54);
    gui.LightInfluence = 0.6;
    gui.Parent = photo;
    [0.25, 0.5, 0.75].forEach((x, index) => {
      const face = new Instance('Frame');
      face.AnchorPoint = new Vector2(0.5, 0.5);
      face.Position = UDim2.fromScale(x, 0.45);
      face.Size = UDim2.fromScale(0.18, 0.3);
      face.BackgroundColor3 = Color3.fromRGB(150, 110, 90);
      face.BorderSizePixel = 0;
      face.BackgroundTransparency = index === 1 ? 0.85 : 0.1;
      const corner = new Instance('UICorner');
      corner.CornerRadius = new UDim(0.5, 0);
      corner.Parent = face;
      face.Parent = gui;
    });
    pen.box(
      new Vector3(0.1, 0.5, 0.06),
      frame.mul(new CFrame(0, -0.15, 0.25)).mul(CFrame.Angles(math.rad(-30), 0, 0)),
      frameColor,
      Enum.Material.Wood,
    ); // pata
  },
  Anillo: (pen) => {
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * 2 * math.pi;
      pen.box(
        new Vector3(0.12, 0.08, 0.1),
        pen.at(math.cos(angle) * 0.22, 0.04, math.sin(angle) * 0.22, 0, -angle, 0),
        GOLD,
        Enum.Material.Metal,
      );
    }
    pen.blob(
      new Vector3(0.2, 0.22, 0.2),
      pen.at(0.22, 0.16, 0),
      Color3.fromRGB(220, 240, 255),
      Enum.Material.Glass,
    );
  },
  Diario: (pen) => {
    const book = pen.at(0, 0.11, 0, 0, 0.3, 0);
    pen.bevel(
      new Vector3(0.72, 0.18, 0.92),
      book.mul(CFrame.Angles(0, math.pi / 2, 0)),
      0.05,
      PINK,
      Enum.Material.Fabric,
    );
    pen.box(new Vector3(0.66, 0.14, 0.86), book.mul(new CFrame(0.04, 0, 0)), CREAM);
    pen.flat(
      LowPoly.heartPoints(0.3),
      book.mul(new CFrame(0, 0.1, 0)).mul(CFrame.Angles(FLAT_UP, 0, 0)),
      Color3.fromRGB(240, 90, 140),
    );
    pen.box(new Vector3(0.08, 0.12, 0.14), book.mul(new CFrame(0.38, 0, 0)), GOLD, Enum.Material.Metal); // candado
  },
  Brujula: (pen) => {
    pen.disc(pen.at(0, 0.07, 0), 6, 0.4, 0.14, Color3.fromRGB(150, 110, 90), Enum.Material.Wood);
    const face = pen.at(0, 0.145, 0, FLAT_UP, 0, 0);
    pen.flat(
      [new Vector2(0, 0.3), new Vector2(0.07, 0), new Vector2(-0.07, 0)],
      face,
      Color3.fromRGB(240, 80, 90),
    ); // apunta a casa
    pen.flat([new Vector2(0, -0.3), new Vector2(-0.07, 0), new Vector2(0.07, 0)], face, CREAM);
    pen.box(new Vector3(0.5, 0.01, 0.02), pen.at(0, 0.15, 0, 0, 0.7, 0), Color3.fromRGB(40, 30, 40)); // grieta
  },
  Medalla: (pen) => {
    pen.box(
      new Vector3(0.14, 0.04, 0.5),
      pen.at(-0.08, 0.02, 0.32, 0, 0.3, 0),
      Color3.fromRGB(110, 150, 240),
    );
    pen.box(new Vector3(0.14, 0.04, 0.5), pen.at(0.08, 0.02, 0.32, 0, -0.3, 0), CREAM);
    pen.flat(LowPoly.starPoints(5, 0.32, 0.14), pen.at(0, 0.03, 0, FLAT_UP, 0, 0), GOLD, Enum.Material.Metal);
  },
  Caja: (pen) => {
    pen.bevel(
      new Vector3(0.8, 0.45, 0.6),
      pen.at(0, 0.225, 0),
      0.06,
      Color3.fromRGB(196, 170, 236),
      Enum.Material.Wood,
    );
    // Tapa entreabierta: todavía suena
    const lid = pen.at(0, 0.5, 0.18, math.rad(-25), 0, 0).mul(new CFrame(0, 0, -0.18));
    pen.bevel(new Vector3(0.82, 0.08, 0.62), lid, 0.03, Color3.fromRGB(220, 196, 250), Enum.Material.Wood);
    pen.box(
      new Vector3(0.04, 0.2, 0.04),
      pen.at(0.44, 0.25, 0, 0, 0, math.rad(90)),
      GOLD,
      Enum.Material.Metal,
    ); // manivela
    pen.flat(LowPoly.heartPoints(0.2), pen.at(0, 0.25, -0.31), PINK);
  },

  // Otros objetos del loop --------------------------------------------------------------------
  Boton: (pen) => {
    pen.disc(pen.at(0, 0.05, 0, 0.1, 0, 0), 6, 0.28, 0.1, Color3.fromRGB(150, 110, 200));
    for (const x of [-0.07, 0.07]) {
      for (const z of [-0.07, 0.07]) {
        pen.box(new Vector3(0.05, 0.02, 0.05), pen.at(x, 0.11, z, 0.1, 0, 0), Color3.fromRGB(80, 50, 110));
      }
    }
  },
  Canica: (pen) => {
    pen.blob(
      Vector3.one.mul(0.45),
      pen.at(0, 0.23, 0),
      Color3.fromRGB(150, 220, 255),
      Enum.Material.Glass,
      'ico',
    );
    pen.blob(
      new Vector3(0.12, 0.3, 0.12),
      pen.at(0, 0.23, 0, 0.4, 0, 0.6),
      Color3.fromRGB(255, 120, 170),
      Enum.Material.Neon,
    );
  },
  Llavero: (pen) => {
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * 2 * math.pi;
      pen.box(
        new Vector3(0.1, 0.06, 0.16),
        pen.at(math.cos(angle) * 0.25, 0.03, math.sin(angle) * 0.25, 0, -angle, 0),
        SILVER,
        Enum.Material.Metal,
      );
    }
    pen.flat(
      LowPoly.starPoints(5, 0.22, 0.1),
      pen.at(0.4, 0.05, 0.1, FLAT_UP, 0, 0),
      Color3.fromRGB(255, 200, 90),
    );
  },
  Corona: (pen) => {
    pen.cone(pen.at(0, 0.18, 0), 6, 0.36, 0.38, 0.36, GOLD, Enum.Material.Metal);
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * 2 * math.pi;
      pen.blob(
        new Vector3(0.12, 0.28, 0.12),
        pen.at(math.cos(angle) * 0.36, 0.48, math.sin(angle) * 0.36),
        GOLD,
        Enum.Material.Metal,
      );
    }
    pen.blob(Vector3.one.mul(0.14), pen.at(0, 0.2, -0.38), PINK, Enum.Material.Neon);
  },
  Huesos: (pen) => {
    const bone = Color3.fromRGB(230, 222, 205);
    pen.box(
      new Vector3(1, 0.06, 0.8),
      pen.at(0, 0.03, 0, 0, 0.4, 0),
      Color3.fromRGB(110, 130, 170),
      Enum.Material.Fabric,
    );
    pen.box(new Vector3(0.8, 0.12, 0.14), pen.at(0.1, 0.12, 0.1, 0, -0.5, 0), bone);
    for (const x of [-0.42, 0.42]) {
      pen.blob(Vector3.one.mul(0.2), pen.at(0.1 + x * 0.88, 0.12, 0.1 - x * 0.48), bone);
    }
  },
  Plato: (pen) => {
    pen.flat(LowPoly.regularPolygon(8, 0.45), pen.at(0, 0.03, 0, FLAT_UP, 0, 0), CREAM);
  },
  // El bulto que deja una muerte: un atado de tela con un nudo arriba.
  Bulto: (pen) => {
    const knot = Color3.fromRGB(176, 150, 220);
    pen.blob(
      new Vector3(1.4, 1, 1.2),
      pen.at(0, 0.5, 0),
      Color3.fromRGB(196, 170, 236),
      Enum.Material.Fabric,
      'ico',
    );
    pen.blob(new Vector3(0.5, 0.45, 0.5), pen.at(0, 1.05, 0), knot, Enum.Material.Fabric);
    for (const sx of [-1, 1]) {
      pen.blob(
        new Vector3(0.45, 0.2, 0.25),
        pen.at(sx * 0.3, 1.15, 0, 0, 0, sx * 0.6),
        knot,
        Enum.Material.Fabric,
      );
    }
  },
  // El sobre del Cartero.
  Sobre: (pen) => {
    pen.box(new Vector3(0.9, 0.05, 0.6), pen.at(0, 0.03, 0), CREAM);
    pen.flat(
      [new Vector2(-0.45, 0.3), new Vector2(0.45, 0.3), new Vector2(0, -0.05)],
      pen.at(0, 0.07, 0, FLAT_UP, 0, 0),
      Color3.fromRGB(240, 228, 210),
    );
    pen.box(new Vector3(0.18, 0.03, 0.18), pen.at(0, 0.08, 0.05), Color3.fromRGB(220, 60, 80));
  },
  // Vela (consumible y Vigilia). La llama la pone quien la enciende.
  Vela: (pen) => {
    pen.cone(pen.at(0, 0.35, 0), 6, 0.16, 0.14, 0.7, CREAM);
    pen.disc(pen.at(0, 0.71, 0), 6, 0.14, 0.02, Color3.fromRGB(240, 230, 210));
    pen.disc(pen.at(0, 0.03, 0), 6, 0.28, 0.06, PINK);
  },
  // Venda (consumible): un rollo de tela con una cruz rosa.
  Venda: (pen) => {
    pen.disc(pen.at(0, 0.3, 0, 0, 0, math.pi / 2), 8, 0.3, 0.5, CREAM);
    pen.disc(pen.at(0.26, 0.3, 0, 0, 0, math.pi / 2), 8, 0.12, 0.02, Color3.fromRGB(230, 218, 200));
    pen.box(new Vector3(0.5, 0.06, 0.16), pen.at(0, 0.61, 0), PINK);
    pen.box(new Vector3(0.16, 0.06, 0.5), pen.at(0, 0.61, 0), PINK);
  },
  // Radio (modo difícil): distracción acústica
  Radio: (pen) => {
    pen.bevel(
      new Vector3(0.7, 0.45, 0.3),
      pen.at(0, 0.23, 0),
      0.04,
      Color3.fromRGB(70, 75, 80),
      Enum.Material.Metal,
    );
    pen.box(new Vector3(0.28, 0.28, 0.02), pen.at(-0.14, 0.23, 0.16), Color3.fromRGB(45, 45, 50));
    pen.disc(pen.at(0.14, 0.23, 0.16, math.rad(90), 0, 0), 8, 0.1, 0.02, CREAM);
    pen.disc(pen.at(0.14, 0.23, 0.18, math.rad(90), 0, 0), 6, 0.04, 0.02, GOLD, Enum.Material.Metal);
    pen.box(
      new Vector3(0.03, 0.45, 0.03),
      pen.at(0.25, 0.62, 0, 0, 0, math.rad(-15)),
      SILVER,
      Enum.Material.Metal,
    );
  },
  // Lanzable de distracción: reutiliza el aspecto de lata
  LataTiro: (pen) => {
    BUILDERS.Lata(pen);
  },
  // Piedra arrojadiza de distracción: prisma/blob facetado irregular
  Piedra: (pen) => {
    pen.blob(
      new Vector3(0.5, 0.35, 0.45),
      pen.at(0, 0.18, 0, 0.2, 0.4, 0.1),
      Color3.fromRGB(115, 110, 105),
      Enum.Material.Slate,
      'octa',
    );
    pen.blob(
      new Vector3(0.35, 0.25, 0.3),
      pen.at(0.12, 0.14, -0.08, -0.2, 0.1, 0.3),
      Color3.fromRGB(135, 128, 120),
      Enum.Material.Slate,
      'octa',
    );
  },
  // Bengala: cilindro rojo estilizado con cabezal metálico
  Bengala: (pen) => {
    pen.disc(pen.at(0, 0.35, 0), 6, 0.1, 0.7, Color3.fromRGB(215, 45, 45), Enum.Material.SmoothPlastic);
    pen.disc(pen.at(0, 0.73, 0), 6, 0.11, 0.08, SILVER, Enum.Material.Metal);
    pen.disc(pen.at(0, 0.78, 0), 6, 0.04, 0.04, Color3.fromRGB(30, 30, 30));
  },
  // Cepo: base de hierro con mandíbula dentada semicircular abierta en relieve
  Cepo: (pen) => {
    pen.disc(pen.at(0, 0.03, 0), 8, 0.45, 0.05, Color3.fromRGB(50, 50, 55), Enum.Material.Metal);
    pen.disc(pen.at(0, 0.06, 0), 8, 0.15, 0.04, Color3.fromRGB(180, 150, 60), Enum.Material.Metal);
    pen.box(
      new Vector3(0.7, 0.08, 0.1),
      pen.at(0, 0.08, 0.22, math.rad(25), 0, 0),
      SILVER,
      Enum.Material.Metal,
    );
    pen.box(
      new Vector3(0.7, 0.08, 0.1),
      pen.at(0, 0.08, -0.22, math.rad(-25), 0, 0),
      SILVER,
      Enum.Material.Metal,
    );
  },
};

// Si un id no tiene modelo: un regalito envuelto.
const giftBox: ItemBuilder = (pen) => {
  pen.bevel(new Vector3(0.7, 0.6, 0.7), pen.at(0, 0.3, 0), 0.06, Color3.fromRGB(170, 220, 250));
  pen.box(new Vector3(0.72, 0.62, 0.14), pen.at(0, 0.3, 0), PINK);
};

export function build(id: string, cf: CFrame, scale: number, parent?: Instance): Model {
  const model = new Instance('Model');
  model.Name = `Item_${id}`;
  const builder = BUILDERS[id] ?? giftBox;
  builder(new ItemPen(cf, scale, model));
  model.WorldPivot = cf;
  model.Parent = parent;
  return model;
}
