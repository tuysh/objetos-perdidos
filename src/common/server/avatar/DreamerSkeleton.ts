// El esqueleto del soñador: un rig R15 de verdad (mismas partes, Motor6D y RigAttachments que el de
// Roblox), con los huesos invisibles. Los pies quedan en y = 0 y el frente es -Z.
export const HIP_HEIGHT = 1.35; // del suelo a la base del HumanoidRootPart (2 de alto)

// Un brazo y una pierna del mismo lado. `side` = -1 izquierda, 1 derecha.
export interface DreamerLimbs {
  side: number;
  upperArm: Part;
  lowerArm: Part;
  hand: Part;
  upperLeg: Part;
  lowerLeg: Part;
  foot: Part;
}

export interface DreamerSkeleton {
  root: Part;
  lowerTorso: Part;
  upperTorso: Part;
  head: Part;
  limbs: DreamerLimbs[];
}

// Una parte invisible. Solo el torso y la cabeza chocan; lo demás no pesa.
function makeBone(model: Model, name: string, size: Vector3, cframe: CFrame, collides = false): Part {
  const bone = new Instance('Part');
  bone.Name = name;
  bone.Size = size;
  bone.CFrame = cframe;
  bone.Transparency = 1;
  bone.CanCollide = collides;
  bone.CanQuery = collides;
  bone.Massless = !collides;
  bone.TopSurface = Enum.SurfaceType.Smooth;
  bone.BottomSurface = Enum.SurfaceType.Smooth;
  bone.Parent = model;
  return bone;
}

// Articulación R15: el Motor6D va en la parte hija, con un RigAttachment en cada parte, y gira
// alrededor de `pivot`.
function makeJoint(name: string, parentBone: BasePart, childBone: BasePart, pivot: Vector3) {
  const pivotCFrame = new CFrame(pivot);
  const motor = new Instance('Motor6D');
  motor.Name = name;
  motor.Part0 = parentBone;
  motor.Part1 = childBone;
  motor.C0 = parentBone.CFrame.ToObjectSpace(pivotCFrame);
  motor.C1 = childBone.CFrame.ToObjectSpace(pivotCFrame);
  motor.Parent = childBone;

  addAttachment(parentBone, `${name}RigAttachment`, motor.C0);
  addAttachment(childBone, `${name}RigAttachment`, motor.C1);
}

function addAttachment(part: BasePart, name: string, cframe: CFrame) {
  const attachment = new Instance('Attachment');
  attachment.Name = name;
  attachment.CFrame = cframe;
  attachment.Parent = part;
}

function buildLimbs(
  model: Model,
  upperTorso: Part,
  lowerTorso: Part,
  sideName: 'Left' | 'Right',
): DreamerLimbs {
  const side = sideName === 'Left' ? -1 : 1;
  const armX = side * 1.0;
  const legX = side * 0.42;

  const upperArm = makeBone(
    model,
    `${sideName}UpperArm`,
    new Vector3(0.5, 0.72, 0.5),
    new CFrame(armX, 2.76, 0),
  );
  const lowerArm = makeBone(
    model,
    `${sideName}LowerArm`,
    new Vector3(0.46, 0.62, 0.46),
    new CFrame(armX, 2.09, 0),
  );
  const hand = makeBone(model, `${sideName}Hand`, new Vector3(0.5, 0.42, 0.5), new CFrame(armX, 1.57, 0));
  const upperLeg = makeBone(
    model,
    `${sideName}UpperLeg`,
    new Vector3(0.6, 0.55, 0.6),
    new CFrame(legX, 1.205, 0),
  );
  const lowerLeg = makeBone(
    model,
    `${sideName}LowerLeg`,
    new Vector3(0.55, 0.55, 0.55),
    new CFrame(legX, 0.655, 0),
  );
  const foot = makeBone(
    model,
    `${sideName}Foot`,
    new Vector3(0.62, 0.36, 0.95),
    new CFrame(legX, 0.2, -0.12),
  );

  makeJoint(`${sideName}Shoulder`, upperTorso, upperArm, new Vector3(armX, 3.12, 0));
  makeJoint(`${sideName}Elbow`, upperArm, lowerArm, new Vector3(armX, 2.4, 0));
  makeJoint(`${sideName}Wrist`, lowerArm, hand, new Vector3(armX, 1.78, 0));
  makeJoint(`${sideName}Hip`, lowerTorso, upperLeg, new Vector3(legX, 1.48, 0));
  makeJoint(`${sideName}Knee`, upperLeg, lowerLeg, new Vector3(legX, 0.93, 0));
  makeJoint(`${sideName}Ankle`, lowerLeg, foot, new Vector3(legX, 0.38, 0));

  // Donde se agarran las herramientas
  addAttachment(
    hand,
    `${sideName}GripAttachment`,
    new CFrame(0, -0.12, 0).mul(CFrame.Angles(math.rad(-90), 0, 0)),
  );

  return { side, upperArm, lowerArm, hand, upperLeg, lowerLeg, foot };
}

export function buildSkeleton(model: Model): DreamerSkeleton {
  const root = makeBone(model, 'HumanoidRootPart', new Vector3(2, 2, 1), new CFrame(0, HIP_HEIGHT + 1, 0));
  root.Massless = false;
  root.CanQuery = true;
  const lowerTorso = makeBone(model, 'LowerTorso', new Vector3(1.5, 0.6, 0.95), new CFrame(0, 1.75, 0), true);
  const upperTorso = makeBone(
    model,
    'UpperTorso',
    new Vector3(1.6, 1.25, 0.95),
    new CFrame(0, 2.675, 0),
    true,
  );
  const head = makeBone(model, 'Head', new Vector3(1.9, 1.75, 1.75), new CFrame(0, 4.175, 0), true);
  makeJoint('Root', root, lowerTorso, new Vector3(0, 1.75, 0));
  makeJoint('Waist', lowerTorso, upperTorso, new Vector3(0, 2.05, 0));
  makeJoint('Neck', upperTorso, head, new Vector3(0, 3.3, 0));

  const limbs = [
    buildLimbs(model, upperTorso, lowerTorso, 'Left'),
    buildLimbs(model, upperTorso, lowerTorso, 'Right'),
  ];

  // Donde van los gorros y el pelo de Roblox, y la cara
  addAttachment(head, 'HatAttachment', new CFrame(0, 0.875, 0));
  addAttachment(head, 'HairAttachment', new CFrame(0, 0.875, 0));
  addAttachment(head, 'FaceFrontAttachment', new CFrame(0, 0, -0.88));

  return { root, lowerTorso, upperTorso, head, limbs };
}
