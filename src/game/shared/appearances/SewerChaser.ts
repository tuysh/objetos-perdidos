// El Ahogado: piernas larguísimas, tronco doblado, cabeza colgando sin ojos con una boca
// vertical negra, brazos que arrastran los dedos. Gotea rojo oscuro.
// server/Sewer lo mueve con PivotTo (la raíz "Root" es la única anclada). Este archivo lo
// construye, lo mete en Workspace y le pone el gruñido.
//
// Es un esqueleto de common/shared/Rig (atributo Rig = "drowned"): el Animator le da zancadas y
// le bambolea la cabeza en cada cliente. Huesos: Hips · Spine · Head ("Neck") · ArmL/R
// ("ShoulderL/R") · ForeL/R ("ElbowL/R") · LegL/R ("HipL/R"). Los hombros y la cabeza nacen de un
// marco recto (sin la inclinación del tronco), así girar en X los mueve hacia delante y atrás.
import { Workspace } from '@rbxts/services';
import * as LowPoly from 'common/shared/LowPoly';
import * as Rig from 'common/shared/Rig';
import * as Sfx from 'common/shared/Sfx';

const PALE = Color3.fromRGB(200, 196, 184);
const BONE = Color3.fromRGB(150, 140, 128);

// Extremidad de 4 lados de `from` hasta `to` (en el espacio de `cf`), más fina en `to`.
function limb(cf: CFrame, from: Vector3, to: Vector3, thickness: number, color: Color3, parent: Instance) {
  const along = cf.mul(CFrame.lookAt(from.add(to).div(2), to)).mul(CFrame.Angles(-math.pi / 2, 0, 0)); // eje Y de from hacia to
  LowPoly.frustum(along, 4, thickness * 0.75, thickness * 0.5, to.sub(from).Magnitude, {
    Color: color,
    Parent: parent,
  });
}

function drip(parent: Instance) {
  const drops = new Instance('ParticleEmitter');
  drops.Color = new ColorSequence(Color3.fromRGB(80, 0, 0));
  drops.Rate = 18;
  drops.Lifetime = new NumberRange(0.8, 1.4);
  drops.Speed = new NumberRange(0.2, 0.6);
  drops.Acceleration = new Vector3(0, -25, 0);
  drops.Size = new NumberSequence(0.14, 0.05);
  drops.LightEmission = 0;
  drops.EmissionDirection = Enum.NormalId.Bottom;
  drops.Parent = parent;
}

// Marco recto en los hombros (relativo al tronco): deshace su inclinación.
const SHOULDERS = new CFrame(0, 4.2, 0).mul(CFrame.Angles(math.rad(42), 0, 0));

function buildLegs(model: Model, hips: Part) {
  for (const sideSign of [-1, 1]) {
    const side = sideSign < 0 ? 'L' : 'R';
    Rig.addDressedBone(
      model,
      `Leg${side}`,
      hips,
      new CFrame(sideSign * 0.45, 0, 0),
      (cf, look) => limb(cf, Vector3.zero, new Vector3(-sideSign * 0.09, -4.6, 0.1), 0.32, PALE, look),
      `Hip${side}`,
    );
  }
}

// Tronco doblado hacia delante con las vértebras salidas.
function buildSpine(model: Model, hips: Part): Part {
  return Rig.addDressedBone(model, 'Spine', hips, CFrame.Angles(math.rad(-42), 0, 0), (cf, look) => {
    LowPoly.frustum(
      cf.mul(new CFrame(0, 2.2, 0)).mul(CFrame.Angles(0, math.rad(36), 0)),
      5,
      0.5,
      0.4,
      4.4,
      { Color: PALE, Parent: look },
      true,
    );
    for (let k = 1; k <= 5; k++) {
      LowPoly.blob(
        cf.mul(new CFrame(0, k * 0.8, 0.32)),
        Vector3.one.mul(0.32),
        { Color: BONE, Parent: look },
        {
          detail: 'octa',
          jitter: 0.2,
          seed: k,
        },
      );
    }
  });
}

// La cabeza cuelga hacia delante y de lado: alargada, sin ojos, con una boca negra vertical.
function buildHead(model: Model, spine: Part): Part {
  return Rig.addDressedBone(
    model,
    'Head',
    spine,
    SHOULDERS,
    (cf, look) => {
      const hanging = new CFrame(0, 0.2, -0.9).mul(CFrame.Angles(math.rad(25), 0, math.rad(14)));
      const center = cf.mul(hanging);
      limb(cf, Vector3.zero, hanging.mul(new CFrame(0, -0.5, 0)).Position, 0.25, PALE, look); // cuello
      LowPoly.blob(
        center,
        new Vector3(0.85, 1.6, 0.85),
        { Color: Color3.fromRGB(210, 205, 194), Parent: look },
        {
          jitter: 0.18,
          seed: 13,
        },
      );
      LowPoly.part(
        { Color: new Color3(0, 0, 0), Parent: look },
        { Size: new Vector3(0.1, 1.05, 0.05), CFrame: center.mul(new CFrame(0, -0.1, -0.44)) },
      );
    },
    'Neck',
  );
}

// Brazos larguísimos que se arrastran por el suelo, con tres dedos.
function buildArms(model: Model, spine: Part) {
  for (const sideSign of [-1, 1]) {
    const side = sideSign < 0 ? 'L' : 'R';
    const elbow = new Vector3(sideSign * 0.6, -5.52, -0.59);
    const arm = Rig.addDressedBone(
      model,
      `Arm${side}`,
      spine,
      SHOULDERS.mul(new CFrame(sideSign * 0.6, 0, 0)),
      (cf, look) => limb(cf, Vector3.zero, elbow, 0.26, PALE, look),
      `Shoulder${side}`,
    );
    Rig.addDressedBone(
      model,
      `Fore${side}`,
      arm,
      new CFrame(elbow),
      (cf, look) => {
        const wrist = new Vector3(-sideSign * 0.2, -2.0, 1.8);
        limb(cf, Vector3.zero, wrist, 0.22, PALE, look);
        for (let finger = -1; finger <= 1; finger++) {
          const tip = wrist.add(new Vector3(finger * 0.25 + sideSign * 0.1, 0, 1.3 + math.abs(finger) * 0.3));
          limb(cf, wrist, tip, 0.08, Color3.fromRGB(170, 160, 150), look);
        }
      },
      `Elbow${side}`,
    );
  }
}

// El Ahogado de `playerName`, de pie en `position`, ya en Workspace y gruñendo.
export function create(playerName: string, position: Vector3): Model {
  const model = new Instance('Model');
  model.Name = `Ahogado_${playerName}`;
  model.SetAttribute('Rig', 'drowned');
  const root = LowPoly.part(
    { Name: 'Root', Transparency: 1, Parent: model },
    { Size: Vector3.one, CFrame: new CFrame(position) },
  );
  model.PrimaryPart = root;

  const hips = Rig.addDressedBone(model, 'Hips', root, new CFrame(0, 4.6, 0), (cf, look) => {
    LowPoly.blob(cf, new Vector3(1.1, 0.6, 0.7), { Color: PALE, Parent: look }, { detail: 'octa' });
  });
  buildLegs(model, hips);
  const spine = buildSpine(model, hips);
  const head = buildHead(model, spine);
  buildArms(model, spine);

  drip(spine);
  drip(head);
  const light = new Instance('PointLight');
  light.Color = Color3.fromRGB(150, 20, 20);
  light.Range = 7;
  light.Brightness = 0.35;
  light.Parent = spine;
  const growl = Sfx.make('drowned.growl', spine, {
    volume: 1.3,
    looped: true,
    minDistance: 6,
    maxDistance: 70,
  });
  model.Parent = Workspace;
  growl.Play();
  return model;
}
