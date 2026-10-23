// El soñador (docs/direccion-arte.md, secciones 4 y 9): el personaje de todos los jugadores en los
// dos places, en vez del avatar de Roblox. Chibi low-poly en pijama con pantuflas de conejo. El
// color del pijama, la piel, el pelo y el peinado salen del UserId: cada quien se ve siempre igual
// y distinto de los demás.
//
// Es un rig R15 de verdad (mismas partes, articulaciones y RigAttachments): las herramientas, los
// gorros cosméticos y el Animator funcionan como con un avatar normal. Las partes con nombre de R15
// son huesos invisibles; lo que se ve va soldado encima. AVATAR_ENABLED = false vuelve al avatar de
// Roblox (el Animator también lo anima).
import { Players, StarterPlayer } from '@rbxts/services';
import * as LowPoly from 'common/shared/LowPoly';

const AVATAR_ENABLED = true;
const HIP_HEIGHT = 1.35; // del suelo a la base del HumanoidRootPart (2 de alto)

const SKINS = [
  Color3.fromRGB(255, 226, 202),
  Color3.fromRGB(244, 198, 166),
  Color3.fromRGB(214, 160, 122),
  Color3.fromRGB(170, 116, 84),
  Color3.fromRGB(124, 84, 62),
  Color3.fromRGB(255, 214, 220),
];
const PAJAMAS = [
  Color3.fromRGB(255, 182, 206), // rosa
  Color3.fromRGB(196, 182, 240), // lavanda
  Color3.fromRGB(166, 224, 204), // menta
  Color3.fromRGB(176, 206, 245), // celeste
  Color3.fromRGB(255, 224, 150), // mantequilla
  Color3.fromRGB(255, 198, 172), // durazno
  Color3.fromRGB(226, 178, 236), // lila
];
const HAIR = [
  Color3.fromRGB(74, 52, 46),
  Color3.fromRGB(40, 34, 42),
  Color3.fromRGB(132, 86, 62),
  Color3.fromRGB(236, 206, 142),
  Color3.fromRGB(255, 168, 200),
  Color3.fromRGB(186, 168, 240),
  Color3.fromRGB(242, 238, 232),
];
const SLIPPERS = [
  Color3.fromRGB(252, 246, 236),
  Color3.fromRGB(255, 214, 230),
  Color3.fromRGB(214, 236, 255),
];
const HAIR_STYLES = [
  'plain',
  'pigtails',
  'bun',
  'sprout',
];

// Colores que son iguales para todos (los demás los pone paint según el UserId).
const FIXED_COLORS: Record<string, Color3> = {
  ink: Color3.fromRGB(60, 44, 56),
  white: Color3.fromRGB(255, 255, 255),
  cheek: Color3.fromRGB(255, 150, 180),
  cuff: Color3.fromRGB(252, 246, 236),
  slipperIn: Color3.fromRGB(255, 170, 196),
};

// Construye las piezas de `build` dentro de `container` y les pone el atributo Paint (qué color les toca).
function painted(container: Instance, paintKey: string, build: () => void) {
  const before = new Set(container.GetChildren());
  build();
  for (const child of container.GetChildren()) {
    if (before.has(child)) {
      continue;
    }
    child.SetAttribute('Paint', paintKey);
    const fixed = FIXED_COLORS[paintKey];
    if (fixed && child.IsA('BasePart')) {
      child.Color = fixed;
    }
  }
}

function look(
  container: Instance,
  material: Enum.Material = Enum.Material.SmoothPlastic,
): LowPoly.PartProps {
  return {
    Color: Color3.fromRGB(230, 230, 230),
    Material: material,
    Parent: container,
  };
}

// Gema: un cubo girado sobre dos ejes (manos, colitas, el chongo).
function gem(cf: CFrame, size: number, props: LowPoly.PartProps) {
  LowPoly.part(props, {
    Size: Vector3.one.mul(size),
    CFrame: cf.mul(CFrame.Angles(math.rad(45), math.rad(45), 0)),
  });
}

function buildDreamer(): Model {
  const model = new Instance('Model');
  model.Name = 'StarterCharacter';

  const bone = (name: string, size: Vector3, cf: CFrame, collides = false) => {
    const part = new Instance('Part');
    part.Name = name;
    part.Size = size;
    part.CFrame = cf;
    part.Transparency = 1;
    part.CanCollide = collides;
    part.CanQuery = collides;
    part.Massless = !collides;
    part.TopSurface = Enum.SurfaceType.Smooth;
    part.BottomSurface = Enum.SurfaceType.Smooth;
    part.Parent = model;
    return part;
  };
  // Articulación R15: Motor6D en la parte hija y los dos RigAttachment, con el pivote en `at`.
  const joint = (
    name: string,
    part0: BasePart,
    part1: BasePart,
    at: Vector3,
  ) => {
    const pivot = new CFrame(at);
    const motor = new Instance('Motor6D');
    motor.Name = name;
    motor.Part0 = part0;
    motor.Part1 = part1;
    motor.C0 = part0.CFrame.ToObjectSpace(pivot);
    motor.C1 = part1.CFrame.ToObjectSpace(pivot);
    motor.Parent = part1;
    for (const [part, offset] of [
      [
        part0,
        motor.C0,
      ],
      [
        part1,
        motor.C1,
      ],
    ] as const) {
      const attachment = new Instance('Attachment');
      attachment.Name = `${name}RigAttachment`;
      attachment.CFrame = offset;
      attachment.Parent = part;
    }
  };

  // Huesos con los nombres de R15 (pies en y = 0; el frente es -Z)
  const root = bone(
    'HumanoidRootPart',
    new Vector3(2, 2, 1),
    new CFrame(0, HIP_HEIGHT + 1, 0),
  );
  root.Massless = false;
  root.CanQuery = true;
  const lower = bone(
    'LowerTorso',
    new Vector3(1.5, 0.6, 0.95),
    new CFrame(0, 1.75, 0),
    true,
  );
  const upper = bone(
    'UpperTorso',
    new Vector3(1.6, 1.25, 0.95),
    new CFrame(0, 2.675, 0),
    true,
  );
  const head = bone(
    'Head',
    new Vector3(1.9, 1.75, 1.75),
    new CFrame(0, 4.175, 0),
    true,
  );
  joint('Root', root, lower, new Vector3(0, 1.75, 0));
  joint('Waist', lower, upper, new Vector3(0, 2.05, 0));
  joint('Neck', upper, head, new Vector3(0, 3.3, 0));

  const limbs: Array<{
    side: number;
    arm: Part;
    fore: Part;
    hand: Part;
    thigh: Part;
    shin: Part;
    foot: Part;
  }> = [];
  for (const sideName of [
    'Left',
    'Right',
  ]) {
    const sx = sideName === 'Left' ? -1 : 1;
    const arm = bone(
      `${sideName}UpperArm`,
      new Vector3(0.5, 0.72, 0.5),
      new CFrame(sx * 1.0, 2.76, 0),
    );
    const fore = bone(
      `${sideName}LowerArm`,
      new Vector3(0.46, 0.62, 0.46),
      new CFrame(sx * 1.0, 2.09, 0),
    );
    const hand = bone(
      `${sideName}Hand`,
      new Vector3(0.5, 0.42, 0.5),
      new CFrame(sx * 1.0, 1.57, 0),
    );
    const thigh = bone(
      `${sideName}UpperLeg`,
      new Vector3(0.6, 0.55, 0.6),
      new CFrame(sx * 0.42, 1.205, 0),
    );
    const shin = bone(
      `${sideName}LowerLeg`,
      new Vector3(0.55, 0.55, 0.55),
      new CFrame(sx * 0.42, 0.655, 0),
    );
    const foot = bone(
      `${sideName}Foot`,
      new Vector3(0.62, 0.36, 0.95),
      new CFrame(sx * 0.42, 0.2, -0.12),
    );
    joint(`${sideName}Shoulder`, upper, arm, new Vector3(sx * 1.0, 3.12, 0));
    joint(`${sideName}Elbow`, arm, fore, new Vector3(sx * 1.0, 2.4, 0));
    joint(`${sideName}Wrist`, fore, hand, new Vector3(sx * 1.0, 1.78, 0));
    joint(`${sideName}Hip`, lower, thigh, new Vector3(sx * 0.42, 1.48, 0));
    joint(`${sideName}Knee`, thigh, shin, new Vector3(sx * 0.42, 0.93, 0));
    joint(`${sideName}Ankle`, shin, foot, new Vector3(sx * 0.42, 0.38, 0));
    const grip = new Instance('Attachment');
    grip.Name = `${sideName}GripAttachment`;
    grip.CFrame = new CFrame(0, -0.12, 0).mul(
      CFrame.Angles(math.rad(-90), 0, 0),
    );
    grip.Parent = hand;
    limbs.push({
      side: sx,
      arm,
      fore,
      hand,
      thigh,
      shin,
      foot,
    });
  }
  for (const [name, offset] of [
    [
      'HatAttachment',
      new CFrame(0, 0.875, 0),
    ],
    [
      'HairAttachment',
      new CFrame(0, 0.875, 0),
    ],
    [
      'FaceFrontAttachment',
      new CFrame(0, 0, -0.88),
    ],
  ] as const) {
    const attachment = new Instance('Attachment');
    attachment.Name = name;
    attachment.CFrame = offset;
    attachment.Parent = head;
  }

  // Lo que se ve, hueso por hueso (cada contenedor se suelda a su hueso)
  const dress = (bonePart: BasePart, build: (container: Model) => void) => {
    const container = new Instance('Model');
    container.Name = `Look${bonePart.Name}`;
    container.Parent = model;
    build(container);
    LowPoly.attach(container, bonePart);
  };

  // Cabeza: prisma de 6 caras (una mira al frente: ahí va la cara) con pirámides arriba y abajo
  dress(head, (c) => {
    const h = new CFrame(0, 4.175, 0);
    const R = 0.95;
    const front = -R * math.cos(math.pi / 6); // plano de la cara
    painted(c, 'skin', () => {
      LowPoly.band(h, 6, R, 0.9, look(c), 0.12);
      LowPoly.frustum(h.mul(new CFrame(0, 0.6, 0)), 6, R, 0, 0.3, look(c));
      LowPoly.frustum(h.mul(new CFrame(0, -0.65, 0)), 6, 0, R, 0.4, look(c));
    });
    painted(c, 'hair', () => {
      LowPoly.band(
        h.mul(new CFrame(0, 0.38, 0.03)),
        6,
        R * 1.07,
        0.34,
        look(c, Enum.Material.Fabric),
        0.1,
      );
      LowPoly.frustum(
        h.mul(new CFrame(0, 0.75, 0.03)),
        6,
        R * 1.07,
        0,
        0.42,
        look(c, Enum.Material.Fabric),
      );
      LowPoly.part(look(c, Enum.Material.Fabric), {
        Size: new Vector3(1.5, 0.85, 0.2),
        CFrame: h.mul(new CFrame(0, 0.05, 0.86)),
      });
      for (const x of [
        -0.22,
        0,
        0.22,
      ]) {
        // flequillo
        LowPoly.triangle(
          h.mul(new Vector3(x - 0.14, 0.48, front - 0.04)),
          h.mul(new Vector3(x + 0.14, 0.48, front - 0.04)),
          h.mul(new Vector3(x, 0.24, front - 0.04)),
          look(c, Enum.Material.Fabric),
        );
      }
    });
    // Peinados: están todos; paintDreamer deja ver solo el de cada quien
    const styles: Record<string, (props: LowPoly.PartProps) => void> = {
      pigtails: (props) => {
        for (const sx of [
          -1,
          1,
        ]) {
          gem(h.mul(new CFrame(sx * 1.05, 0.05, 0.25)), 0.42, props);
        }
      },
      bun: (props) => {
        return gem(h.mul(new CFrame(0, 1.05, 0.2)), 0.48, props);
      },
      sprout: (props) => {
        return LowPoly.triangle(
          h.mul(new Vector3(-0.05, 0.95, 0)),
          h.mul(new Vector3(0.08, 0.95, 0)),
          h.mul(new Vector3(0.28, 1.45, -0.1)),
          props,
        );
      },
    };
    for (const [styleName, buildStyle] of pairs(styles)) {
      const before = new Set(c.GetChildren());
      buildStyle(look(c, Enum.Material.Fabric));
      for (const part of c.GetChildren()) {
        if (before.has(part) || !part.IsA('BasePart')) {
          continue;
        }
        part.SetAttribute('Paint', 'hair');
        part.SetAttribute('HairStyle', styleName);
        part.Transparency = 1;
      }
    }
    // La cara: ojos con brillo, boca chiquita y cachetes en las caras de los lados
    painted(c, 'ink', () => {
      for (const sx of [
        -1,
        1,
      ]) {
        LowPoly.part(look(c), {
          Size: new Vector3(0.17, 0.27, 0.06),
          CFrame: h.mul(new CFrame(sx * 0.2, 0.0, front - 0.02)),
        });
      }
      LowPoly.part(look(c), {
        Size: new Vector3(0.13, 0.035, 0.04),
        CFrame: h.mul(new CFrame(0, -0.27, front - 0.01)),
      });
    });
    painted(c, 'white', () => {
      for (const sx of [
        -1,
        1,
      ]) {
        LowPoly.part(look(c), {
          Size: new Vector3(0.06, 0.06, 0.03),
          CFrame: h
            .mul(new CFrame(sx * 0.2 + 0.04, 0.07, front - 0.055))
            .mul(CFrame.Angles(0, 0, math.rad(45))),
        });
      }
    });
    painted(c, 'cheek', () => {
      for (const sx of [
        -1,
        1,
      ]) {
        const normal = new Vector3(
          sx * math.sin(math.pi / 3),
          0,
          -math.cos(math.pi / 3),
        ); // cara de al lado
        const at = h.Position.add(normal.mul(-front + 0.01)).add(
          new Vector3(0, -0.18, 0),
        );
        LowPoly.part(look(c), {
          Size: new Vector3(0.16, 0.16, 0.03),
          CFrame: CFrame.lookAt(at, at.add(normal)).mul(
            CFrame.Angles(0, 0, math.rad(45)),
          ),
        });
      }
    });
  });

  // Pijama: torso de 6 caras con una estrellita al frente, cuello y tapa de hombros
  dress(upper, (c) => {
    const t = new CFrame(0, 2.675, 0);
    painted(c, 'pj', () => {
      LowPoly.band(t, 6, 0.86, 1.25, look(c, Enum.Material.Fabric), 0.12);
      LowPoly.frustum(
        t.mul(new CFrame(0, 0.7, 0)),
        6,
        0.86,
        0.3,
        0.16,
        look(c, Enum.Material.Fabric),
      );
    });
    painted(c, 'pjDark', () => {
      const front = -0.86 * math.cos(math.pi / 6) - 0.02;
      for (const r of [
        0,
        90,
      ]) {
        LowPoly.part(look(c), {
          Size: new Vector3(0.06, 0.34, 0.03),
          CFrame: t
            .mul(new CFrame(0.12, 0.12, front))
            .mul(CFrame.Angles(0, 0, math.rad(r + 45))),
        });
      }
    });
    painted(c, 'skin', () => {
      return LowPoly.part(look(c), {
        Size: new Vector3(0.42, 0.25, 0.42),
        CFrame: t.mul(new CFrame(0, 0.7, 0)),
      });
    });
  });
  dress(lower, (c) => {
    const p = new CFrame(0, 1.75, 0);
    painted(c, 'pants', () => {
      LowPoly.band(p, 6, 0.84, 0.6, look(c, Enum.Material.Fabric), 0.12);
      LowPoly.frustum(
        p.mul(new CFrame(0, -0.38, 0)),
        6,
        0.5,
        0.84,
        0.16,
        look(c, Enum.Material.Fabric),
      );
    });
    painted(c, 'cuff', () => {
      return LowPoly.band(
        p.mul(new CFrame(0, 0.28, 0)),
        6,
        0.88,
        0.08,
        look(c, Enum.Material.Fabric),
        0.1,
      );
    });
  });

  // Brazos, piernas y pantuflas de conejo
  for (const limb of limbs) {
    const sx = limb.side;
    dress(limb.arm, (c) => {
      return painted(c, 'pj', () => {
        return LowPoly.part(look(c, Enum.Material.Fabric), {
          Size: new Vector3(0.48, 0.74, 0.48),
          CFrame: new CFrame(sx * 1.0, 2.76, 0),
        });
      });
    });
    dress(limb.fore, (c) => {
      painted(c, 'pj', () => {
        return LowPoly.part(look(c, Enum.Material.Fabric), {
          Size: new Vector3(0.44, 0.6, 0.44),
          CFrame: new CFrame(sx * 1.0, 2.1, 0),
        });
      });
      painted(c, 'cuff', () => {
        return LowPoly.part(look(c, Enum.Material.Fabric), {
          Size: new Vector3(0.5, 0.1, 0.5),
          CFrame: new CFrame(sx * 1.0, 1.82, 0),
        });
      });
    });
    dress(limb.hand, (c) => {
      return painted(c, 'skin', () => {
        return gem(new CFrame(sx * 1.0, 1.58, 0), 0.36, look(c));
      });
    });
    dress(limb.thigh, (c) => {
      return painted(c, 'pants', () => {
        return LowPoly.part(look(c, Enum.Material.Fabric), {
          Size: new Vector3(0.56, 0.58, 0.56),
          CFrame: new CFrame(sx * 0.42, 1.2, 0),
        });
      });
    });
    dress(limb.shin, (c) => {
      painted(c, 'pants', () => {
        return LowPoly.part(look(c, Enum.Material.Fabric), {
          Size: new Vector3(0.52, 0.5, 0.52),
          CFrame: new CFrame(sx * 0.42, 0.68, 0),
        });
      });
      painted(c, 'cuff', () => {
        return LowPoly.part(look(c, Enum.Material.Fabric), {
          Size: new Vector3(0.58, 0.1, 0.58),
          CFrame: new CFrame(sx * 0.42, 0.43, 0),
        });
      });
    });
    dress(limb.foot, (c) => {
      const f = new CFrame(sx * 0.42, 0.2, -0.12);
      const earAngle = (ex: number) => {
        return CFrame.Angles(math.rad(-20), 0, math.rad(ex * -60));
      };
      painted(c, 'slipper', () => {
        LowPoly.bevelBox(
          f,
          new Vector3(0.64, 0.36, 0.98),
          0.14,
          look(c, Enum.Material.Fabric),
        );
        for (const ex of [
          -0.14,
          0.14,
        ]) {
          // orejas de conejo
          LowPoly.part(look(c, Enum.Material.Fabric), {
            Size: new Vector3(0.12, 0.42, 0.06),
            CFrame: f.mul(new CFrame(ex, 0.36, -0.22)).mul(earAngle(ex)),
          });
        }
      });
      painted(c, 'slipperIn', () => {
        for (const ex of [
          -0.14,
          0.14,
        ]) {
          LowPoly.part(look(c), {
            Size: new Vector3(0.06, 0.28, 0.02),
            CFrame: f.mul(new CFrame(ex, 0.36, -0.255)).mul(earAngle(ex)),
          });
        }
        LowPoly.part(look(c), {
          Size: new Vector3(0.08, 0.06, 0.04),
          CFrame: f.mul(new CFrame(0, 0.05, -0.5)),
        });
      });
      painted(c, 'ink', () => {
        for (const ex of [
          -0.12,
          0.12,
        ]) {
          LowPoly.part(look(c), {
            Size: new Vector3(0.05, 0.07, 0.02),
            CFrame: f.mul(new CFrame(ex, 0.11, -0.495)),
          });
        }
      });
    });
  }

  const humanoid = new Instance('Humanoid');
  humanoid.RigType = Enum.HumanoidRigType.R15;
  humanoid.AutomaticScalingEnabled = false;
  humanoid.HipHeight = HIP_HEIGHT;
  humanoid.BreakJointsOnDeath = false; // se desploma (Animator), no se despedaza
  humanoid.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None;
  humanoid.HealthDisplayType = Enum.HumanoidHealthDisplayType.AlwaysOff;
  humanoid.Parent = model;
  model.PrimaryPart = root;
  model.SetAttribute('Dreamer', true);
  return model;
}

// Colores y peinado de cada quien, siempre los mismos para el mismo UserId.
function paintDreamer(character: Model, userId: number) {
  const random = new Random(math.abs(userId) * 7 + 13);
  const pick = <T>(list: T[]) => {
    return list[random.NextInteger(0, list.size() - 1)];
  };
  const pajamas = pick(PAJAMAS);
  const colors: Record<string, Color3> = {
    skin: pick(SKINS),
    pj: pajamas,
    pjDark: pajamas.Lerp(FIXED_COLORS.ink, 0.35),
    pants: pajamas.Lerp(new Color3(1, 1, 1), 0.4),
    hair: pick(HAIR),
    slipper: pick(SLIPPERS),
  };
  const style = pick(HAIR_STYLES);
  character.SetAttribute('Tint', pajamas); // su color en el mapa
  for (const descendant of character.GetDescendants()) {
    if (!descendant.IsA('BasePart')) {
      continue;
    }
    const paintKey = descendant.GetAttribute('Paint');
    if (typeIs(paintKey, 'string') && colors[paintKey]) {
      descendant.Color = colors[paintKey];
    }
    const hairStyle = descendant.GetAttribute('HairStyle');
    if (hairStyle !== undefined) {
      descendant.Transparency = hairStyle === style ? 0 : 1;
    }
  }
}

export function startAvatar() {
  if (!AVATAR_ENABLED) {
    return;
  }
  const [ok, template] = pcall(buildDreamer);
  if (!ok) {
    warn(
      '[Avatar] no se pudo armar el soñador; se usan los avatares de Roblox:',
      template,
    );
    return;
  }
  template.Parent = StarterPlayer;
  StarterPlayer.LoadCharacterAppearance = false;
  const hook = (player: Player) => {
    player.CharacterAdded.Connect((character) => {
      return paintDreamer(character, player.UserId);
    });
    if (player.Character) {
      paintDreamer(player.Character, player.UserId);
    }
  };
  Players.PlayerAdded.Connect(hook);
  for (const player of Players.GetPlayers()) {
    hook(player);
  }
}
