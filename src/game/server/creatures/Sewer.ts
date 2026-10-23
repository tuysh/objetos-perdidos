// Alcantarilla (evento del mazo "Alcantarilla", docs/diseno-loop.md 6.1): aparece una tapa oxidada
// en el campo. Abajo hay un laberinto húmedo con agua roja. Al fondo late algo: una mejora gratis
// (+1 nivel, eliges entre 2). Al tomarla, "el Ahogado" sale del fondo y sigue tus pasos exactos.
//   · Te alcanza: no mata; te quita lo que ganaste abajo y te escupe en el campo ("la culpa cobra").
//   · Escapas: fragmento "lo_que_late", Verdad +5, Eco se deforma una etapa y esa noche tus
//     destellos tienen EVENT.Alcantarilla.beaconErr grados menos de error.
import { Players, RunService, TweenService, Workspace } from '@rbxts/services';
import { Collection } from 'common/server/Collection';
import { DayNight } from 'game/server/cycle/DayNight';
import { Dialogue } from 'game/server/npcs/Dialogue';
import { PlayerData } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import { TerrainGen } from 'game/server/world/TerrainGen';
import * as SewerChaser from 'game/shared/appearances/SewerChaser';
import * as Config from 'game/shared/Config';
import * as MapIcons from 'game/shared/MapIcons';
import {
  type ChoiceOption,
  Remotes,
  type SewerUpdate,
} from 'game/shared/Remotes';
import { SystemLines } from 'game/shared/story/SystemLines';
import { Companion } from './Companion';

const ORIGIN = Config.SEWER_ORIGIN;
const CELLS = Config.SEWER_CELLS;
const CELL_SIZE = Config.SEWER_CELL_SIZE;
const WALL_HEIGHT = 10;
const REFUGE_RETURN_CF = new CFrame(0, 4, 8);
const CATCH_DISTANCE = 4;
const CRUMB_INTERVAL = 0.25;
const HEART_DIALOGUE_ID = 'Late';
const CHOOSE_TIMEOUT = 15;
const FALLBACK_REWARD_MONEY = 300;
const TRUTH_ESCAPED = 5;

const PROMPT_TEXT = SystemLines.sewer.prompts;

interface CellOpenings {
  east: boolean;
  south: boolean;
}

interface SewerEntrance {
  model: Model;
  position: Vector3;
  id: number;
}

type SessionState = 'in' | 'choosing' | 'taken' | 'chase' | 'caught';

interface SewerSession {
  state: SessionState;
  entranceId: number;
  offer?: ChoiceOption[];
  gainedUpgrade?: Config.UpgradeId;
  crumbs: Vector3[];
  nextCrumbAt: number;
  spawnAt: number;
  chaser?: Model;
  chaserPos: Vector3;
  chaserDir: Vector3;
  crumbIndex: number;
}

function livingRoot(player: Player): BasePart | undefined {
  const character = player.Character;
  const humanoid = character?.FindFirstChildOfClass('Humanoid');
  const root = character?.FindFirstChild('HumanoidRootPart') as
    | BasePart
    | undefined;
  return humanoid && root && humanoid.Health > 0 ? root : undefined;
}

function teleport(player: Player, to: CFrame) {
  player.Character?.PivotTo(to);
}

function makePart(
  parent: Instance,
  size: Vector3,
  cf: CFrame,
  color: Color3,
  material: Enum.Material = Enum.Material.SmoothPlastic,
  name = 'Part',
): Part {
  const part = new Instance('Part');
  part.Name = name;
  part.Size = size;
  part.CFrame = cf;
  part.Color = color;
  part.Material = material;
  part.Anchored = true;
  part.TopSurface = Enum.SurfaceType.Smooth;
  part.BottomSurface = Enum.SurfaceType.Smooth;
  part.Parent = parent;
  return part;
}

function makeGhost(part: Part): Part {
  part.CanCollide = false;
  part.CanQuery = false;
  part.CanTouch = false;
  return part;
}

function addPrompt(
  parent: Instance,
  actionText: string,
  objectText: string,
  holdSeconds: number,
  onTriggered: (player: Player) => void,
): ProximityPrompt {
  const prompt = new Instance('ProximityPrompt');
  prompt.ActionText = actionText;
  prompt.ObjectText = objectText;
  prompt.KeyboardKeyCode = Enum.KeyCode.E;
  prompt.HoldDuration = holdSeconds;
  prompt.MaxActivationDistance = 8;
  prompt.RequiresLineOfSight = false;
  prompt.Parent = parent;
  prompt.Triggered.Connect(onTriggered);
  return prompt;
}

function cellCenter(i: number, j: number): Vector3 {
  return ORIGIN.add(
    new Vector3((i - 0.5) * CELL_SIZE, 0, (j - 0.5) * CELL_SIZE),
  );
}

function cellKey(i: number, j: number): number {
  return i - 1 + (j - 1) * CELLS;
}

function flatInSewer(position: Vector3): Vector3 {
  return new Vector3(position.X, ORIGIN.Y + 0.5, position.Z);
}

// Laberinto (backtracker con pila explícita) -------------------------------------------------

function carveMaze(): CellOpenings[] {
  const cells: CellOpenings[] = [];
  for (let k = 0; k < CELLS * CELLS; k++) {
    cells.push({
      east: false,
      south: false,
    });
  }
  const visited = new Set<number>([
    cellKey(1, 1),
  ]);
  const stack: Array<
    [
      number,
      number,
    ]
  > = [
    [
      1,
      1,
    ],
  ];
  const directions: ReadonlyArray<
    [
      number,
      number,
    ]
  > = [
    [
      1,
      0,
    ],
    [
      -1,
      0,
    ],
    [
      0,
      1,
    ],
    [
      0,
      -1,
    ],
  ];

  while (stack.size() > 0) {
    const [ci, cj] = stack[stack.size() - 1];
    const neighbors: Array<
      [
        number,
        number,
        number,
        number,
      ]
    > = [];
    for (const [di, dj] of directions) {
      const ni = ci + di;
      const nj = cj + dj;
      if (
        ni >= 1 &&
        ni <= CELLS &&
        nj >= 1 &&
        nj <= CELLS &&
        !visited.has(cellKey(ni, nj))
      ) {
        neighbors.push([
          ni,
          nj,
          di,
          dj,
        ]);
      }
    }
    if (neighbors.size() === 0) {
      stack.pop();
      continue;
    }
    const [ni, nj, di, dj] = neighbors[math.random(0, neighbors.size() - 1)];
    if (di === 1) {
      cells[cellKey(ci, cj)].east = true;
    } else if (di === -1) {
      cells[cellKey(ni, nj)].east = true;
    } else if (dj === 1) {
      cells[cellKey(ci, cj)].south = true;
    } else {
      cells[cellKey(ni, nj)].south = true;
    }

    visited.add(cellKey(ni, nj));
    stack.push([
      ni,
      nj,
    ]);
  }
  return cells;
}

function openNeighbors(
  cells: CellOpenings[],
  i: number,
  j: number,
): Array<
  [
    number,
    number,
  ]
> {
  const result: Array<
    [
      number,
      number,
    ]
  > = [];
  if (cells[cellKey(i, j)].east) {
    result.push([
      i + 1,
      j,
    ]);
  }
  if (cells[cellKey(i, j)].south) {
    result.push([
      i,
      j + 1,
    ]);
  }
  if (i > 1 && cells[cellKey(i - 1, j)].east) {
    result.push([
      i - 1,
      j,
    ]);
  }
  if (j > 1 && cells[cellKey(i, j - 1)].south) {
    result.push([
      i,
      j - 1,
    ]);
  }
  return result;
}

// Celda más lejana desde (1, 1) por búsqueda en anchura.
function farthestCell(cells: CellOpenings[]): [
  number,
  number,
] {
  const distances = new Map<number, number>([
    [
      cellKey(1, 1),
      0,
    ],
  ]);
  const queue: Array<
    [
      number,
      number,
    ]
  > = [
    [
      1,
      1,
    ],
  ];
  let head = 0;
  let best: [
    number,
    number,
  ] = [
    1,
    1,
  ];
  let bestDist = 0;

  while (head < queue.size()) {
    const current = queue[head];
    head += 1;
    const dist = distances.get(cellKey(current[0], current[1])) ?? 0;
    if (dist > bestDist) {
      best = current;
      bestDist = dist;
    }
    for (const neighbor of openNeighbors(cells, current[0], current[1])) {
      const nKey = cellKey(neighbor[0], neighbor[1]);
      if (!distances.has(nKey)) {
        distances.set(nKey, dist + 1);
        queue.push(neighbor);
      }
    }
  }
  return best;
}

class SewerMaze {
  private entrance?: SewerEntrance;
  private appearances = 0;
  private readonly usedAppearance = new Map<Player, number>();
  private readonly sessions = new Map<Player, SewerSession>();
  private readonly flickeringLights: PointLight[] = [];
  private startCFrame = new CFrame();
  private exitPosition = Vector3.zero;
  private goalPosition = Vector3.zero;

  start() {
    this.buildMaze();

    // La elección del premio usa la caja de diálogo (sin modelo: no hay límite de distancia).
    Dialogue.define(HEART_DIALOGUE_ID, {
      speaker: SystemLines.sewer.heartSpeaker,
      choose: (player, optionId) => {
        const session = this.sessions.get(player);
        if (!session?.offer) {
          return;
        }
        for (const option of session.offer) {
          if (option.id === optionId) {
            this.giveReward(player, session, optionId as Config.UpgradeId);
            return;
          }
        }
      },
    });

    DayNight.nightStarted.connect(() => {
      this.removeEntrance();
      // La alcantarilla no es escondite: quien no tomó el premio sale escupido al anochecer.
      for (const [player, session] of this.sessions) {
        if (session.state === 'in') {
          this.endSession(player);
          teleport(player, REFUGE_RETURN_CF);
          Remotes.Notify.fireClient(player, SystemLines.sewer.spitOut);
        }
      }
    });

    Players.PlayerRemoving.Connect((player) => {
      this.endSession(player);
      this.usedAppearance.delete(player);
    });

    RunService.Heartbeat.Connect((dt) => {
      return this.onHeartbeat(dt);
    });

    task.spawn(() => {
      while (true) {
        task.wait(0.12);
        for (const light of this.flickeringLights) {
          if (math.random() < 0.25) {
            light.Enabled = math.random() < 0.6;
          }
        }
      }
    });
  }

  removeEntrance() {
    if (this.entrance) {
      this.entrance.model.Destroy();
      this.entrance = undefined;
    }
  }

  placeEntrance() {
    this.removeEntrance();
    const half = Config.MAP_SIZE / 2 - Config.MAP_MARGIN;
    let x = 0;
    let z = 0;
    for (let attempt = 1; attempt <= 40; attempt++) {
      x = math.random(-half, half);
      z = math.random(-half, half);
      if (
        new Vector3(x, 0, z).sub(Config.REFUGE_CENTER).Magnitude >
        Config.REFUGE_RADIUS + 40
      ) {
        break;
      }
    }
    const y = TerrainGen.groundAt(x, z);
    const position = new Vector3(x, y, z);
    this.appearances += 1;
    const entranceId = this.appearances;

    const model = new Instance('Model');
    model.Name = 'Alcantarilla';

    const disc = makePart(
      model,
      new Vector3(0.35, 4.5, 4.5),
      new CFrame(position.add(new Vector3(0, 0.1, 0))).mul(
        CFrame.Angles(0, 0, math.rad(90)),
      ),
      Color3.fromRGB(62, 38, 26),
      Enum.Material.CorrodedMetal,
      'Tapa',
    );
    disc.Shape = Enum.PartType.Cylinder;

    for (const k of [
      -1,
      0,
      1,
    ]) {
      makePart(
        model,
        new Vector3(2.6, 0.05, 0.25),
        new CFrame(position.add(new Vector3(0, 0.29, k * 0.8))),
        Color3.fromRGB(15, 8, 6),
        Enum.Material.SmoothPlastic,
        'Ranura',
      );
    }

    const vent = makeGhost(
      makePart(
        model,
        new Vector3(2, 0.2, 2),
        new CFrame(position.add(new Vector3(0, 0.4, 0))),
        new Color3(0, 0, 0),
        Enum.Material.SmoothPlastic,
        'Vent',
      ),
    );
    MapIcons.add(vent, 'sewer');
    vent.Transparency = 1;

    const light = new Instance('PointLight');
    light.Color = Color3.fromRGB(120, 10, 10);
    light.Brightness = 0.6;
    light.Range = 7;
    light.Parent = vent;

    const steam = new Instance('ParticleEmitter');
    steam.Color = new ColorSequence(Color3.fromRGB(110, 15, 15));
    steam.Rate = 4;
    steam.Lifetime = new NumberRange(3, 5);
    steam.Speed = new NumberRange(0.5, 1.2);
    steam.SpreadAngle = new Vector2(15, 15);
    steam.Size = new NumberSequence(1, 3.5);
    steam.Transparency = new NumberSequence(0.6, 1);
    steam.RotSpeed = new NumberRange(-20, 20);
    steam.EmissionDirection = Enum.NormalId.Top;
    steam.Parent = vent;

    addPrompt(vent, PROMPT_TEXT.enter, PROMPT_TEXT.sewerObject, 1, (player) => {
      this.enter(player, entranceId);
    });

    model.Parent = Workspace;
    this.entrance = {
      model,
      position,
      id: entranceId,
    };
    Remotes.Notify.fireAll(SystemLines.sewer.smell);
  }

  enter(player: Player, id: number) {
    if (!this.entrance || this.entrance.id !== id) {
      return;
    }
    if (
      this.sessions.has(player) ||
      this.usedAppearance.get(player) === id ||
      !livingRoot(player)
    ) {
      return;
    }

    this.usedAppearance.set(player, id);
    this.sessions.set(player, {
      state: 'in',
      entranceId: id,
      crumbs: [],
      nextCrumbAt: 0,
      spawnAt: 0,
      chaserPos: Vector3.zero,
      chaserDir: new Vector3(0, 0, -1),
      crumbIndex: 0,
    });

    teleport(player, this.startCFrame);
    Remotes.SewerState.fireClient(player, {
      state: 'enter',
    });

    Collection.addCounter(player, 'sewerVisits', 1);
    if (Collection.counter(player, 'sewerVisits') >= 10) {
      Collection.award(player, 'alcantarilla_10');
      Collection.giveSkin(player, 'lampara_verde');
    }
  }

  take(player: Player) {
    const session = this.sessions.get(player);
    const root = livingRoot(player);
    if (!session || session.state !== 'in' || !root) {
      return;
    }
    if (root.Position.sub(this.goalPosition).Magnitude > 12) {
      return;
    }

    const profile = PlayerData.get(player);
    if (!profile) {
      return;
    }

    const upgradeIds: Config.UpgradeId[] = [];
    for (const id of Config.UPGRADE_ORDER) {
      const def = Config.UPGRADES[id];
      if (def && (profile.upgrades[id] ?? 0) < def.costs.size()) {
        upgradeIds.push(id);
      }
    }

    session.state = 'choosing';
    if (upgradeIds.size() === 0) {
      this.giveReward(player, session, undefined);
      return;
    }

    // Dos mejoras al azar para elegir en la caja de diálogo.
    const picks: ChoiceOption[] = [];
    while (picks.size() < math.min(2, upgradeIds.size())) {
      const index = math.random(0, upgradeIds.size() - 1);
      const id = upgradeIds.remove(index)!;
      picks.push({
        id,
        label: Config.UPGRADES[id].name,
      });
    }
    session.offer = picks;
    Dialogue.send(
      player,
      HEART_DIALOGUE_ID,
      [
        SystemLines.sewer.choose,
      ],
      picks,
    );

    // Si no elige en 15 s, se lleva la primera.
    task.delay(CHOOSE_TIMEOUT, () => {
      if (
        this.sessions.get(player) === session &&
        session.state === 'choosing'
      ) {
        Dialogue.close(player);
        this.giveReward(player, session, picks[0].id as Config.UpgradeId);
      }
    });
  }

  climb(player: Player) {
    const session = this.sessions.get(player);
    const root = livingRoot(player);
    if (!session || !root || session.state === 'caught') {
      return;
    }
    if (root.Position.sub(this.exitPosition).Magnitude > 12) {
      return;
    }

    const destination = this.surfaceCFrame(session);
    if (session.state === 'in' || session.state === 'choosing') {
      this.endSession(player);
      teleport(player, destination);
      return;
    }

    this.endSession(player, {
      state: 'escaped',
    });
    teleport(player, destination);
    Collection.award(player, 'alcantarilla');
    Collection.rollCollectible(player, 0.5);
    Companion.deform(player);
    Remotes.Notify.fireClient(player, SystemLines.sewer.leftBehind);

    // Escapaste con lo que late.
    Run.fragment('lo_que_late');
    Run.addMeter(TRUTH_ESCAPED);
    if (!Run.nightFlags.beaconErrorBonus) {
      Run.nightFlags.beaconErrorBonus = new Map<number, number>();
    }
    const bonusMap = Run.nightFlags.beaconErrorBonus;
    bonusMap.set(
      player.UserId,
      (bonusMap.get(player.UserId) ?? 0) + Config.EVENT.Alcantarilla.beaconErr,
    );
  }

  private giveReward(
    player: Player,
    session: SewerSession,
    upgradeId?: Config.UpgradeId,
  ) {
    const profile = PlayerData.get(player);
    if (!profile || session.state !== 'choosing') {
      return;
    }

    let rewardName: string;
    const def =
      upgradeId !== undefined ? Config.UPGRADES[upgradeId] : undefined;
    if (
      upgradeId !== undefined &&
      def &&
      (profile.upgrades[upgradeId] ?? 0) < def.costs.size()
    ) {
      profile.upgrades[upgradeId] = (profile.upgrades[upgradeId] ?? 0) + 1;
      session.gainedUpgrade = upgradeId;
      rewardName = def.name;
    } else {
      profile.money += FALLBACK_REWARD_MONEY;
      rewardName = `$${FALLBACK_REWARD_MONEY}`;
    }
    PlayerData.sync(player);

    session.state = 'taken';
    session.crumbs = [];
    session.nextCrumbAt = 0;
    session.spawnAt = os.clock() + Config.SEWER_CHASE_DELAY;
    Remotes.SewerState.fireClient(player, {
      state: 'reward',
      name: rewardName,
    });
  }

  private surfaceCFrame(session: SewerSession): CFrame {
    if (this.entrance && this.entrance.id === session.entranceId) {
      return new CFrame(this.entrance.position.add(new Vector3(4, 3, 0)));
    }
    return REFUGE_RETURN_CF;
  }

  private endSession(player: Player, update?: SewerUpdate) {
    const session = this.sessions.get(player);
    if (!session) {
      return;
    }
    session.chaser?.Destroy();
    session.chaser = undefined;
    this.sessions.delete(player);
    if (update) {
      Remotes.SewerState.fireClient(player, update);
    }
  }

  private onCaught(player: Player, session: SewerSession) {
    session.state = 'caught';
    session.chaser?.Destroy();
    session.chaser = undefined;

    const profile = PlayerData.get(player);
    let lostMessage = SystemLines.sewer.caughtNothing;
    const gained = session.gainedUpgrade;
    if (
      profile &&
      gained !== undefined &&
      (profile.upgrades[gained] ?? 0) > 0
    ) {
      profile.upgrades[gained] -= 1; // lo que ganaste abajo se queda abajo
      lostMessage = SystemLines.sewer.caughtLost(Config.UPGRADES[gained].name);
      PlayerData.sync(player);
    }

    Remotes.SewerState.fireClient(player, {
      state: 'caught',
      lines: [
        SystemLines.sewer.caught,
        lostMessage,
      ],
    });
    Collection.award(player, 'ambicion');

    task.delay(3.5, () => {
      if (this.sessions.get(player) === session) {
        this.sessions.delete(player);
        teleport(player, this.surfaceCFrame(session));
        Remotes.Notify.fireClient(player, SystemLines.sewer.spitOut);
      }
    });
  }

  private onHeartbeat(dt: number) {
    const now = os.clock();
    for (const [player, session] of this.sessions) {
      const root = livingRoot(player);
      if (!root) {
        this.endSession(player);
        continue;
      }
      if (session.state === 'taken' || session.state === 'chase') {
        if (now >= session.nextCrumbAt) {
          session.nextCrumbAt = now + CRUMB_INTERVAL;
          session.crumbs.push(root.Position);
        }
        if (session.state === 'taken' && now >= session.spawnAt) {
          session.state = 'chase';
          session.crumbIndex = 0;
          session.chaserPos = flatInSewer(this.goalPosition);
          session.chaserDir = new Vector3(0, 0, -1);
          session.chaser = SewerChaser.create(
            tostring(player.UserId),
            session.chaserPos,
          );
          Remotes.SewerState.fireClient(player, {
            state: 'chase',
          });
        } else if (session.state === 'chase') {
          this.stepChaser(player, session, root, dt, now);
        }
      }
    }
  }

  private stepChaser(
    player: Player,
    session: SewerSession,
    root: BasePart,
    dt: number,
    now: number,
  ) {
    let remainingStep = Config.SEWER_CHASER_SPEED * dt;
    let pos = session.chaserPos;

    while (remainingStep > 0 && session.crumbIndex < session.crumbs.size()) {
      const delta = flatInSewer(session.crumbs[session.crumbIndex]).sub(pos);
      const dist = delta.Magnitude;
      if (dist <= remainingStep) {
        pos = pos.add(delta);
        remainingStep -= dist;
        session.crumbIndex += 1;
      } else {
        pos = pos.add(delta.Unit.mul(remainingStep));
        remainingStep = 0;
      }
      if (dist > 0.05) {
        session.chaserDir = delta.Unit;
      }
    }

    session.chaserPos = pos;
    const bob = math.abs(math.sin(now * 9)) * 0.35;
    const jitter = CFrame.Angles(
      math.rad(math.random(-5, 5)),
      math.rad(math.random(-7, 7)),
      math.rad(math.random(-5, 5)),
    );
    session.chaser?.PivotTo(
      CFrame.lookAt(pos, pos.add(session.chaserDir))
        .mul(new CFrame(0, bob, 0))
        .mul(jitter),
    );

    if (flatInSewer(root.Position).sub(pos).Magnitude < CATCH_DISTANCE) {
      this.onCaught(player, session);
    }
  }

  private buildMaze() {
    const folder = new Instance('Folder');
    folder.Name = 'Sewer';

    const cells = carveMaze();
    const totalWidth = CELLS * CELL_SIZE;
    const wallColor = Color3.fromRGB(52, 46, 40);
    const floorColor = Color3.fromRGB(38, 34, 30);
    const slate = Enum.Material.Slate;
    const mid = ORIGIN.add(new Vector3(totalWidth / 2, 0, totalWidth / 2));

    makePart(
      folder,
      new Vector3(totalWidth + 2, 2, totalWidth + 2),
      new CFrame(mid.add(new Vector3(0, -1, 0))),
      floorColor,
      slate,
      'Floor',
    );
    makePart(
      folder,
      new Vector3(totalWidth + 2, 2, totalWidth + 2),
      new CFrame(mid.add(new Vector3(0, WALL_HEIGHT + 1, 0))),
      Color3.fromRGB(30, 27, 24),
      slate,
      'Ceiling',
    );
    makePart(
      folder,
      new Vector3(1, WALL_HEIGHT, totalWidth + 1),
      new CFrame(ORIGIN.add(new Vector3(0, WALL_HEIGHT / 2, totalWidth / 2))),
      wallColor,
      slate,
      'Wall',
    );
    makePart(
      folder,
      new Vector3(totalWidth + 1, WALL_HEIGHT, 1),
      new CFrame(ORIGIN.add(new Vector3(totalWidth / 2, WALL_HEIGHT / 2, 0))),
      wallColor,
      slate,
      'Wall',
    );

    const waterColor = Color3.fromRGB(70, 0, 0);
    const addWaterSlab = (size: Vector3, pos: Vector3) => {
      const slab = makeGhost(
        makePart(
          folder,
          size,
          new CFrame(pos.add(new Vector3(0, 0.15, 0))),
          waterColor,
          Enum.Material.Glass,
          'Water',
        ),
      );
      slab.Transparency = 0.15;
      slab.Reflectance = 0.2;
    };

    const goal = farthestCell(cells);
    for (let j = 1; j <= CELLS; j++) {
      for (let i = 1; i <= CELLS; i++) {
        const cell = cells[cellKey(i, j)];
        const center = cellCenter(i, j);
        if (!cell.east) {
          makePart(
            folder,
            new Vector3(1, WALL_HEIGHT, CELL_SIZE + 1),
            new CFrame(
              ORIGIN.add(
                new Vector3(
                  i * CELL_SIZE,
                  WALL_HEIGHT / 2,
                  (j - 0.5) * CELL_SIZE,
                ),
              ),
            ),
            wallColor,
            slate,
            'Wall',
          );
        } else {
          addWaterSlab(
            new Vector3(CELL_SIZE, 0.3, 3),
            center.add(new Vector3(CELL_SIZE / 2, 0, 0)),
          );
        }
        if (!cell.south) {
          makePart(
            folder,
            new Vector3(CELL_SIZE + 1, WALL_HEIGHT, 1),
            new CFrame(
              ORIGIN.add(
                new Vector3(
                  (i - 0.5) * CELL_SIZE,
                  WALL_HEIGHT / 2,
                  j * CELL_SIZE,
                ),
              ),
            ),
            wallColor,
            slate,
            'Wall',
          );
        } else {
          addWaterSlab(
            new Vector3(3, 0.3, CELL_SIZE),
            center.add(new Vector3(0, 0, CELL_SIZE / 2)),
          );
        }
        addWaterSlab(new Vector3(4, 0.3, 4), center);

        const isStartOrGoal =
          (i === 1 && j === 1) || (i === goal[0] && j === goal[1]);
        if (!isStartOrGoal && math.random() < 1 / 6) {
          const offset = new Vector3(
            math.random(-3, 3),
            WALL_HEIGHT - 0.2,
            math.random(-3, 3),
          );
          const lamp = makeGhost(
            makePart(
              folder,
              new Vector3(0.6, 0.3, 0.6),
              new CFrame(center.add(offset)),
              Color3.fromRGB(120, 40, 20),
              Enum.Material.Neon,
              'Lamp',
            ),
          );
          const light = new Instance('PointLight');
          light.Range = 8;
          light.Brightness = 0.4;
          light.Color =
            math.random() < 0.5
              ? Color3.fromRGB(200, 40, 25)
              : Color3.fromRGB(210, 100, 40);
          light.Parent = lamp;
          if (math.random() < 0.4) {
            this.flickeringLights.push(light);
          }
        }
      }
    }

    // Inicio: escalera contra el muro oeste de (1, 1) y una tapa en el techo.
    const start = cellCenter(1, 1);
    const rust = Color3.fromRGB(70, 42, 28);
    const ladderX = ORIGIN.X + 0.8;
    for (const dz of [
      -0.9,
      0.9,
    ]) {
      makePart(
        folder,
        new Vector3(0.25, WALL_HEIGHT, 0.25),
        new CFrame(ladderX, ORIGIN.Y + WALL_HEIGHT / 2, start.Z + dz),
        rust,
        Enum.Material.CorrodedMetal,
        'Ladder',
      );
    }
    for (let y = 1; y <= WALL_HEIGHT - 1; y += 1.2) {
      makePart(
        folder,
        new Vector3(0.2, 0.15, 1.8),
        new CFrame(ladderX, ORIGIN.Y + y, start.Z),
        rust,
        Enum.Material.CorrodedMetal,
        'Rung',
      );
    }

    const hatch = makeGhost(
      makePart(
        folder,
        new Vector3(0.3, 3, 3),
        new CFrame(ladderX + 1, ORIGIN.Y + WALL_HEIGHT - 0.1, start.Z).mul(
          CFrame.Angles(0, 0, math.rad(90)),
        ),
        rust,
        Enum.Material.CorrodedMetal,
        'Hatch',
      ),
    );
    hatch.Shape = Enum.PartType.Cylinder;

    const hatchGlow = new Instance('PointLight');
    hatchGlow.Range = 10;
    hatchGlow.Brightness = 0.3;
    hatchGlow.Color = Color3.fromRGB(200, 170, 130);
    hatchGlow.Parent = hatch;

    this.exitPosition = new Vector3(ladderX + 0.5, ORIGIN.Y + 3.5, start.Z);
    const exitPart = makeGhost(
      makePart(
        folder,
        Vector3.one,
        new CFrame(this.exitPosition),
        rust,
        Enum.Material.SmoothPlastic,
        'Exit',
      ),
    );
    exitPart.Transparency = 1;
    addPrompt(
      exitPart,
      PROMPT_TEXT.climb,
      PROMPT_TEXT.ladderObject,
      0,
      (player) => {
        this.climb(player);
      },
    );
    this.startCFrame = new CFrame(start.add(new Vector3(1, 3, 0))).mul(
      CFrame.Angles(0, math.rad(-90), 0),
    );

    // Premio: algo que late.
    this.goalPosition = cellCenter(goal[0], goal[1]);
    const heart = makeGhost(
      makePart(
        folder,
        new Vector3(1.6, 1.6, 1.6),
        new CFrame(this.goalPosition.add(new Vector3(0, 1.4, 0))),
        Color3.fromRGB(225, 180, 165),
        Enum.Material.Neon,
        PROMPT_TEXT.heartObject,
      ),
    );
    heart.Shape = Enum.PartType.Ball;
    heart.Transparency = 0.2;

    const heartLight = new Instance('PointLight');
    heartLight.Range = 9;
    heartLight.Brightness = 0.5;
    heartLight.Color = Color3.fromRGB(230, 150, 140);
    heartLight.Parent = heart;

    const beat = new TweenInfo(
      0.45,
      Enum.EasingStyle.Sine,
      Enum.EasingDirection.InOut,
      -1,
      true,
      0.3,
    );
    TweenService.Create(heart, beat, {
      Size: new Vector3(1.95, 1.8, 1.9),
      Transparency: 0.45,
    }).Play();
    TweenService.Create(heartLight, beat, {
      Brightness: 0.15,
    }).Play();
    addPrompt(
      heart,
      PROMPT_TEXT.take,
      PROMPT_TEXT.heartObject,
      0.6,
      (player) => {
        this.take(player);
      },
    );

    folder.Parent = Workspace;
  }
}

export const Sewer = new SewerMaze();
