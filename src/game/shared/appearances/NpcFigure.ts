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

// `cf` = pies en el suelo, mirando al frente.
export function create(
  id: string,
  cf: CFrame,
  options: NpcFigureOptions,
): NpcFigure {
  const s = options.scale ?? 1;
  const armLength = options.arms ?? 1;
  const model = new Instance('Model');
  model.Name = id;
  model.SetAttribute('Rig', 'npc');

  const torso = LowPoly.part(
    {
      Name: 'Torso',
      Transparency: 1,
      Parent: model,
    },
    {
      Size: new Vector3(2, 2, 1).mul(s),
      CFrame: cf.mul(new CFrame(0, 3 * s, 0)),
    },
  );
  model.PrimaryPart = torso;

  const body = Rig.addDressedBone(
    model,
    'Body',
    torso,
    new CFrame(0, -1 * s, 0),
    (_, look) => {
      LowPoly.bevelBox(
        torso.CFrame,
        new Vector3(2, 2, 1).mul(s),
        0.4 * s,
        props(options.cloth, look),
      );
      LowPoly.frustum(
        cf.mul(new CFrame(0, 4.12 * s, 0)),
        6,
        0.3 * s,
        0.26 * s,
        0.3 * s,
        props(options.skin, look),
      ); // cuello
    },
  );

  // La cabeza es un hueso de su tamaño (otros sistemas miden Head.Size), así que se viste aparte
  const head = Rig.addBone(
    model,
    'Head',
    body,
    new CFrame(0, 2.65 * s, 0),
    new Vector3(1.2, 1.25, 1.2).mul(s),
    'Neck',
  );
  const headLook = new Instance('Model');
  headLook.Name = 'LookHead';
  headLook.Parent = model;
  LowPoly.blob(
    head.CFrame,
    new Vector3(1.25, 1.3, 1.2).mul(s),
    props(options.skin, headLook),
    {
      jitter: 0.05,
      seed: id.size(),
    },
  );
  if (!options.faceless) {
    const eye = options.eyes ?? 0.18;
    for (const side of [
      -1,
      1,
    ]) {
      const eyeCFrame = head.CFrame.mul(
        new CFrame(0.27 * s * side, 0.12 * s, -0.52 * s),
      );
      LowPoly.prism(
        LowPoly.regularPolygon(6, eye * 0.8 * s, math.pi / 6),
        0,
        eyeCFrame,
        props(new Color3(1, 1, 1), headLook),
      );
      LowPoly.prism(
        LowPoly.regularPolygon(6, eye * 0.32 * s, math.pi / 6),
        0,
        eyeCFrame.mul(new CFrame(0, 0, -0.04)),
        props(new Color3(0, 0, 0), headLook),
      );
    }
  }
  Rig.dressBone(headLook, head);

  for (const side of [
    -1,
    1,
  ]) {
    const tag = side < 0 ? 'L' : 'R';
    const shoulder = new CFrame(1.4 * s * side, 1.95 * s, 0).mul(
      CFrame.Angles(0, 0, math.rad(4 * side)),
    );
    Rig.addDressedBone(
      model,
      `Arm${tag}`,
      body,
      shoulder,
      (arm, look) => {
        LowPoly.bevelBox(
          arm.mul(new CFrame(0, -0.85 * s * armLength, 0)),
          new Vector3(0.75, 1.8 * armLength, 0.75).mul(s),
          0.22 * s,
          props(options.cloth, look),
        );
        LowPoly.blob(
          arm.mul(new CFrame(0, -2.0 * s * armLength, 0)),
          Vector3.one.mul(0.6 * s),
          props(options.skin, look),
          {
            detail: 'octa',
          },
        ); // mano
      },
      `Shoulder${tag}`,
    );
    Rig.addDressedBone(
      model,
      `Leg${tag}`,
      torso,
      new CFrame(0.5 * s * side, -1 * s, 0),
      (leg, look) => {
        const shoes = options.pants.Lerp(new Color3(0, 0, 0), 0.35);
        LowPoly.bevelBox(
          leg.mul(new CFrame(0, -0.9 * s, 0)),
          new Vector3(0.85, 1.8, 0.85).mul(s),
          0.2 * s,
          props(options.pants, look),
        );
        LowPoly.bevelBox(
          leg
            .mul(new CFrame(0, -1.83 * s, -0.12 * s))
            .mul(CFrame.Angles(0, math.pi / 2, 0)),
          new Vector3(1.15, 0.34, 0.9).mul(s),
          0.12 * s,
          props(shoes, look),
        );
      },
      `Hip${tag}`,
    );
  }
  return {
    model,
    torso,
    head,
  };
}
