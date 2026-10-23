// Esqueletos para animar (docs/direccion-arte.md, sección 5): huesos invisibles unidos con
// Motor6D. La forma de cada hueso se construye en su CFrame y se suelda a él (dressBone), y el
// Animator común mueve los Motor6D en cada cliente: Motor6D.Transform no se replica, así que cada
// quien anima lo que ve. El servidor solo mueve la raíz (física, MoveTo o PivotTo).
//
//   const neck = addBone(model, "Neck", chest, new CFrame(0, 1, 0))  // hueso + articulación
//   const look = new Instance("Model"); …LowPoly en neck.CFrame…; look.Parent = model
//   dressBone(look, neck)
//   model.SetAttribute("Rig", "son")                               // quién lo anima
import { attach } from './LowPoly';

// Qué animación le toca a un modelo (atributo "Rig"). Ver common/client/animation.
export type RigKind = 'son' | 'eco' | 'npc' | 'drowned';

// Hueso: Part invisible, sin masa ni colisión, unida a `parent` con un Motor6D llamado `jointName`
// (o `name`). `offset` es el CFrame del hueso relativo al padre; su origen es el pivote.
export function addBone(
  model: Model,
  name: string,
  parent: BasePart,
  offset: CFrame,
  size = Vector3.one.mul(0.2),
  jointName = name,
): Part {
  const bone = new Instance('Part');
  bone.Name = name;
  bone.Size = size;
  bone.Transparency = 1;
  bone.CanCollide = false;
  bone.CanQuery = false;
  bone.CanTouch = false;
  bone.Massless = true;
  bone.Anchored = false;
  bone.CFrame = parent.CFrame.mul(offset);
  const motor = new Instance('Motor6D');
  motor.Name = jointName;
  motor.Part0 = parent;
  motor.Part1 = bone;
  motor.C0 = offset;
  motor.Parent = bone;
  bone.Parent = model;
  return bone;
}

// Suelda a `bone` la forma que está en `container` (ya colocada donde va).
export function dressBone(container: Instance, bone: BasePart) {
  attach(container, bone);
}

// Hueso con su forma: crea el hueso, deja a `build` dibujar en un Model con el CFrame del hueso
// y lo suelda. Así cada apariencia arma su esqueleto pieza por pieza.
export function addDressedBone(
  model: Model,
  name: string,
  parent: BasePart,
  offset: CFrame,
  build: (boneCFrame: CFrame, look: Model) => void,
  jointName = name,
): Part {
  const bone = addBone(model, name, parent, offset, undefined, jointName);
  const look = new Instance('Model');
  look.Name = `Look${name}`;
  look.Parent = model;
  build(bone.CFrame, look);
  dressBone(look, bone);
  return bone;
}
