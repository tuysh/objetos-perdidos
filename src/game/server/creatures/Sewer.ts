// Alcantarilla (evento del mazo "Alcantarilla", docs/diseno-loop.md 6.1): aparece una tapa oxidada
// en el campo. Abajo hay un laberinto húmedo con agua roja. Al fondo late algo: una mejora gratis
// (+1 nivel, eliges entre 2). Al tomarla, "el Ahogado" sale del fondo y sigue tus pasos exactos.
//   · Te alcanza: no mata; te quita lo que ganaste abajo y te escupe en el campo ("la culpa cobra").
//   · Escapas: fragmento "lo_que_late", Verdad +5, Eco se deforma una etapa y esa noche tus
//     destellos tienen EVENT.Alcantarilla.beaconErr grados menos de error.
import { Players, RunService, Workspace } from '@rbxts/services';
import { Collection } from 'common/server/Collection';
import { DayNight } from 'game/server/cycle/DayNight';
import { Dialogue } from 'game/server/npcs/Dialogue';
import { PlayerData } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import { TerrainGen } from 'game/server/world/TerrainGen';
import * as SewerChaser from 'game/shared/appearances/SewerChaser';
import * as Config from 'game/shared/Config';
import { type ChoiceOption, Remotes, type SewerUpdate } from 'game/shared/Remotes';
import { SystemLines } from 'game/shared/story/SystemLines';
import { Companion } from './Companion';
import { buildEntrance, SewerBuilder } from './sewer/SewerBuilding';

const ORIGIN = Config.SEWER_ORIGIN;
const REFUGE_RETURN_CF = new CFrame(0, 4, 8);
const CATCH_DISTANCE = 4;
const CRUMB_INTERVAL = 0.25;
const HEART_DIALOGUE_ID = 'Late';
const CHOOSE_TIMEOUT = 15;
const FALLBACK_REWARD_MONEY = 300;
const TRUTH_ESCAPED = 5;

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
  const root = character?.FindFirstChild('HumanoidRootPart') as BasePart | undefined;
  return humanoid && root && humanoid.Health > 0 ? root : undefined;
}

function teleport(player: Player, to: CFrame) {
  player.Character?.PivotTo(to);
}

function flatInSewer(position: Vector3): Vector3 {
  return new Vector3(position.X, ORIGIN.Y + 0.5, position.Z);
}

class SewerMaze {
  private entrance?: SewerEntrance;
  private appearances = 0;
  private readonly usedAppearance = new Map<Player, number>();
  private readonly sessions = new Map<Player, SewerSession>();
  private flickeringLights: PointLight[] = [];
  private startCFrame = new CFrame();
  private exitPosition = Vector3.zero;
  private goalPosition = Vector3.zero;

  start() {
    const built = new SewerBuilder().build({
      onClimb: (player) => this.climb(player),
      onTakeHeart: (player) => this.take(player),
    });
    this.flickeringLights = built.flickeringLights;
    this.startCFrame = built.startCFrame;
    this.exitPosition = built.exitPosition;
    this.goalPosition = built.goalPosition;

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

    RunService.Heartbeat.Connect((dt) => this.onHeartbeat(dt));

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

  // Una tapa en algún lugar del campo, lejos del refugio. Cada aparición tiene su número: un
  // jugador baja una sola vez por aparición.
  placeEntrance() {
    this.removeEntrance();
    const position = this.randomFieldSpotAwayFromRefuge();
    this.appearances += 1;
    const entranceId = this.appearances;
    const model = buildEntrance(position, (player) => this.enter(player, entranceId));
    model.Parent = Workspace;
    this.entrance = { model, position, id: entranceId };
    Remotes.Notify.fireAll(SystemLines.sewer.smell);
  }

  private randomFieldSpotAwayFromRefuge(): Vector3 {
    const half = Config.MAP_SIZE / 2 - Config.MAP_MARGIN;
    let x = 0;
    let z = 0;
    for (let attempt = 1; attempt <= 40; attempt++) {
      x = math.random(-half, half);
      z = math.random(-half, half);
      if (new Vector3(x, 0, z).sub(Config.REFUGE_CENTER).Magnitude > Config.REFUGE_RADIUS + 40) {
        break;
      }
    }
    return new Vector3(x, TerrainGen.groundAt(x, z), z);
  }

  enter(player: Player, id: number) {
    if (!this.entrance || this.entrance.id !== id) {
      return;
    }
    if (this.sessions.has(player) || this.usedAppearance.get(player) === id || !livingRoot(player)) {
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
    Remotes.SewerState.fireClient(player, { state: 'enter' });

    Collection.addCounter(player, 'sewerVisits', 1);
    if (Collection.counter(player, 'sewerVisits') >= 10) {
      Collection.award(player, 'alcantarilla_10');
      Collection.giveSkin(player, 'lampara_verde');
    }
  }

  take(player: Player) {
    const session = this.sessions.get(player);
    const root = livingRoot(player);
    if (session?.state !== 'in' || !root) {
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
      picks.push({ id, label: Config.UPGRADES[id].name });
    }
    session.offer = picks;
    Dialogue.send(player, HEART_DIALOGUE_ID, [SystemLines.sewer.choose], picks);

    // Si no elige en 15 s, se lleva la primera.
    task.delay(CHOOSE_TIMEOUT, () => {
      if (this.sessions.get(player) === session && session.state === 'choosing') {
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

    this.endSession(player, { state: 'escaped' });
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
    bonusMap.set(player.UserId, (bonusMap.get(player.UserId) ?? 0) + Config.EVENT.Alcantarilla.beaconErr);
  }

  private giveReward(player: Player, session: SewerSession, upgradeId?: Config.UpgradeId) {
    const profile = PlayerData.get(player);
    if (!profile || session.state !== 'choosing') {
      return;
    }

    let rewardName: string;
    const def = upgradeId !== undefined ? Config.UPGRADES[upgradeId] : undefined;
    if (upgradeId !== undefined && def && (profile.upgrades[upgradeId] ?? 0) < def.costs.size()) {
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
    Remotes.SewerState.fireClient(player, { state: 'reward', name: rewardName });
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
    if (profile && gained !== undefined && (profile.upgrades[gained] ?? 0) > 0) {
      profile.upgrades[gained] -= 1; // lo que ganaste abajo se queda abajo
      lostMessage = SystemLines.sewer.caughtLost(Config.UPGRADES[gained].name);
      PlayerData.sync(player);
    }

    Remotes.SewerState.fireClient(player, {
      state: 'caught',
      lines: [SystemLines.sewer.caught, lostMessage],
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
          session.chaser = SewerChaser.create(tostring(player.UserId), session.chaserPos);
          Remotes.SewerState.fireClient(player, { state: 'chase' });
        } else if (session.state === 'chase') {
          this.stepChaser(player, session, root, dt, now);
        }
      }
    }
  }

  private stepChaser(player: Player, session: SewerSession, root: BasePart, dt: number, now: number) {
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
}

export const Sewer = new SewerMaze();
