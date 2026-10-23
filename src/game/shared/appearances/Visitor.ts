// El visitante de la manta: alguien encogido bajo una manta gris, con la capucha caída, la cara
// pálida asomando, lágrimas y dos manos que aprietan la tela. No usa NpcFigure.
// Es un esqueleto de common/shared/Rig (atributo Rig = "npc", Style = "visitante"): cada cliente
// lo hace sollozar (common/client/animation). Huesos: Bulto ("Body") · Head ("Neck") ·
// ManoL/R ("ShoulderL/R").
import * as LowPoly from 'common/shared/LowPoly';
import * as Rig from 'common/shared/Rig';

const BLANKET_COLOR = Color3.fromRGB(104, 94, 110);
const PALE_COLOR = Color3.fromRGB(214, 208, 204);
const BROW_COLOR = Color3.fromRGB(40, 30, 40);
const TEAR_COLOR = Color3.fromRGB(150, 170, 200);

function blanketFabric(look: Model): LowPoly.PartProps {
  return { Color: BLANKET_COLOR, Material: Enum.Material.Fabric, Parent: look };
}

// Un modelo con lo que se ve, soldado al hueso.
function dress(model: Model, bone: BasePart, draw: (look: Model) => void) {
  const look = new Instance('Model');
  look.Name = `Look${bone.Name}`;
  look.Parent = model;
  draw(look);
  Rig.dressBone(look, bone);
}

// El bulto de la manta y el borde que se extiende por el suelo.
function buildBlanket(model: Model, body: BasePart, pose: CFrame): Part {
  const mound = Rig.addBone(model, 'Bulto', body, new CFrame(0, -1.2, 0), undefined, 'Body');
  dress(model, mound, (look) => {
    LowPoly.blob(pose.mul(new CFrame(0, 1.3, 0.1)), new Vector3(2.8, 2.7, 2.5), blanketFabric(look), {
      jitter: 0.18,
      seed: 5,
    });
    LowPoly.blob(pose.mul(new CFrame(0, 0.35, 0.2)), new Vector3(3.2, 0.8, 2.9), blanketFabric(look), {
      jitter: 0.2,
      seed: 9,
    });
  });
  return mound;
}

// La capucha, la cara pálida, las cejas tristes y una lágrima bajo cada ojo.
function buildHead(model: Model, mound: Part) {
  const head = Rig.addBone(
    model,
    'Head',
    mound,
    new CFrame(0, 2.05, -0.45).mul(CFrame.Angles(math.rad(-25), 0, 0)),
    new Vector3(1.6, 1.6, 1.6),
    'Neck',
  );
  dress(model, head, (look) => {
    LowPoly.blob(
      head.CFrame.mul(new CFrame(0, 0.1, 0.15)),
      new Vector3(1.9, 1.75, 1.9),
      blanketFabric(look),
      {
        jitter: 0.12,
        seed: 3,
      },
    );
    const face = head.CFrame.mul(new CFrame(0, -0.05, -0.72));
    LowPoly.blob(face, new Vector3(0.75, 0.88, 0.3), { Color: PALE_COLOR, Parent: look }, { detail: 'octa' });
    for (const side of [-1, 1]) {
      LowPoly.part(
        { Color: BROW_COLOR, Parent: look },
        {
          Size: new Vector3(0.1, 0.06, 0.04),
          CFrame: face
            .mul(new CFrame(side * 0.15, 0.1, -0.15))
            .mul(CFrame.Angles(0, 0, math.rad(side * -18))),
        },
      );
      LowPoly.part(
        { Color: TEAR_COLOR, Material: Enum.Material.Glass, Parent: look },
        { Size: new Vector3(0.04, 0.3, 0.03), CFrame: face.mul(new CFrame(side * 0.15, -0.1, -0.16)) },
      );
    }
  });
}

// Manos que aprietan la manta por delante.
function buildHands(model: Model, mound: Part) {
  for (const sideSign of [-1, 1]) {
    const side = sideSign < 0 ? 'L' : 'R';
    const hand = Rig.addBone(
      model,
      `Mano${side}`,
      mound,
      new CFrame(0.5 * sideSign, 0.7, -1.25),
      undefined,
      `Shoulder${side}`,
    );
    dress(model, hand, (look) => {
      LowPoly.blob(
        hand.CFrame,
        new Vector3(0.42, 0.5, 0.4),
        { Color: PALE_COLOR, Parent: look },
        {
          detail: 'octa',
          jitter: 0.15,
          seed: sideSign + 2,
        },
      );
    });
  }
}

// El modelo (sin padre) parado en `pose`, y su parte principal (la raíz invisible de la manta).
export function build(name: string, pose: CFrame): { model: Model; body: BasePart } {
  const model = new Instance('Model');
  model.Name = name;
  model.SetAttribute('Rig', 'npc');
  model.SetAttribute('Style', 'visitante');

  const body = LowPoly.part(
    { Name: 'Manta', Transparency: 1, Parent: model },
    { Size: new Vector3(2.6, 2.8, 2.4), CFrame: pose.mul(new CFrame(0, 1.4, 0)) },
  );
  model.PrimaryPart = body;

  const mound = buildBlanket(model, body, pose);
  buildHead(model, mound);
  buildHands(model, mound);
  return { model, body };
}
