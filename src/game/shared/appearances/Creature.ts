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
function crescent(
  cf: CFrame,
  radius: number,
  crescentProps: LowPoly.PartProps,
) {
  const outer: Vector3[] = [];
  const inner: Vector3[] = [];
  for (let i = 0; i <= 5; i++) {
    const angle = math.rad(-110 + i * 44);
    outer.push(
      cf.mul(
        new Vector3(math.cos(angle) * radius, math.sin(angle) * radius, 0),
      ),
    );
    inner.push(
      cf.mul(
        new Vector3(
          math.cos(angle) * radius * 0.72 + radius * 0.32,
          math.sin(angle) * radius * 0.72,
          0,
        ),
      ),
    );
  }
  for (let i = 0; i < 5; i++) {
    LowPoly.triangle(outer[i], outer[i + 1], inner[i + 1], crescentProps);
    LowPoly.triangle(outer[i], inner[i + 1], inner[i], crescentProps);
  }
}

// El cuerpo en `position` (el suelo bajo sus pies), sin padre.
export function create(position: Vector3, silent: boolean): Model {
  const model = new Instance('Model');
  model.Name = 'Criatura';
  model.SetAttribute('Rig', 'son');

  const root = new Instance('Part');
  root.Name = 'HumanoidRootPart';
  root.Size = new Vector3(2, 2, 1);
  root.Transparency = 1;
  root.CanCollide = true;
  root.CFrame = new CFrame(position.add(new Vector3(0, HIP_HEIGHT + 1, 0)));
  root.Parent = model;
  model.PrimaryPart = root;

  const skin = silent ? BLACK : SKIN;
  const knob = silent ? Color3.fromRGB(10, 10, 10) : KNOB;
  // Cada hueso con su forma: `build(cf, look)` dibuja en el CFrame del hueso; -Y va a lo largo
  const bone = (
    name: string,
    parent: BasePart,
    offset: CFrame,
    build: (cf: CFrame, look: Model) => void,
  ) => {
    return Rig.addDressedBone(model, name, parent, offset, build);
  };
  // Hueso largo: un tronco de 4 lados que se afina y una rodilla abultada en la articulación
  const limb = (
    cf: CFrame,
    length: number,
    thickRadius: number,
    thinRadius: number,
    parent: Instance,
  ) => {
    LowPoly.frustum(
      cf.mul(new CFrame(0, -length / 2, 0)),
      4,
      thinRadius,
      thickRadius,
      length,
      props(skin, parent),
    );
    LowPoly.blob(cf, Vector3.one.mul(thickRadius * 2.4), props(knob, parent), {
      detail: 'octa',
      jitter: 0.2,
      seed: math.floor(length * 10),
    });
  };

  // Tronco: cadera, espalda jorobada y pecho; el babero y las medialunas van en el pecho
  const hips = bone('Hips', root, new CFrame(0, 0.6, 0.2), (cf, look) => {
    LowPoly.bevelBox(cf, new Vector3(1.4, 0.8, 0.9), 0.25, props(skin, look));
  });
  const spine = bone(
    'Spine',
    hips,
    new CFrame(0, 0.3, 0).mul(pitch(-20)),
    (cf, look) => {
      LowPoly.frustum(
        cf.mul(new CFrame(0, 1.2, 0)).mul(CFrame.Angles(0, math.rad(36), 0)),
        5,
        0.62,
        0.78,
        2.4,
        props(skin, look),
        true,
      );
      for (let i = 1; i <= 4; i++) {
        // costillas que se marcan
        LowPoly.part(props(knob, look), {
          Size: new Vector3(1.5, 0.1, 0.25),
          CFrame: cf.mul(new CFrame(0, 0.6 + i * 0.4, -0.55)).mul(pitch(-15)),
        });
      }
    },
  );
  const chest = bone(
    'Chest',
    spine,
    new CFrame(0, 2.4, 0).mul(pitch(-30)),
    (cf, look) => {
      LowPoly.frustum(
        cf.mul(new CFrame(0, 0.75, 0)).mul(CFrame.Angles(0, math.rad(36), 0)),
        5,
        0.82,
        0.62,
        1.6,
        props(skin, look),
        true,
      );
      LowPoly.bevelBox(
        cf.mul(new CFrame(0, 1.4, 0)),
        new Vector3(2.9, 0.5, 0.8),
        0.2,
        props(skin, look),
      );
      if (silent) {
        return;
      }
      // Babero rosa, roto abajo, con un solecito
      const bibOutline = [
        new Vector2(-0.75, 0.45),
        new Vector2(0.75, 0.45),
        new Vector2(0.55, -0.25),
        new Vector2(0.25, -0.45),
        new Vector2(0, -0.3),
        new Vector2(-0.3, -0.55),
        new Vector2(-0.6, -0.2),
      ];
      const front = cf
        .mul(new CFrame(0, 1.05, -0.78))
        .mul(CFrame.Angles(math.rad(12), math.pi, 0));
      LowPoly.prism(
        bibOutline,
        0,
        front,
        props(BIB, look, Enum.Material.Fabric),
      );
      LowPoly.prism(
        LowPoly.starPoints(8, 0.18, 0.1),
        0,
        front.mul(new CFrame(0.1, 0.05, -0.03)),
        props(RAYS, look),
      );
      // Medialunas en la espalda
      for (let i = 0; i <= 2; i++) {
        const at = cf
          .mul(new CFrame(0, 0.2 + i * 0.55, 0.62 + i * 0.05))
          .mul(CFrame.Angles(math.rad(-10), 0, math.rad(90)));
        crescent(at, 0.32 - i * 0.05, props(MOON, look, Enum.Material.Glass));
      }
    },
  );

  // Cuello largo y la cabeza: un bulbo oscuro con la cara de Sol, demasiado chica
  const neck = bone(
    'Neck',
    chest,
    new CFrame(0, 1.55, -0.1).mul(pitch(-25)),
    (cf, look) => {
      limb(cf.mul(pitch(180)), 1.3, 0.22, 0.18, look);
    },
  );
  const head = bone(
    'Head',
    neck,
    new CFrame(0, 1.3, 0).mul(pitch(75)),
    (cf, look) => {
      LowPoly.blob(
        cf.mul(new CFrame(0, 0.3, 0.15)),
        new Vector3(2.1, 2.4, 2.2),
        props(skin, look),
        {
          jitter: 0.12,
          seed: 17,
        },
      );
      // La máscara: un hexágono de porcelana con rayos de sol
      const face = cf.mul(new CFrame(0, 0.25, -1.0));
      const mask = silent ? Color3.fromRGB(14, 14, 14) : PORCELAIN;
      LowPoly.prism(
        LowPoly.starPoints(6, 0.5, 0.45),
        0.08,
        face.mul(CFrame.Angles(0, 0, math.rad(30))),
        props(mask, look),
      );
      if (!silent) {
        for (let i = 0; i <= 9; i++) {
          const angle = (i / 10) * math.pi * 2;
          const direction = new Vector2(math.cos(angle), math.sin(angle));
          const inside = direction.mul(0.5);
          const tip = direction.mul(0.78);
          const side = new Vector2(-direction.Y, direction.X).mul(0.09);
          LowPoly.triangle(
            face.mul(new Vector3(inside.X + side.X, inside.Y + side.Y, 0.02)),
            face.mul(new Vector3(inside.X - side.X, inside.Y - side.Y, 0.02)),
            face.mul(new Vector3(tip.X, tip.Y, 0.02)),
            props(RAYS, look),
          );
        }
      }
      // Ojos: dos huecos con un puntito que brilla; lágrimas negras que bajan
      for (const sx of [
        -1,
        1,
      ]) {
        LowPoly.part(props(BLACK, look), {
          Size: new Vector3(0.18, 0.22, 0.04),
          CFrame: face.mul(new CFrame(sx * 0.18, 0.08, -0.06)),
        });
        LowPoly.part(
          props(silent ? BLACK : new Color3(1, 1, 1), look, Enum.Material.Neon),
          {
            Name: 'Eye',
            Size: new Vector3(0.05, 0.05, 0.02),
            CFrame: face.mul(new CFrame(sx * 0.18, 0.1, -0.09)),
          },
        );
        if (!silent) {
          const tear = face
            .mul(new CFrame(sx * 0.18, -0.2, -0.07))
            .mul(CFrame.Angles(0, 0, math.rad(sx * 6)));
          LowPoly.part(props(Color3.fromRGB(16, 12, 24), look), {
            Size: new Vector3(0.05, 0.42, 0.03),
            CFrame: tear,
          });
        }
      }
      LowPoly.part(props(Color3.fromRGB(60, 30, 40), look), {
        Size: new Vector3(0.16, 0.03, 0.03),
        CFrame: face.mul(new CFrame(0, -0.22, -0.06)),
      }); // sonrisita pintada
    },
  );
  bone('Jaw', head, new CFrame(0, -0.75, -0.45).mul(pitch(20)), (cf, look) => {
    LowPoly.bevelBox(
      cf.mul(new CFrame(0, -0.45, -0.1)),
      new Vector3(0.95, 0.9, 0.5),
      0.2,
      props(skin, look),
    );
    LowPoly.part(props(GUM, look), {
      Size: new Vector3(0.7, 0.65, 0.1),
      CFrame: cf.mul(new CFrame(0, -0.4, -0.36)),
    });
    for (let k = -1.5; k <= 1.5; k++) {
      // dientes de leche
      const x = k * 0.16;
      LowPoly.triangle(
        cf.mul(new Vector3(x - 0.06, -0.08, -0.38)),
        cf.mul(new Vector3(x + 0.06, -0.08, -0.38)),
        cf.mul(new Vector3(x, -0.24, -0.4)),
        props(TEETH, look),
      );
    }
  });

  // Brazos larguísimos (los dedos arrastran) y piernas dobladas hacia atrás
  for (const side of [
    'L',
    'R',
  ]) {
    const sx = side === 'L' ? -1 : 1;
    const upperArm = bone(
      `Shoulder${side}`,
      chest,
      new CFrame(sx * 1.35, 1.35, 0)
        .mul(pitch(50))
        .mul(CFrame.Angles(0, 0, math.rad(sx * 6))),
      (cf, look) => {
        limb(cf, 3.0, 0.24, 0.18, look);
      },
    );
    const forearm = bone(
      `Elbow${side}`,
      upperArm,
      new CFrame(0, -3.0, 0).mul(pitch(-8)),
      (cf, look) => {
        limb(cf, 2.9, 0.2, 0.14, look);
      },
    );
    bone(`Wrist${side}`, forearm, new CFrame(0, -2.9, 0), (cf, look) => {
      LowPoly.blob(
        cf.mul(new CFrame(0, -0.15, 0)),
        new Vector3(0.45, 0.35, 0.3),
        props(knob, look),
        {
          detail: 'octa',
        },
      );
      for (let f = -1; f <= 1; f++) {
        // tres dedos con la punta clara
        const finger = cf
          .mul(new CFrame(f * 0.13, -0.2, 0))
          .mul(CFrame.Angles(math.rad(-8), 0, math.rad(f * 8)));
        LowPoly.frustum(
          finger.mul(new CFrame(0, -0.6, 0)),
          3,
          0.01,
          0.06,
          1.2,
          props(skin, look),
        );
        LowPoly.part(
          props(silent ? skin : Color3.fromRGB(150, 140, 150), look),
          {
            Size: new Vector3(0.04, 0.16, 0.04),
            CFrame: finger.mul(new CFrame(0, -1.12, 0)),
          },
        );
      }
    });
    const thigh = bone(
      `Hip${side}`,
      hips,
      new CFrame(sx * 0.55, -0.1, 0).mul(pitch(25)),
      (cf, look) => {
        limb(cf, 1.85, 0.28, 0.2, look);
      },
    );
    const shin = bone(
      `Knee${side}`,
      thigh,
      new CFrame(0, -1.85, 0).mul(pitch(-52)),
      (cf, look) => {
        limb(cf, 1.85, 0.22, 0.14, look);
      },
    );
    bone(
      `Ankle${side}`,
      shin,
      new CFrame(0, -1.85, 0).mul(pitch(27)),
      (cf, look) => {
        LowPoly.frustum(
          cf.mul(new CFrame(0, -0.12, -0.3)).mul(pitch(-90)),
          3,
          0.2,
          0.04,
          0.8,
          props(skin, look),
        ); // pie en punta
      },
    );
  }

  if (!silent) {
    // Humo negro, una luz roja en la cabeza y un contorno; en la noche silenciosa, nada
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
    const rim = new Instance('PointLight');
    rim.Color = Color3.fromRGB(150, 20, 30);
    rim.Range = 12;
    rim.Brightness = 2;
    rim.Parent = head;
    const outline = new Instance('Highlight');
    outline.FillTransparency = 1;
    outline.OutlineColor = Color3.fromRGB(110, 10, 30);
    outline.OutlineTransparency = 0.45;
    outline.DepthMode = Enum.HighlightDepthMode.Occluded;
    outline.Parent = model;
  }
  return model;
}

// Mismo aspecto, sin IA y sin padre, con la raíz anclada (server/Npcs lo mueve a mano).
export function forCutscene(position: Vector3): Model {
  const model = create(position, false);
  model.Name = 'HijoDeSolYLuna';
  model.PrimaryPart!.Anchored = true;
  return model;
}
