// La escenografía del campo (docs/direccion-arte.md, sección 4): tulipanes y margaritas en
// ramitos, matas de pasto, piedritas y árboles de algodón de azúcar. Pocos y repartidos: el
// campo tiene que sentirse vacío. Solo se ven (sin colisión), así que los pone cada cliente con
// la semilla del servidor: todos ven lo mismo en el mismo lugar.
//
// Ojo: todo sale del mismo generador (`this.random`) en un orden fijo. Si cambias el orden de
// las llamadas, la escenografía cambia de lugar (para todos igual, pero distinta a la de antes).
import { Workspace } from '@rbxts/services';
import * as LowPoly from 'common/shared/LowPoly';
import * as Config from 'game/shared/Config';
import * as Ground from 'game/shared/Ground';

const FLOWER_CLUSTERS = 70;
const TUFTS = 260;
const TREES = 16;
const STONES = 40;
const MIN_TREE_SPACING = 60;
const SPOT_ATTEMPTS = 8;
// Cada tantas piezas se espera un cuadro, para no trabar el juego mientras se construye
const PIECES_PER_FRAME = 40;
const GROUND_WAIT_SECONDS = 20;

const STEM_COLOR = Color3.fromRGB(96, 176, 110);
const BLADE_COLOR = Color3.fromRGB(120, 200, 128);
const DAISY_PETAL_COLOR = Color3.fromRGB(252, 250, 244);
const DAISY_CENTER_COLOR = Color3.fromRGB(255, 214, 90);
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

// Lugares donde no se pone nada: el refugio, el nido y las cabinas del cartero y la oculista.
const KEEP_CLEAR: { center: Vector3; radius: number }[] = [
  { center: Config.REFUGE_CENTER, radius: Config.REFUGE_RADIUS + 10 },
  { center: Config.NEST_POS, radius: 30 },
  { center: Config.NPC_CARTERO_POS, radius: 18 },
  { center: Config.NPC_OCULISTA_POS, radius: 18 },
];

function isKeptClear(x: number, z: number): boolean {
  return KEEP_CLEAR.some((zone) => new Vector2(x - zone.center.X, z - zone.center.Z).Magnitude < zone.radius);
}

interface GroundSpot {
  position: Vector3;
  normal: Vector3;
}

// Espera a que lleguen todas las losas del suelo: las cosas van justo encima.
function waitForGround(): Instance {
  const ground = Workspace.WaitForChild('Ground');
  const expectedParts = (ground.GetAttribute('Parts') as number | undefined) ?? 0;
  const startedAt = os.clock();
  while (ground.GetChildren().size() < expectedParts && os.clock() - startedAt < GROUND_WAIT_SECONDS) {
    task.wait(0.25);
  }
  return ground;
}

class ScenePlanter {
  private readonly folder: Folder;
  private readonly random: Random;
  private readonly halfField = Config.MAP_SIZE / 2 - 8;
  private piecesBuilt = 0;

  constructor(
    private readonly seed: number,
    private readonly ground: Instance,
  ) {
    this.random = new Random(math.floor(seed * 1000));
    this.folder = new Instance('Folder');
    this.folder.Name = 'Scenery';
    this.folder.Parent = Workspace;
  }

  plantEverything() {
    this.plantTrees();
    this.plantFlowerClusters();
    this.plantTufts();
    this.plantStones();
  }

  // ---------- Dónde ----------

  // Un punto del suelo lejos de las zonas despejadas. Con (x, z) dados, prueba solo ahí.
  private findSpot(fixedX?: number, fixedZ?: number): GroundSpot | undefined {
    for (let attempt = 0; attempt < SPOT_ATTEMPTS; attempt++) {
      const x = fixedX ?? this.random.NextNumber(-this.halfField, this.halfField);
      const z = fixedZ ?? this.random.NextNumber(-this.halfField, this.halfField);
      if (!isKeptClear(x, z)) {
        const hit = Workspace.Raycast(new Vector3(x, 80, z), new Vector3(0, -160, 0), Ground.raycastParams());
        if (hit?.Instance.IsDescendantOf(this.ground)) {
          return { position: hit.Position, normal: hit.Normal };
        }
      }
      if (fixedX !== undefined) {
        return undefined;
      }
    }
    return undefined;
  }

  private pickColor(colors: Color3[]): Color3 {
    return colors[this.random.NextInteger(0, colors.size() - 1)];
  }

  // Decoración: sin colisión ni consultas; solo los árboles y las piedras dan sombra.
  private decoration(color: Color3, castsShadow = false): LowPoly.PartProps {
    return {
      Color: color,
      Material: Enum.Material.SmoothPlastic,
      CanCollide: false,
      CanQuery: false,
      CanTouch: false,
      CastShadow: castsShadow,
      Parent: this.folder,
    };
  }

  private pauseNowAndThen() {
    this.piecesBuilt += 1;
    if (this.piecesBuilt % PIECES_PER_FRAME === 0) {
      task.wait();
    }
  }

  // ---------- Árboles ----------

  // Lejos unos de otros.
  private plantTrees() {
    const planted: Vector3[] = [];
    for (let attempt = 0; attempt < TREES * 3 && planted.size() < TREES; attempt++) {
      const spot = this.findSpot();
      if (!spot) {
        continue;
      }
      const isFarFromOthers = planted.every(
        (other) => other.sub(spot.position).Magnitude >= MIN_TREE_SPACING,
      );
      if (isFarFromOthers) {
        planted.push(spot.position);
        this.buildTree(spot.position);
        this.pauseNowAndThen();
      }
    }
  }

  // Tronco inclinado y dos nubes de copa (la de arriba más clara).
  private buildTree(at: Vector3) {
    const height = this.random.NextNumber(5, 8);
    const lean = CFrame.Angles(this.random.NextNumber(-0.08, 0.08), 0, this.random.NextNumber(-0.08, 0.08));
    const trunk = new CFrame(at).mul(lean).mul(new CFrame(0, height / 2, 0));
    LowPoly.part(this.decoration(TRUNK_COLOR, true), {
      Size: new Vector3(0.7, height, 0.7),
      CFrame: trunk.mul(CFrame.Angles(0, math.rad(45), 0)),
    });

    const top = trunk.mul(new CFrame(0, height / 2, 0));
    const canopyColor = this.pickColor(CANOPY_COLORS);
    LowPoly.blob(
      top.mul(new CFrame(0, 1.6, 0)),
      new Vector3(6.5, 5, 6.5),
      this.decoration(canopyColor, true),
      {
        detail: 'octa',
        jitter: 0.25,
        seed: this.random.NextInteger(1, 999),
      },
    );
    const upperOffset = new CFrame(this.random.NextNumber(-1.5, 1.5), 3.4, this.random.NextNumber(-1.5, 1.5));
    LowPoly.blob(
      top.mul(upperOffset),
      new Vector3(4, 3.4, 4),
      this.decoration(canopyColor.Lerp(new Color3(1, 1, 1), 0.2), true),
      { detail: 'octa', jitter: 0.25, seed: this.random.NextInteger(1, 999) },
    );
  }

  // ---------- Flores ----------

  // Ramitos de 3 a 6: más tulipanes donde el pasto está rosa, margaritas en el resto.
  private plantFlowerClusters() {
    for (let i = 0; i < FLOWER_CLUSTERS; i++) {
      const center = this.findSpot();
      if (!center) {
        continue;
      }
      const isPinkGrass = math.noise(center.position.X / 70, center.position.Z / 70, this.seed + 50) > 0.2;
      const flowerCount = this.random.NextInteger(3, 6);
      for (let j = 0; j < flowerCount; j++) {
        const x = center.position.X + this.random.NextNumber(-2.5, 2.5);
        const z = center.position.Z + this.random.NextNumber(-2.5, 2.5);
        const spot = this.findSpot(x, z);
        if (!spot) {
          continue;
        }
        if (isPinkGrass || this.random.NextNumber() < 0.35) {
          this.buildTulip(spot.position);
        } else {
          this.buildDaisy(spot.position);
        }
      }
      this.pauseNowAndThen();
    }
  }

  private buildTulip(at: Vector3) {
    const height = this.random.NextNumber(0.9, 1.4);
    LowPoly.part(this.decoration(STEM_COLOR), {
      Size: new Vector3(0.1, height, 0.1),
      CFrame: new CFrame(at.add(new Vector3(0, height / 2, 0))),
    });
    const petalColor = this.pickColor(TULIP_COLORS);
    LowPoly.part(this.decoration(petalColor), {
      Size: Vector3.one.mul(0.32),
      CFrame: new CFrame(at.add(new Vector3(0, height + 0.1, 0))).mul(
        CFrame.Angles(math.rad(45), this.random.NextNumber(0, 6), math.rad(45)),
      ),
    });
  }

  // Tallo, dos pétalos en cruz y el centro amarillo.
  private buildDaisy(at: Vector3) {
    const height = this.random.NextNumber(0.5, 0.8);
    const top = new CFrame(at.add(new Vector3(0, height, 0))).mul(
      CFrame.Angles(0, this.random.NextNumber(0, 6), 0),
    );
    LowPoly.part(this.decoration(STEM_COLOR), {
      Size: new Vector3(0.08, height, 0.08),
      CFrame: new CFrame(at.add(new Vector3(0, height / 2, 0))),
    });
    for (const angle of [0, 90]) {
      LowPoly.part(this.decoration(DAISY_PETAL_COLOR), {
        Size: new Vector3(0.7, 0.04, 0.16),
        CFrame: top.mul(CFrame.Angles(0, math.rad(angle), 0)),
      });
    }
    LowPoly.part(this.decoration(DAISY_CENTER_COLOR), {
      Size: new Vector3(0.18, 0.08, 0.18),
      CFrame: top.mul(new CFrame(0, 0.03, 0)),
    });
  }

  // ---------- Pasto y piedras ----------

  private plantTufts() {
    for (let i = 0; i < TUFTS; i++) {
      const spot = this.findSpot();
      if (spot) {
        this.buildTuft(spot);
        this.pauseNowAndThen();
      }
    }
  }

  // Tres hojas que salen del suelo siguiendo su inclinación.
  private buildTuft(spot: GroundSpot) {
    const alongNormal = CFrame.lookAt(spot.position, spot.position.add(spot.normal)).mul(
      CFrame.Angles(-math.pi / 2, 0, 0),
    );
    for (let k = 1; k <= 3; k++) {
      const height = this.random.NextNumber(0.6, 1.3);
      const bladeCFrame = alongNormal
        .mul(CFrame.Angles(0, k * 2.1 + this.random.NextNumber(-0.3, 0.3), 0))
        .mul(CFrame.Angles(this.random.NextNumber(-0.35, 0.35), 0, 0))
        .mul(new CFrame(0, height / 2, 0));
      const blade = LowPoly.part(this.decoration(BLADE_COLOR.Lerp(STEM_COLOR, this.random.NextNumber())), {
        Size: new Vector3(0.06, height, 0.32),
        CFrame: bladeCFrame,
      });
      blade.Name = 'Blade';
    }
  }

  private plantStones() {
    for (let i = 0; i < STONES; i++) {
      const spot = this.findSpot();
      if (!spot) {
        continue;
      }
      const size = this.random.NextNumber(0.4, 1.1);
      LowPoly.part(this.decoration(STONE_COLOR, true), {
        Size: new Vector3(size * 1.3, size, size),
        CFrame: new CFrame(spot.position.add(new Vector3(0, size * 0.25, 0))).mul(
          CFrame.Angles(
            this.random.NextNumber(0, 1),
            this.random.NextNumber(0, 6),
            this.random.NextNumber(0, 1),
          ),
        ),
      });
      this.pauseNowAndThen();
    }
  }
}

export function startScenery() {
  const seed = Ground.waitSeed();
  const ground = waitForGround();
  new ScenePlanter(seed, ground).plantEverything();
}
