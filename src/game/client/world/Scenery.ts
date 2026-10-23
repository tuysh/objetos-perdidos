// La escenografía del campo (docs/direccion-arte.md, sección 4): tulipanes y margaritas en
// ramitos, matas de pasto, piedritas y árboles de algodón de azúcar. Pocos y repartidos: el
// campo tiene que sentirse vacío. Solo se ven (sin colisión), así que los pone cada cliente con
// la semilla del servidor: todos ven lo mismo en el mismo lugar.
import { Workspace } from '@rbxts/services';
import * as LowPoly from 'common/shared/LowPoly';
import * as Config from 'game/shared/Config';
import * as Ground from 'game/shared/Ground';

const FLOWER_CLUSTERS = 70;
const TUFTS = 260;
const TREES = 16;
const STONES = 40;

const STEM_COLOR = Color3.fromRGB(96, 176, 110);
const BLADE_COLOR = Color3.fromRGB(120, 200, 128);
const TULIP_COLORS = [
  Color3.fromRGB(255, 120, 160),
  Color3.fromRGB(255, 186, 120),
  Color3.fromRGB(255, 226, 120),
  Color3.fromRGB(200, 160, 255),
];
const CANOPY_COLORS = [
  Color3.fromRGB(255, 184, 214),
  Color3.fromRGB(176, 232, 210),
  Color3.fromRGB(210, 196, 250),
  Color3.fromRGB(255, 220, 186),
];
const TRUNK_COLOR = Color3.fromRGB(222, 176, 160);
const STONE_COLOR = Color3.fromRGB(196, 190, 214);

function decoProps(
  color: Color3,
  folder: Instance,
  shadow = false,
): LowPoly.PartProps {
  return {
    Color: color,
    Material: Enum.Material.SmoothPlastic,
    CanCollide: false,
    CanQuery: false,
    CanTouch: false,
    CastShadow: shadow,
    Parent: folder,
  };
}

export function startScenery() {
  const seed = Ground.waitSeed();
  const ground = Workspace.WaitForChild('Ground');

  // Espera a que lleguen todas las losas del suelo: las cosas van justo encima
  const neededParts = (ground.GetAttribute('Parts') as number | undefined) ?? 0;
  const waitStart = os.clock();
  while (
    ground.GetChildren().size() < neededParts &&
    os.clock() - waitStart < 20
  ) {
    task.wait(0.25);
  }

  const rng = new Random(math.floor(seed * 1000));
  const half = Config.MAP_SIZE / 2 - 8;
  const folder = new Instance('Folder');
  folder.Name = 'Scenery';
  folder.Parent = Workspace;

  const avoidZones: Array<
    [
      Vector3,
      number,
    ]
  > = [
    [
      Config.REFUGE_CENTER,
      Config.REFUGE_RADIUS + 10,
    ],
    [
      Config.NEST_POS,
      30,
    ],
    [
      Config.NPC_CARTERO_POS,
      18,
    ],
    [
      Config.NPC_OCULISTA_POS,
      18,
    ],
  ];

  // Busca un punto del suelo (posición y normal) lejos del refugio, del nido y de las cabinas.
  const findSpot = (
    fixedX?: number,
    fixedZ?: number,
  ): [
    Vector3 | undefined,
    Vector3 | undefined,
  ] => {
    for (let attempt = 0; attempt < 8; attempt++) {
      const px = fixedX ?? rng.NextNumber(-half, half);
      const pz = fixedZ ?? rng.NextNumber(-half, half);
      let allowed = true;
      for (const [center, minRadius] of avoidZones) {
        if (new Vector2(px - center.X, pz - center.Z).Magnitude < minRadius) {
          allowed = false;
          break;
        }
      }
      if (allowed) {
        const hit = Workspace.Raycast(
          new Vector3(px, 80, pz),
          new Vector3(0, -160, 0),
          Ground.raycastParams(),
        );
        if (hit && hit.Instance.IsDescendantOf(ground)) {
          return [
            hit.Position,
            hit.Normal,
          ];
        }
      }
      if (fixedX !== undefined) {
        return [
          undefined,
          undefined,
        ];
      }
    }
    return [
      undefined,
      undefined,
    ];
  };

  const buildTulip = (at: Vector3) => {
    const height = rng.NextNumber(0.9, 1.4);
    LowPoly.part(decoProps(STEM_COLOR, folder), {
      Size: new Vector3(0.1, height, 0.1),
      CFrame: new CFrame(at.add(new Vector3(0, height / 2, 0))),
    });
    const petalColor =
      TULIP_COLORS[rng.NextInteger(0, TULIP_COLORS.size() - 1)];
    LowPoly.part(decoProps(petalColor, folder), {
      Size: Vector3.one.mul(0.32),
      CFrame: new CFrame(at.add(new Vector3(0, height + 0.1, 0))).mul(
        CFrame.Angles(math.rad(45), rng.NextNumber(0, 6), math.rad(45)),
      ),
    });
  };

  const buildDaisy = (at: Vector3) => {
    const height = rng.NextNumber(0.5, 0.8);
    const top = new CFrame(at.add(new Vector3(0, height, 0))).mul(
      CFrame.Angles(0, rng.NextNumber(0, 6), 0),
    );
    LowPoly.part(decoProps(STEM_COLOR, folder), {
      Size: new Vector3(0.08, height, 0.08),
      CFrame: new CFrame(at.add(new Vector3(0, height / 2, 0))),
    });
    for (const angleDeg of [
      0,
      90,
    ]) {
      LowPoly.part(decoProps(Color3.fromRGB(252, 250, 244), folder), {
        Size: new Vector3(0.7, 0.04, 0.16),
        CFrame: top.mul(CFrame.Angles(0, math.rad(angleDeg), 0)),
      });
    }
    LowPoly.part(decoProps(Color3.fromRGB(255, 214, 90), folder), {
      Size: new Vector3(0.18, 0.08, 0.18),
      CFrame: top.mul(new CFrame(0, 0.03, 0)),
    });
  };

  const buildTuft = (at: Vector3, normal: Vector3) => {
    const base = CFrame.lookAt(at, at.add(normal)).mul(
      CFrame.Angles(-math.pi / 2, 0, 0),
    ); // Y a lo largo de la normal
    for (let k = 1; k <= 3; k++) {
      const height = rng.NextNumber(0.6, 1.3);
      const bladeCf = base
        .mul(CFrame.Angles(0, k * 2.1 + rng.NextNumber(-0.3, 0.3), 0))
        .mul(CFrame.Angles(rng.NextNumber(-0.35, 0.35), 0, 0))
        .mul(new CFrame(0, height / 2, 0));
      const blade = LowPoly.part(
        decoProps(BLADE_COLOR.Lerp(STEM_COLOR, rng.NextNumber()), folder),
        {
          Size: new Vector3(0.06, height, 0.32),
          CFrame: bladeCf,
        },
      );
      blade.Name = 'Blade';
    }
  };

  const buildTree = (at: Vector3) => {
    const height = rng.NextNumber(5, 8);
    const lean = CFrame.Angles(
      rng.NextNumber(-0.08, 0.08),
      0,
      rng.NextNumber(-0.08, 0.08),
    );
    const trunkCf = new CFrame(at).mul(lean).mul(new CFrame(0, height / 2, 0));
    LowPoly.part(decoProps(TRUNK_COLOR, folder, true), {
      Size: new Vector3(0.7, height, 0.7),
      CFrame: trunkCf.mul(CFrame.Angles(0, math.rad(45), 0)),
    });
    const top = trunkCf.mul(new CFrame(0, height / 2, 0));
    const canopyColor =
      CANOPY_COLORS[rng.NextInteger(0, CANOPY_COLORS.size() - 1)];
    LowPoly.blob(
      top.mul(new CFrame(0, 1.6, 0)),
      new Vector3(6.5, 5, 6.5),
      decoProps(canopyColor, folder, true),
      {
        detail: 'octa',
        jitter: 0.25,
        seed: rng.NextInteger(1, 999),
      },
    );
    LowPoly.blob(
      top.mul(
        new CFrame(rng.NextNumber(-1.5, 1.5), 3.4, rng.NextNumber(-1.5, 1.5)),
      ),
      new Vector3(4, 3.4, 4),
      decoProps(canopyColor.Lerp(new Color3(1, 1, 1), 0.2), folder, true),
      {
        detail: 'octa',
        jitter: 0.25,
        seed: rng.NextInteger(1, 999),
      },
    );
  };

  let made = 0;
  const breathe = () => {
    made += 1;
    if (made % 40 === 0) {
      task.wait();
    }
  };

  // Árboles: lejos unos de otros
  const trees: Vector3[] = [];
  for (let attempt = 0; attempt < TREES * 3; attempt++) {
    if (trees.size() >= TREES) {
      break;
    }
    const [at] = findSpot();
    if (!at) {
      continue;
    }
    let farEnough = true;
    for (const other of trees) {
      if (other.sub(at).Magnitude < 60) {
        farEnough = false;
        break;
      }
    }
    if (farEnough) {
      trees.push(at);
      buildTree(at);
      breathe();
    }
  }

  // Ramitos: más tulipanes donde el pasto está rosa, margaritas en el resto
  for (let i = 0; i < FLOWER_CLUSTERS; i++) {
    const [center] = findSpot();
    if (!center) {
      continue;
    }
    const pinkish = math.noise(center.X / 70, center.Z / 70, seed + 50) > 0.2;
    const count = rng.NextInteger(3, 6);
    for (let j = 0; j < count; j++) {
      const [at] = findSpot(
        center.X + rng.NextNumber(-2.5, 2.5),
        center.Z + rng.NextNumber(-2.5, 2.5),
      );
      if (at) {
        if (pinkish || rng.NextNumber() < 0.35) {
          buildTulip(at);
        } else {
          buildDaisy(at);
        }
      }
    }
    breathe();
  }

  for (let i = 0; i < TUFTS; i++) {
    const [at, normal] = findSpot();
    if (at && normal) {
      buildTuft(at, normal);
      breathe();
    }
  }

  for (let i = 0; i < STONES; i++) {
    const [at] = findSpot();
    if (at) {
      const size = rng.NextNumber(0.4, 1.1);
      LowPoly.part(decoProps(STONE_COLOR, folder, true), {
        Size: new Vector3(size * 1.3, size, size),
        CFrame: new CFrame(at.add(new Vector3(0, size * 0.25, 0))).mul(
          CFrame.Angles(
            rng.NextNumber(0, 1),
            rng.NextNumber(0, 6),
            rng.NextNumber(0, 1),
          ),
        ),
      });
      breathe();
    }
  }
}
