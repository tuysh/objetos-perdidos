// El hijo de Sol y la Luna (docs/lore.md y docs/direccion-arte.md, sección 4). Lo usan
// server/Creature (la criatura de la noche), server/Npcs (cuando se lleva a un NPC) y
// client/Hallucination (la silueta).
// Casi el doble de alto que una persona, flaco, jorobado, con brazos que arrastran los dedos por
// el suelo. Lleva una de las caras de Sol (una máscara de porcelana con rayos) que le quedó chica;
// debajo cuelga una mandíbula negra con dientes de leche. Un babero rosa roto con un solecito,
// medialunas plateadas en la espalda (es hijo de la Luna) y lágrimas negras bajo los ojos.
//
// Es un esqueleto de common/shared/Rig (atributo Rig = "son"): el Animator lo hace cojear, correr
// a cuatro patas, quedarse mirando con el cuello torcido y dar tirones, en cada cliente. Huesos:
//   Hips · Spine · Chest · Neck · Head · Jaw · ShoulderL/R · ElbowL/R · WristL/R · HipL/R · KneeL/R · AnkleL/R
// Las partes "Eye" son de neón: el cliente las enrojece en la Luna roja.
//
// silent = noche silenciosa: todo negro (también la máscara), sin humo ni luz.
// create() no le pone Humanoid ni lo mete en el mundo: eso lo hace quien lo llama.
import * as LowPoly from 'common/shared/LowPoly';
import * as Rig from 'common/shared/Rig';

// El Humanoid flota con este HipHeight: la raíz (2 de alto) queda a 3 studs del suelo.
export const HIP_HEIGHT = 2;

const SKIN = Color3.fromRGB(24, 18, 32);
const KNOB = Color3.fromRGB(46, 34, 58);
const PORCELAIN = Color3.fromRGB(240, 234, 222);
const RAYS = Color3.fromRGB(232, 206, 128);
const MOON = Color3.fromRGB(206, 204, 236);
const BIB = Color3.fromRGB(246, 170, 196);
const TEETH = Color3.fromRGB(250, 246, 236);
const GUM = Color3.fromRGB(90, 8, 18);
const BLACK = new Color3(0, 0, 0);

// Giro en X, en grados (los huesos se doblan casi siempre así).
function pitch(degrees: number): CFrame {
  return CFrame.Angles(math.rad(degrees), 0, 0);
}

function props(
  color: Color3,
  parent: Instance,
  material: Enum.Material = Enum.Material.SmoothPlastic,
): LowPoly.PartProps {
  return {
    Color: color,
    Material: material,
    Parent: parent,
  };
}

// Media luna hecha de cuadriláteros (el abanico de LowPoly.prism no sirve: es cóncava).
function crescent(cf: CFrame, radius: number, crescentProps: LowPoly.PartProps) {
  const outer: Vector3[] = [];
  const inner: Vector3[] = [];
  for (let i = 0; i <= 5; i++) {
    const angle = math.rad(-110 + i * 44);
    outer.push(cf.mul(new Vector3(math.cos(angle) * radius, math.sin(angle) * radius, 0)));
    inner.push(
      cf.mul(
        new Vector3(math.cos(angle) * radius * 0.72 + radius * 0.32, math.sin(angle) * radius * 0.72, 0),
      ),
    );
  }
  for (let i = 0; i < 5; i++) {
    LowPoly.triangle(outer[i], outer[i + 1], inner[i + 1], crescentProps);
    LowPoly.triangle(outer[i], inner[i + 1], inner[i], crescentProps);
  }
}

// Arma el cuerpo hueso por hueso. `silent` = noche silenciosa: todo negro, sin adornos ni efectos.
class CreatureBuilder {
  readonly model: Model;
  private readonly root: Part;
  private readonly skin: Color3;
  private readonly knob: Color3;

  constructor(
    position: Vector3,
    private readonly silent: boolean,
  ) {
    this.model = new Instance('Model');
    this.model.Name = 'Criatura';
    this.model.SetAttribute('Rig', 'son');

    this.root = new Instance('Part');
    this.root.Name = 'HumanoidRootPart';
    this.root.Size = new Vector3(2, 2, 1);
    this.root.Transparency = 1;
    this.root.CanCollide = true;
    this.root.CFrame = new CFrame(position.add(new Vector3(0, HIP_HEIGHT + 1, 0)));
    this.root.Parent = this.model;
    this.model.PrimaryPart = this.root;

    this.skin = silent ? BLACK : SKIN;
    this.knob = silent ? Color3.fromRGB(10, 10, 10) : KNOB;
  }

  build(): Model {
    const { hips, spine, chest } = this.buildTorso();
    const head = this.buildNeckAndHead(chest);
    this.buildJaw(head);
    for (const side of ['L', 'R'] as const) {
      this.buildArm(chest, side);
      this.buildLeg(hips, side);
    }
    if (!this.silent) {
      this.addSmokeLightAndOutline(spine, head);
    }
    return this.model;
  }

  // Un hueso con su forma: `draw(cf, look)` dibuja en el CFrame del hueso; -Y va a lo largo.
  private bone(
    name: string,
    parent: BasePart,
    offset: CFrame,
    draw: (cf: CFrame, look: Model) => void,
  ): Part {
    return Rig.addDressedBone(this.model, name, parent, offset, draw);
  }

  // Hueso largo: un tronco de 4 lados que se afina y una rodilla abultada en la articulación.
  private drawLimb(cf: CFrame, length: number, thickRadius: number, thinRadius: number, look: Instance) {
    LowPoly.frustum(
      cf.mul(new CFrame(0, -length / 2, 0)),
      4,
      thinRadius,
      thickRadius,
      length,
      props(this.skin, look),
    );
    LowPoly.blob(cf, Vector3.one.mul(thickRadius * 2.4), props(this.knob, look), {
      detail: 'octa',
      jitter: 0.2,
      seed: math.floor(length * 10),
    });
  }

  // ---------- Tronco ----------

  // Cadera, espalda jorobada con costillas y pecho ancho (con el babero y las medialunas).
  private buildTorso() {
    const hips = this.bone('Hips', this.root, new CFrame(0, 0.6, 0.2), (cf, look) => {
      LowPoly.bevelBox(cf, new Vector3(1.4, 0.8, 0.9), 0.25, props(this.skin, look));
    });
    const spine = this.bone('Spine', hips, new CFrame(0, 0.3, 0).mul(pitch(-20)), (cf, look) => {
      const hunch = cf.mul(new CFrame(0, 1.2, 0)).mul(CFrame.Angles(0, math.rad(36), 0));
      LowPoly.frustum(hunch, 5, 0.62, 0.78, 2.4, props(this.skin, look), true);
      for (let i = 1; i <= 4; i++) {
        LowPoly.part(props(this.knob, look), {
          Size: new Vector3(1.5, 0.1, 0.25),
          CFrame: cf.mul(new CFrame(0, 0.6 + i * 0.4, -0.55)).mul(pitch(-15)),
        });
      }
    });
    const chest = this.bone('Chest', spine, new CFrame(0, 2.4, 0).mul(pitch(-30)), (cf, look) => {
      const ribcage = cf.mul(new CFrame(0, 0.75, 0)).mul(CFrame.Angles(0, math.rad(36), 0));
      LowPoly.frustum(ribcage, 5, 0.82, 0.62, 1.6, props(this.skin, look), true);
      LowPoly.bevelBox(
        cf.mul(new CFrame(0, 1.4, 0)),
        new Vector3(2.9, 0.5, 0.8),
        0.2,
        props(this.skin, look),
      );
      if (!this.silent) {
        this.drawBib(cf, look);
        this.drawBackMoons(cf, look);
      }
    });
    return { hips, spine, chest };
  }

  // Babero rosa, roto abajo, con un solecito.
  private drawBib(chest: CFrame, look: Model) {
    const outline = [
      new Vector2(-0.75, 0.45),
      new Vector2(0.75, 0.45),
      new Vector2(0.55, -0.25),
      new Vector2(0.25, -0.45),
      new Vector2(0, -0.3),
      new Vector2(-0.3, -0.55),
      new Vector2(-0.6, -0.2),
    ];
    const front = chest.mul(new CFrame(0, 1.05, -0.78)).mul(CFrame.Angles(math.rad(12), math.pi, 0));
    LowPoly.prism(outline, 0, front, props(BIB, look, Enum.Material.Fabric));
    LowPoly.prism(
      LowPoly.starPoints(8, 0.18, 0.1),
      0,
      front.mul(new CFrame(0.1, 0.05, -0.03)),
      props(RAYS, look),
    );
  }

  // Tres medialunas plateadas en la espalda, cada una más chica.
  private drawBackMoons(chest: CFrame, look: Model) {
    for (let i = 0; i <= 2; i++) {
      const at = chest
        .mul(new CFrame(0, 0.2 + i * 0.55, 0.62 + i * 0.05))
        .mul(CFrame.Angles(math.rad(-10), 0, math.rad(90)));
      crescent(at, 0.32 - i * 0.05, props(MOON, look, Enum.Material.Glass));
    }
  }

  // ---------- Cabeza ----------

  // Cuello largo y la cabeza: un bulbo oscuro con la cara de Sol, demasiado chica.
  private buildNeckAndHead(chest: Part): Part {
    const neck = this.bone('Neck', chest, new CFrame(0, 1.55, -0.1).mul(pitch(-25)), (cf, look) => {
      this.drawLimb(cf.mul(pitch(180)), 1.3, 0.22, 0.18, look);
    });
    return this.bone('Head', neck, new CFrame(0, 1.3, 0).mul(pitch(75)), (cf, look) => {
      LowPoly.blob(cf.mul(new CFrame(0, 0.3, 0.15)), new Vector3(2.1, 2.4, 2.2), props(this.skin, look), {
        jitter: 0.12,
        seed: 17,
      });
      const face = cf.mul(new CFrame(0, 0.25, -1.0));
      this.drawMask(face, look);
      this.drawEyesAndTears(face, look);
      // Sonrisita pintada
      LowPoly.part(props(Color3.fromRGB(60, 30, 40), look), {
        Size: new Vector3(0.16, 0.03, 0.03),
        CFrame: face.mul(new CFrame(0, -0.22, -0.06)),
      });
    });
  }

  // La máscara: un hexágono de porcelana con diez rayos de sol.
  private drawMask(face: CFrame, look: Model) {
    const maskColor = this.silent ? Color3.fromRGB(14, 14, 14) : PORCELAIN;
    LowPoly.prism(
      LowPoly.starPoints(6, 0.5, 0.45),
      0.08,
      face.mul(CFrame.Angles(0, 0, math.rad(30))),
      props(maskColor, look),
    );
    if (this.silent) {
      return;
    }
    for (let i = 0; i <= 9; i++) {
      const angle = (i / 10) * math.pi * 2;
      const direction = new Vector2(math.cos(angle), math.sin(angle));
      const base = direction.mul(0.5);
      const tip = direction.mul(0.78);
      const halfWidth = new Vector2(-direction.Y, direction.X).mul(0.09);
      LowPoly.triangle(
        face.mul(new Vector3(base.X + halfWidth.X, base.Y + halfWidth.Y, 0.02)),
        face.mul(new Vector3(base.X - halfWidth.X, base.Y - halfWidth.Y, 0.02)),
        face.mul(new Vector3(tip.X, tip.Y, 0.02)),
        props(RAYS, look),
      );
    }
  }

  // Dos huecos con un puntito que brilla (las partes "Eye") y lágrimas negras que bajan.
  private drawEyesAndTears(face: CFrame, look: Model) {
    for (const side of [-1, 1]) {
      LowPoly.part(props(BLACK, look), {
        Size: new Vector3(0.18, 0.22, 0.04),
        CFrame: face.mul(new CFrame(side * 0.18, 0.08, -0.06)),
      });
      LowPoly.part(props(this.silent ? BLACK : new Color3(1, 1, 1), look, Enum.Material.Neon), {
        Name: 'Eye',
        Size: new Vector3(0.05, 0.05, 0.02),
        CFrame: face.mul(new CFrame(side * 0.18, 0.1, -0.09)),
      });
      if (!this.silent) {
        LowPoly.part(props(Color3.fromRGB(16, 12, 24), look), {
          Size: new Vector3(0.05, 0.42, 0.03),
          CFrame: face.mul(new CFrame(side * 0.18, -0.2, -0.07)).mul(CFrame.Angles(0, 0, math.rad(side * 6))),
        });
      }
    }
  }

  // Mandíbula negra que cuelga, con encía roja y cuatro dientes de leche.
  private buildJaw(head: Part) {
    this.bone('Jaw', head, new CFrame(0, -0.75, -0.45).mul(pitch(20)), (cf, look) => {
      LowPoly.bevelBox(
        cf.mul(new CFrame(0, -0.45, -0.1)),
        new Vector3(0.95, 0.9, 0.5),
        0.2,
        props(this.skin, look),
      );
      LowPoly.part(props(GUM, look), {
        Size: new Vector3(0.7, 0.65, 0.1),
        CFrame: cf.mul(new CFrame(0, -0.4, -0.36)),
      });
      for (let tooth = -1.5; tooth <= 1.5; tooth++) {
        const x = tooth * 0.16;
        LowPoly.triangle(
          cf.mul(new Vector3(x - 0.06, -0.08, -0.38)),
          cf.mul(new Vector3(x + 0.06, -0.08, -0.38)),
          cf.mul(new Vector3(x, -0.24, -0.4)),
          props(TEETH, look),
        );
      }
    });
  }

  // ---------- Brazos y piernas ----------

  // Brazos larguísimos: los dedos arrastran por el suelo.
  private buildArm(chest: Part, side: 'L' | 'R') {
    const sideSign = side === 'L' ? -1 : 1;
    const shoulderOffset = new CFrame(sideSign * 1.35, 1.35, 0)
      .mul(pitch(50))
      .mul(CFrame.Angles(0, 0, math.rad(sideSign * 6)));
    const upperArm = this.bone(`Shoulder${side}`, chest, shoulderOffset, (cf, look) => {
      this.drawLimb(cf, 3.0, 0.24, 0.18, look);
    });
    const forearm = this.bone(`Elbow${side}`, upperArm, new CFrame(0, -3.0, 0).mul(pitch(-8)), (cf, look) => {
      this.drawLimb(cf, 2.9, 0.2, 0.14, look);
    });
    this.bone(`Wrist${side}`, forearm, new CFrame(0, -2.9, 0), (cf, look) => this.drawHand(cf, look));
  }

  // Una mano nudosa con tres dedos largos de punta clara.
  private drawHand(wrist: CFrame, look: Model) {
    LowPoly.blob(wrist.mul(new CFrame(0, -0.15, 0)), new Vector3(0.45, 0.35, 0.3), props(this.knob, look), {
      detail: 'octa',
    });
    for (let finger = -1; finger <= 1; finger++) {
      const fingerBase = wrist
        .mul(new CFrame(finger * 0.13, -0.2, 0))
        .mul(CFrame.Angles(math.rad(-8), 0, math.rad(finger * 8)));
      LowPoly.frustum(fingerBase.mul(new CFrame(0, -0.6, 0)), 3, 0.01, 0.06, 1.2, props(this.skin, look));
      LowPoly.part(props(this.silent ? this.skin : Color3.fromRGB(150, 140, 150), look), {
        Size: new Vector3(0.04, 0.16, 0.04),
        CFrame: fingerBase.mul(new CFrame(0, -1.12, 0)),
      });
    }
  }

  // Piernas dobladas hacia atrás, terminadas en punta.
  private buildLeg(hips: Part, side: 'L' | 'R') {
    const sideSign = side === 'L' ? -1 : 1;
    const thigh = this.bone(
      `Hip${side}`,
      hips,
      new CFrame(sideSign * 0.55, -0.1, 0).mul(pitch(25)),
      (cf, look) => {
        this.drawLimb(cf, 1.85, 0.28, 0.2, look);
      },
    );
    const shin = this.bone(`Knee${side}`, thigh, new CFrame(0, -1.85, 0).mul(pitch(-52)), (cf, look) => {
      this.drawLimb(cf, 1.85, 0.22, 0.14, look);
    });
    this.bone(`Ankle${side}`, shin, new CFrame(0, -1.85, 0).mul(pitch(27)), (cf, look) => {
      LowPoly.frustum(
        cf.mul(new CFrame(0, -0.12, -0.3)).mul(pitch(-90)),
        3,
        0.2,
        0.04,
        0.8,
        props(this.skin, look),
      );
    });
  }

  // ---------- Efectos ----------

  // Humo negro desde la espalda, una luz roja en la cabeza y un contorno.
  private addSmokeLightAndOutline(spine: Part, head: Part) {
    const smoke = new Instance('ParticleEmitter');
    smoke.Color = new ColorSequence(BLACK);
    smoke.LightEmission = 0;
    smoke.Size = new NumberSequence(1.5, 4);
    smoke.Transparency = new NumberSequence(0.4, 1);
    smoke.Lifetime = new NumberRange(1, 2.5);
    smoke.Rate = 25;
    smoke.Speed = new NumberRange(0.5, 2);
    smoke.SpreadAngle = new Vector2(180, 180);
    smoke.Parent = spine;

    const rimLight = new Instance('PointLight');
    rimLight.Color = Color3.fromRGB(150, 20, 30);
    rimLight.Range = 12;
    rimLight.Brightness = 2;
    rimLight.Parent = head;

    const outline = new Instance('Highlight');
    outline.FillTransparency = 1;
    outline.OutlineColor = Color3.fromRGB(110, 10, 30);
    outline.OutlineTransparency = 0.45;
    outline.DepthMode = Enum.HighlightDepthMode.Occluded;
    outline.Parent = this.model;
  }
}

// El cuerpo en `position` (el suelo bajo sus pies), sin padre.
export function create(position: Vector3, silent: boolean): Model {
  return new CreatureBuilder(position, silent).build();
}

// Mismo aspecto, sin IA y sin padre, con la raíz anclada (server/Npcs lo mueve a mano).
export function forCutscene(position: Vector3): Model {
  const model = create(position, false);
  model.Name = 'HijoDeSolYLuna';
  model.PrimaryPart!.Anchored = true;
  return model;
}
