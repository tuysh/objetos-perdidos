// Maniquí low-poly para los NPCs que caminan o hablan de pie (Cartero, Oculista, Los Otros):
// torso y extremidades biseladas, manos facetadas, zapatos, cabeza de icosaedro y ojos hexagonales.
// No incluye gorra, bolsa, lentes ni el nombre flotante: eso lo añade server/Npcs (y suelda lo de
// la cabeza para que gire con ella).
//
// Es un esqueleto de common/shared/Rig (atributo Rig = "npc"; el atributo Style lo pone cada NPC):
// el Animator lo hace respirar, caminar y seguir al jugador con la cabeza. Huesos:
//   Body (torso y brazos respiran juntos) · Head (articulación "Neck") · ArmL/ArmR ("ShoulderL/R")
//   LegL/LegR ("HipL/R", cuelgan de la raíz: no respiran)
//
// Contrato: el torso es la PrimaryPart (anclada, invisible): moverlo con PivotTo mueve todo. Hay
// una parte llamada Head (el hueso de la cabeza, centrado en ella). El modelo no se mete en el
// mundo; quien llama decide.
import * as LowPoly from 'common/shared/LowPoly';
import * as Rig from 'common/shared/Rig';

export interface NpcFigureOptions {
  skin: Color3; // cabeza y manos
  cloth: Color3; // torso y brazos
  pants: Color3; // piernas (los zapatos, un poco más oscuros)
  scale?: number; // 1 por defecto
  faceless?: boolean; // sin ojos (Los Otros)
  eyes?: number; // tamaño del ojo (la Oculista los tiene grandes)
  arms?: number; // largo de los brazos, 1 por defecto (Los Otros, un poco más)
}

export interface NpcFigure {
  model: Model;
  torso: Part;
  head: Part;
}

function props(color: Color3, parent: Instance): LowPoly.PartProps {
  return {
    Color: color,
    Material: Enum.Material.SmoothPlastic,
    Parent: parent,
  };
}

class NpcFigureBuilder {
  private readonly model: Model;
  private readonly torso: Part;
  private readonly scale: number;
  private readonly armLength: number;

  // `feet` = los pies en el suelo, mirando al frente.
  constructor(
    private readonly id: string,
    private readonly feet: CFrame,
    private readonly options: NpcFigureOptions,
  ) {
    this.scale = options.scale ?? 1;
    this.armLength = options.arms ?? 1;
    this.model = new Instance('Model');
    this.model.Name = id;
    this.model.SetAttribute('Rig', 'npc');

    this.torso = LowPoly.part(
      { Name: 'Torso', Transparency: 1, Parent: this.model },
      { Size: new Vector3(2, 2, 1).mul(this.scale), CFrame: feet.mul(new CFrame(0, 3 * this.scale, 0)) },
    );
    this.model.PrimaryPart = this.torso;
  }

  build(): NpcFigure {
    const body = this.buildBody();
    const head = this.buildHead(body);
    for (const sideSign of [-1, 1]) {
      this.buildArm(body, sideSign);
      this.buildLeg(sideSign);
    }
    return { model: this.model, torso: this.torso, head };
  }

  // Torso biselado y el cuello.
  private buildBody(): Part {
    const s = this.scale;
    return Rig.addDressedBone(this.model, 'Body', this.torso, new CFrame(0, -1 * s, 0), (_, look) => {
      LowPoly.bevelBox(
        this.torso.CFrame,
        new Vector3(2, 2, 1).mul(s),
        0.4 * s,
        props(this.options.cloth, look),
      );
      LowPoly.frustum(
        this.feet.mul(new CFrame(0, 4.12 * s, 0)),
        6,
        0.3 * s,
        0.26 * s,
        0.3 * s,
        props(this.options.skin, look),
      );
    });
  }

  // La cabeza es un hueso de su tamaño (otros sistemas miden Head.Size), así que se viste aparte:
  // un icosaedro y dos ojos hexagonales (blanco con pupila negra), salvo los sin cara.
  private buildHead(body: Part): Part {
    const s = this.scale;
    const head = Rig.addBone(
      this.model,
      'Head',
      body,
      new CFrame(0, 2.65 * s, 0),
      new Vector3(1.2, 1.25, 1.2).mul(s),
      'Neck',
    );
    const look = new Instance('Model');
    look.Name = 'LookHead';
    look.Parent = this.model;
    LowPoly.blob(head.CFrame, new Vector3(1.25, 1.3, 1.2).mul(s), props(this.options.skin, look), {
      jitter: 0.05,
      seed: this.id.size(),
    });
    if (!this.options.faceless) {
      const eyeSize = this.options.eyes ?? 0.18;
      for (const side of [-1, 1]) {
        const eye = head.CFrame.mul(new CFrame(0.27 * s * side, 0.12 * s, -0.52 * s));
        LowPoly.prism(
          LowPoly.regularPolygon(6, eyeSize * 0.8 * s, math.pi / 6),
          0,
          eye,
          props(new Color3(1, 1, 1), look),
        );
        LowPoly.prism(
          LowPoly.regularPolygon(6, eyeSize * 0.32 * s, math.pi / 6),
          0,
          eye.mul(new CFrame(0, 0, -0.04)),
          props(new Color3(0, 0, 0), look),
        );
      }
    }
    Rig.dressBone(look, head);
    return head;
  }

  // Brazo biselado (más largo si `arms` > 1) y una mano facetada.
  private buildArm(body: Part, sideSign: number) {
    const s = this.scale;
    const side = sideSign < 0 ? 'L' : 'R';
    const shoulder = new CFrame(1.4 * s * sideSign, 1.95 * s, 0).mul(
      CFrame.Angles(0, 0, math.rad(4 * sideSign)),
    );
    Rig.addDressedBone(
      this.model,
      `Arm${side}`,
      body,
      shoulder,
      (arm, look) => {
        LowPoly.bevelBox(
          arm.mul(new CFrame(0, -0.85 * s * this.armLength, 0)),
          new Vector3(0.75, 1.8 * this.armLength, 0.75).mul(s),
          0.22 * s,
          props(this.options.cloth, look),
        );
        LowPoly.blob(
          arm.mul(new CFrame(0, -2.0 * s * this.armLength, 0)),
          Vector3.one.mul(0.6 * s),
          props(this.options.skin, look),
          {
            detail: 'octa',
          },
        );
      },
      `Shoulder${side}`,
    );
  }

  // Pierna biselada y un zapato un poco más oscuro que el pantalón. Cuelgan de la raíz: no respiran.
  private buildLeg(sideSign: number) {
    const s = this.scale;
    const side = sideSign < 0 ? 'L' : 'R';
    const shoeColor = this.options.pants.Lerp(new Color3(0, 0, 0), 0.35);
    Rig.addDressedBone(
      this.model,
      `Leg${side}`,
      this.torso,
      new CFrame(0.5 * s * sideSign, -1 * s, 0),
      (leg, look) => {
        LowPoly.bevelBox(
          leg.mul(new CFrame(0, -0.9 * s, 0)),
          new Vector3(0.85, 1.8, 0.85).mul(s),
          0.2 * s,
          props(this.options.pants, look),
        );
        LowPoly.bevelBox(
          leg.mul(new CFrame(0, -1.83 * s, -0.12 * s)).mul(CFrame.Angles(0, math.pi / 2, 0)),
          new Vector3(1.15, 0.34, 0.9).mul(s),
          0.12 * s,
          props(shoeColor, look),
        );
      },
      `Hip${side}`,
    );
  }
}

// `feet` = pies en el suelo, mirando al frente.
export function create(id: string, feet: CFrame, options: NpcFigureOptions): NpcFigure {
  return new NpcFigureBuilder(id, feet, options).build();
}
