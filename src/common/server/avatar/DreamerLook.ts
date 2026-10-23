// Lo que se ve del soñador: chibi low-poly en pijama con pantuflas de conejo. Cada hueso del
// esqueleto lleva encima un modelo con sus piezas, soldado a él.
//
// Las piezas no tienen su color final: cada una lleva el atributo Paint ("skin", "pj", "hair"...)
// y Avatar.ts las pinta según el UserId. Las de FIXED_COLORS son iguales para todos.
// Los peinados están todos; Avatar.ts deja ver solo el de cada quien (atributo HairStyle).
import * as LowPoly from 'common/shared/LowPoly';
import type { DreamerLimbs, DreamerSkeleton } from './DreamerSkeleton';

export const FIXED_COLORS: Record<string, Color3> = {
  ink: Color3.fromRGB(60, 44, 56),
  white: Color3.fromRGB(255, 255, 255),
  cheek: Color3.fromRGB(255, 150, 180),
  cuff: Color3.fromRGB(252, 246, 236),
  slipperIn: Color3.fromRGB(255, 170, 196),
};
const UNPAINTED = Color3.fromRGB(230, 230, 230);
const HEAD_CENTER = new CFrame(0, 4.175, 0);
const HEAD_RADIUS = 0.95;
// La cabeza es un prisma de 6 caras; una mira al frente y ahí va la cara
const FACE_Z = -HEAD_RADIUS * math.cos(math.pi / 6);
const CHEST_CENTER = new CFrame(0, 2.675, 0);
const HIPS_CENTER = new CFrame(0, 1.75, 0);

// Construye lo de `build` dentro de `container` y le pone a cada pieza nueva su Paint.
function painted(container: Instance, paintKey: string, build: () => void) {
  const before = new Set(container.GetChildren());
  build();
  for (const child of container.GetChildren()) {
    if (before.has(child)) {
      continue;
    }
    child.SetAttribute('Paint', paintKey);
    const fixedColor = FIXED_COLORS[paintKey];
    if (fixedColor && child.IsA('BasePart')) {
      child.Color = fixedColor;
    }
  }
}

function plain(container: Instance): LowPoly.PartProps {
  return { Color: UNPAINTED, Material: Enum.Material.SmoothPlastic, Parent: container };
}

function fabric(container: Instance): LowPoly.PartProps {
  return { Color: UNPAINTED, Material: Enum.Material.Fabric, Parent: container };
}

// Gema: un cubo girado sobre dos ejes (manos, colitas, el chongo).
function gem(cframe: CFrame, size: number, props: LowPoly.PartProps) {
  LowPoly.part(props, {
    Size: Vector3.one.mul(size),
    CFrame: cframe.mul(CFrame.Angles(math.rad(45), math.rad(45), 0)),
  });
}

// Un modelo soldado al hueso con lo que se ve de esa parte del cuerpo.
function dress(model: Model, bone: BasePart, build: (container: Model) => void) {
  const container = new Instance('Model');
  container.Name = `Look${bone.Name}`;
  container.Parent = model;
  build(container);
  LowPoly.attach(container, bone);
}

// ---------- Cabeza ----------

function dressHead(container: Model) {
  painted(container, 'skin', () => {
    LowPoly.band(HEAD_CENTER, 6, HEAD_RADIUS, 0.9, plain(container), 0.12);
    LowPoly.frustum(HEAD_CENTER.mul(new CFrame(0, 0.6, 0)), 6, HEAD_RADIUS, 0, 0.3, plain(container));
    LowPoly.frustum(HEAD_CENTER.mul(new CFrame(0, -0.65, 0)), 6, 0, HEAD_RADIUS, 0.4, plain(container));
  });
  addHair(container);
  addHairStyles(container);
  addFace(container);
}

// Casco de pelo, la nuca y tres picos de flequillo.
function addHair(container: Model) {
  painted(container, 'hair', () => {
    LowPoly.band(
      HEAD_CENTER.mul(new CFrame(0, 0.38, 0.03)),
      6,
      HEAD_RADIUS * 1.07,
      0.34,
      fabric(container),
      0.1,
    );
    LowPoly.frustum(
      HEAD_CENTER.mul(new CFrame(0, 0.75, 0.03)),
      6,
      HEAD_RADIUS * 1.07,
      0,
      0.42,
      fabric(container),
    );
    LowPoly.part(fabric(container), {
      Size: new Vector3(1.5, 0.85, 0.2),
      CFrame: HEAD_CENTER.mul(new CFrame(0, 0.05, 0.86)),
    });
    for (const x of [-0.22, 0, 0.22]) {
      LowPoly.triangle(
        HEAD_CENTER.mul(new Vector3(x - 0.14, 0.48, FACE_Z - 0.04)),
        HEAD_CENTER.mul(new Vector3(x + 0.14, 0.48, FACE_Z - 0.04)),
        HEAD_CENTER.mul(new Vector3(x, 0.24, FACE_Z - 0.04)),
        fabric(container),
      );
    }
  });
}

// Colitas, chongo o brotecito: se construyen todos invisibles.
function addHairStyles(container: Model) {
  const styles: Record<string, (props: LowPoly.PartProps) => void> = {
    pigtails: (props) => {
      for (const side of [-1, 1]) {
        gem(HEAD_CENTER.mul(new CFrame(side * 1.05, 0.05, 0.25)), 0.42, props);
      }
    },
    bun: (props) => gem(HEAD_CENTER.mul(new CFrame(0, 1.05, 0.2)), 0.48, props),
    sprout: (props) =>
      LowPoly.triangle(
        HEAD_CENTER.mul(new Vector3(-0.05, 0.95, 0)),
        HEAD_CENTER.mul(new Vector3(0.08, 0.95, 0)),
        HEAD_CENTER.mul(new Vector3(0.28, 1.45, -0.1)),
        props,
      ),
  };
  for (const [styleName, buildStyle] of pairs(styles)) {
    const before = new Set(container.GetChildren());
    buildStyle(fabric(container));
    for (const part of container.GetChildren()) {
      if (before.has(part) || !part.IsA('BasePart')) {
        continue;
      }
      part.SetAttribute('Paint', 'hair');
      part.SetAttribute('HairStyle', styleName);
      part.Transparency = 1;
    }
  }
}

// Ojos con brillo, boca chiquita y cachetes en las caras de los lados.
function addFace(container: Model) {
  painted(container, 'ink', () => {
    for (const side of [-1, 1]) {
      LowPoly.part(plain(container), {
        Size: new Vector3(0.17, 0.27, 0.06),
        CFrame: HEAD_CENTER.mul(new CFrame(side * 0.2, 0.0, FACE_Z - 0.02)),
      });
    }
    LowPoly.part(plain(container), {
      Size: new Vector3(0.13, 0.035, 0.04),
      CFrame: HEAD_CENTER.mul(new CFrame(0, -0.27, FACE_Z - 0.01)),
    });
  });
  painted(container, 'white', () => {
    for (const side of [-1, 1]) {
      LowPoly.part(plain(container), {
        Size: new Vector3(0.06, 0.06, 0.03),
        CFrame: HEAD_CENTER.mul(new CFrame(side * 0.2 + 0.04, 0.07, FACE_Z - 0.055)).mul(
          CFrame.Angles(0, 0, math.rad(45)),
        ),
      });
    }
  });
  painted(container, 'cheek', () => {
    for (const side of [-1, 1]) {
      const sideFaceNormal = new Vector3(side * math.sin(math.pi / 3), 0, -math.cos(math.pi / 3));
      const position = HEAD_CENTER.Position.add(sideFaceNormal.mul(-FACE_Z + 0.01)).add(
        new Vector3(0, -0.18, 0),
      );
      LowPoly.part(plain(container), {
        Size: new Vector3(0.16, 0.16, 0.03),
        CFrame: CFrame.lookAt(position, position.add(sideFaceNormal)).mul(CFrame.Angles(0, 0, math.rad(45))),
      });
    }
  });
}

// ---------- Pijama ----------

// Torso de 6 caras con una estrellita al frente, cuello y tapa de hombros.
function dressChest(container: Model) {
  painted(container, 'pj', () => {
    LowPoly.band(CHEST_CENTER, 6, 0.86, 1.25, fabric(container), 0.12);
    LowPoly.frustum(CHEST_CENTER.mul(new CFrame(0, 0.7, 0)), 6, 0.86, 0.3, 0.16, fabric(container));
  });
  painted(container, 'pjDark', () => {
    const chestFront = -0.86 * math.cos(math.pi / 6) - 0.02;
    for (const rotation of [0, 90]) {
      LowPoly.part(plain(container), {
        Size: new Vector3(0.06, 0.34, 0.03),
        CFrame: CHEST_CENTER.mul(new CFrame(0.12, 0.12, chestFront)).mul(
          CFrame.Angles(0, 0, math.rad(rotation + 45)),
        ),
      });
    }
  });
  painted(container, 'skin', () =>
    LowPoly.part(plain(container), {
      Size: new Vector3(0.42, 0.25, 0.42),
      CFrame: CHEST_CENTER.mul(new CFrame(0, 0.7, 0)),
    }),
  );
}

// Pantalón con el elástico arriba.
function dressHips(container: Model) {
  painted(container, 'pants', () => {
    LowPoly.band(HIPS_CENTER, 6, 0.84, 0.6, fabric(container), 0.12);
    LowPoly.frustum(HIPS_CENTER.mul(new CFrame(0, -0.38, 0)), 6, 0.5, 0.84, 0.16, fabric(container));
  });
  painted(container, 'cuff', () =>
    LowPoly.band(HIPS_CENTER.mul(new CFrame(0, 0.28, 0)), 6, 0.88, 0.08, fabric(container), 0.1),
  );
}

// ---------- Brazos y piernas ----------

function dressArm(model: Model, limbs: DreamerLimbs) {
  const x = limbs.side * 1.0;
  dress(model, limbs.upperArm, (container) =>
    painted(container, 'pj', () =>
      LowPoly.part(fabric(container), {
        Size: new Vector3(0.48, 0.74, 0.48),
        CFrame: new CFrame(x, 2.76, 0),
      }),
    ),
  );
  dress(model, limbs.lowerArm, (container) => {
    painted(container, 'pj', () =>
      LowPoly.part(fabric(container), { Size: new Vector3(0.44, 0.6, 0.44), CFrame: new CFrame(x, 2.1, 0) }),
    );
    painted(container, 'cuff', () =>
      LowPoly.part(fabric(container), { Size: new Vector3(0.5, 0.1, 0.5), CFrame: new CFrame(x, 1.82, 0) }),
    );
  });
  dress(model, limbs.hand, (container) =>
    painted(container, 'skin', () => gem(new CFrame(x, 1.58, 0), 0.36, plain(container))),
  );
}

function dressLeg(model: Model, limbs: DreamerLimbs) {
  const x = limbs.side * 0.42;
  dress(model, limbs.upperLeg, (container) =>
    painted(container, 'pants', () =>
      LowPoly.part(fabric(container), { Size: new Vector3(0.56, 0.58, 0.56), CFrame: new CFrame(x, 1.2, 0) }),
    ),
  );
  dress(model, limbs.lowerLeg, (container) => {
    painted(container, 'pants', () =>
      LowPoly.part(fabric(container), { Size: new Vector3(0.52, 0.5, 0.52), CFrame: new CFrame(x, 0.68, 0) }),
    );
    painted(container, 'cuff', () =>
      LowPoly.part(fabric(container), { Size: new Vector3(0.58, 0.1, 0.58), CFrame: new CFrame(x, 0.43, 0) }),
    );
  });
  dress(model, limbs.foot, (container) => dressSlipper(container, new CFrame(x, 0.2, -0.12)));
}

// Pantufla de conejo: caja biselada, dos orejas (por dentro rosas), naricita y ojitos.
function dressSlipper(container: Model, slipper: CFrame) {
  const earTilt = (earX: number) => CFrame.Angles(math.rad(-20), 0, math.rad(earX * -60));
  const earXs = [-0.14, 0.14];

  painted(container, 'slipper', () => {
    LowPoly.bevelBox(slipper, new Vector3(0.64, 0.36, 0.98), 0.14, fabric(container));
    for (const earX of earXs) {
      LowPoly.part(fabric(container), {
        Size: new Vector3(0.12, 0.42, 0.06),
        CFrame: slipper.mul(new CFrame(earX, 0.36, -0.22)).mul(earTilt(earX)),
      });
    }
  });
  painted(container, 'slipperIn', () => {
    for (const earX of earXs) {
      LowPoly.part(plain(container), {
        Size: new Vector3(0.06, 0.28, 0.02),
        CFrame: slipper.mul(new CFrame(earX, 0.36, -0.255)).mul(earTilt(earX)),
      });
    }
    LowPoly.part(plain(container), {
      Size: new Vector3(0.08, 0.06, 0.04),
      CFrame: slipper.mul(new CFrame(0, 0.05, -0.5)),
    });
  });
  painted(container, 'ink', () => {
    for (const eyeX of [-0.12, 0.12]) {
      LowPoly.part(plain(container), {
        Size: new Vector3(0.05, 0.07, 0.02),
        CFrame: slipper.mul(new CFrame(eyeX, 0.11, -0.495)),
      });
    }
  });
}

export function dressDreamer(model: Model, skeleton: DreamerSkeleton) {
  dress(model, skeleton.head, dressHead);
  dress(model, skeleton.upperTorso, dressChest);
  dress(model, skeleton.lowerTorso, dressHips);
  for (const limbs of skeleton.limbs) {
    dressArm(model, limbs);
    dressLeg(model, limbs);
  }
}
