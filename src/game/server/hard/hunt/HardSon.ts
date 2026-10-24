// Un hijo del modo difícil: su cuerpo y su cerebro (docs/modo-dificil.md, secciones 3, 5 y 13).
// Nunca «pierde interés»: siempre está en una fase de caza.
//   stalk     te sigue a STALK_DISTANCE sin atacar → persecución si te ve cerca o hace ruido fuerte
//   chase     corre hacia ti; si te pierde de vista y de oído CHASE_LOSE_TIME s → lost
//   lost      se detiene, olfatea y aúlla (cuenta como respiro) → search
//   search    va a tu último punto visto y al ruido más fuerte → breather (o stalk sin respiros)
//   breather  se va al borde del mapa y no caza → stalk
//   retreat   después de un golpe se aleja HUNT_HIT_RETREAT s → stalk
//   windup · charge · stun   la embestida (hunt/Charge): desde la persecución, a la Noche 2 en adelante;
//             si golpea → retreat, si falla queda aturdido y vuelve a perseguir
// Anda en cuatro patas (appearances/HardCreature). Sus señales (§5): respiración posicional, pasto
// bajo los pies y pasos (SonAnimation); además, ningún golpe sin que la presa lleve SIGNAL_MIN_TIME s
// dentro de BREATH_HEAR_DIST (canAttack). La lámpara que parpadea es del cliente (client/hard/LampFlicker).
// Lo crea y lo borra hunt/HardHunt. El servidor solo mueve la raíz; cada cliente lo anima según
// el atributo Mode (common SonAnimation).
import { Lighting, PathfindingService, Players, Workspace } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import { edgePosition } from 'game/server/creatures/Edge';
import {
  aliveBody,
  flat,
  outsideMap,
  type Prey,
  REFUGE_CENTER,
  REFUGE_EDGE,
  randomDirection,
} from 'game/server/creatures/PreyKit';
import { DayNight } from 'game/server/cycle/DayNight';
import { Run } from 'game/server/run/Run';
import { TerrainGen } from 'game/server/world/TerrainGen';
import { World } from 'game/server/world/World';
import * as HardCreature from 'game/shared/appearances/HardCreature';
import * as Config from 'game/shared/Config';
import { readPlayer } from 'game/shared/WorldState';
import { Learning } from '../heat/Learning';
import { Noise, type NoiseEvent, type NoiseKind } from '../Noise';
import { Presence } from '../Presence';
import { Charge, type ChargeHooks, type ChargeStage } from './Charge';
import type { HardHunt } from './HardHunt';
import * as HuntStats from './HuntStats';
import { Intel } from './Intel';
import * as SpawnRules from './SpawnRules';
import { Hazards } from './Hazards';
import { Lures } from '../tools/Lures';
import { FalseDawn } from '../escalation/FalseDawn';
import { Fog } from '../escalation/Fog';
import { Scent } from '../escalation/Scent';

const H = Config.HardMode;

export type HuntPhase = 'stalk' | 'chase' | 'lost' | 'search' | 'breather' | 'retreat' | ChargeStage;

// Lo que distingue a un hijo de otro (las variantes y los mini-jefes lo cambian).
export interface HuntVariant {
  speedMult: number;
  damage: number;
  usesPath: boolean; // false: movimiento simple hacia su objetivo (la manada)
  canEnterShelter: boolean;
  scale?: number;
  fearsLight?: boolean;
  hearMult?: number;
  detectMax?: number;
  breathDistMult?: number;
  chargeCooldown?: number;
  stunOnMiss?: number;
  searchTime?: number;
  alwaysDoorWait?: boolean;
  tracksAnyScent?: boolean;
  chainCharges?: number;
}

export const DEFAULT_VARIANT: HuntVariant = {
  speedMult: 1,
  damage: H.HARD_SON_DAMAGE,
  usesPath: true,
  canEnterShelter: true,
};

// Ruidos que lo hacen pasar a persecución; los demás (pasos, puerta, agacharse) solo son pistas.
const LOUD_KINDS = new Set<NoiseKind>(['dig', 'trade', 'flare', 'run', 'throw', 'lure', 'bark', 'radio']);

const EYE_HEIGHT = 4;
const WAYPOINT_REACHED = 3;
const MIN_MOVED = 0.5; // menos que esto en STUCK_RESPAWN_TIME s con una meta lejos = atorado
const FAR_GOAL = 5;
const NOISE_FRESH = 1; // segundos: un ruido más viejo que esto, al volver a oír, ya pasó

// Lo que anima SonAnimation (atributo Mode): correr en persecución y en embestida, y la
// preparación y el aturdimiento de la embestida; todo lo demás es andar.
function modeOf(phase: HuntPhase): string {
  if (phase === 'chase' || phase === 'windup' || phase === 'charge' || phase === 'stun') {
    return phase;
  }
  return 'wander';
}

function isLoud(event: NoiseEvent): boolean {
  return LOUD_KINDS.has(event.kind);
}

// ¿`a` es una presa más prioritaria que `b`? Gana la que hizo más ruido en los últimos 30 s (coop); si empatan, la más cerca.
function isBetterPrey(a: Prey, b: Prey): boolean {
  const loudA = Noise.loudnessLast30s(a.player);
  const loudB = Noise.loudnessLast30s(b.player);
  if (loudA !== loudB) {
    return loudA > loudB;
  }
  return a.distance < b.distance;
}

// Lo que ve el hijo en un pensamiento (ver seePrey).
interface Sighting {
  loudest: Prey;
  nearest: Prey;
}

export class HardSon {
  readonly model: Model;
  private readonly root: BasePart;
  private readonly humanoid: Humanoid;

  private phase: HuntPhase = 'stalk';
  private phaseEndsAt = 0;
  private stalkDistance = H.STALK_DISTANCE[0];
  private stalkLength = H.STALK_TIME[0]; // lo que dura el acecho una vez que está a su distancia
  private stalkApproachDeadline = 0; // tiempo tope de aproximación inicial desde el borde
  private chaseGoal?: Vector3; // lo último que vio u oyó
  private lastSensedAt = 0;
  private searchQueue: Vector3[] = [];
  private noiseLead?: Vector3; // ruido flojo que oyó en acecho: va hacia ahí antes de seguir a su presa
  private otherGoal?: Vector3; // respiro, retirada o paseo
  private openingGoal?: Vector3; // lo aprendido (hoyo): pasa por ahí al empezar la noche, antes de patrullar
  private readonly screamedAt = new Set<Player>(); // grita una sola vez por jugador
  private polledNoiseAt = os.clock();

  // Embestida y señales
  private readonly charge: Charge;
  private busy = false; // está embistiendo (Charge manda; los pensamientos esperan)
  private readonly closeSince = new Map<Player, number>(); // desde cuándo cada presa oye su respiración
  private readonly breath: Sound;
  private readonly grass: ParticleEmitter | undefined;

  // Movimiento
  private goal?: Vector3; // adonde camina ahora (undefined = quieto)
  private waypoints: PathWaypoint[] = [];
  private waypointIndex = 0;
  private nextPathAt = 0;
  private pathBusy = false;
  private stuckPosition: Vector3;
  private stuckSince = os.clock();
  private patrolIndex = 0;
  private doorWaitUntil?: number;
  private doorSpot?: Vector3; // la puerta del refugio donde espera (la más cercana al empezar)
  private highWaitUntil?: number;
  private highWaitSpot?: Vector3;
  private falseDawnAmbushUntil?: number;
  private falseDawnTarget?: Vector3;
  private readonly stunConn: { disconnect: () => void };

  // Lo pone en `groundPosition` y empieza a pensar cada HUNT_TICK hasta que lo borren.
  constructor(
    groundPosition: Vector3,
    silent: boolean,
    private readonly hunt: typeof HardHunt,
    private readonly variant: HuntVariant = DEFAULT_VARIANT,
  ) {
    const scale = variant.scale ?? 1;
    this.model = HardCreature.create(groundPosition, silent, scale);
    this.root = this.model.PrimaryPart!;
    this.stuckPosition = this.root.Position;
    this.grass = this.root.FindFirstChild(HardCreature.GRASS_NAME, true) as ParticleEmitter | undefined;
    this.breath = Sfx.loop('son.breath', this.root, {
      volume: H.BREATH_VOLUME,
      minDistance: 6 * scale,
      maxDistance: H.BREATH_HEAR_DIST * (variant.breathDistMult ?? 1),
    });

    this.humanoid = new Instance('Humanoid');
    this.humanoid.RigType = Enum.HumanoidRigType.R15; // sin piernas reales: R15 usa HipHeight para flotar
    this.humanoid.HipHeight = H.HARD_SON_HIP * scale;
    this.humanoid.RequiresNeck = false;
    this.humanoid.WalkSpeed =
      HuntStats.speed(DayNight.getDay()) * variant.speedMult * (Run.nightFlags.sonFast ?? 1);
    this.humanoid.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None;
    this.humanoid.HealthDisplayType = Enum.HumanoidHealthDisplayType.AlwaysOff;
    this.humanoid.Parent = this.model;

    for (const descendant of this.model.GetDescendants()) {
      if (descendant.IsA('BasePart')) {
        descendant.CollisionGroup = 'Creature';
      }
    }
    this.model.Parent = Workspace;
    this.root.SetNetworkOwner(undefined);
    this.charge = new Charge(this.model, this.humanoid, this.chargeHooks());

    this.stunConn = Hazards.stunned.connect((duration, targetPos, radius) => {
      if (!this.model.Parent) {
        return;
      }
      if (targetPos && radius !== undefined) {
        if (this.root.Position.sub(targetPos).Magnitude > radius) {
          return;
        }
      }
      this.forceStun(duration);
    });

    this.setPhase('stalk', os.clock());
    this.openingGoal = Intel.initialGoal(DayNight.getDay());
    task.spawn(() => this.run());
  }

  position(): Vector3 {
    return this.root.Position;
  }

  currentPhase(): HuntPhase {
    return this.phase;
  }

  // Segundos que le faltan para poder embestir otra vez (para probar en Studio).
  chargeCooldownLeft(): number {
    return this.charge.cooldownLeft(os.clock());
  }

  // Está apostado en la puerta (hora de regreso, falso amanecer o la variante paciente).
  isWaitingAtDoor(): boolean {
    return this.doorWaitUntil !== undefined && os.clock() < this.doorWaitUntil;
  }

  destroy() {
    this.stunConn.disconnect();
    this.model.Destroy();
  }

  forceStun(duration: number) {
    this.busy = true;
    this.setPhase('stun', os.clock());
    this.humanoid.WalkSpeed = 0;
    this.humanoid.MoveTo(this.root.Position);
    Sfx.at(this.root, 'son.growl', { volume: 1.5, speed: 0.6 });
    task.delay(duration, () => {
      if (this.model.Parent) {
        this.busy = false;
        this.setPhase('chase', os.clock());
      }
    });
  }

  // Dirige o coloca al hijo a vigilar la entrada exterior del refugio más cercana (falso amanecer).
  stationAtDoor() {
    this.doorSpot = this.nearestDoor(this.position());
    this.doorWaitUntil = os.clock() + H.FALSE_DAWN_LENGTH + 5;
    this.stand();
    this.model.PivotTo(CFrame.lookAt(this.root.Position, REFUGE_CENTER));
  }

  // Emboscada directa con señal previa (puerta falsa).
  ambush(prey: Prey) {
    const now = os.clock();
    this.busy = false;
    this.closeSince.set(prey.player, now - H.SIGNAL_MIN_TIME);
    this.setPhase('stalk', now);
    this.startCharge(prey);
  }

  teleportTo(position: Vector3, lookAtTarget?: Vector3) {
    const safeY = TerrainGen.groundAt(position.X, position.Z);
    const targetPos = new Vector3(
      position.X,
      safeY + HardCreature.ROOT_HEIGHT * (this.variant.scale ?? 1),
      position.Z,
    );
    const targetCFrame = lookAtTarget ? CFrame.lookAt(targetPos, lookAtTarget) : new CFrame(targetPos);
    this.model.PivotTo(targetCFrame);
  }

  private run() {
    while (this.model.Parent) {
      const [ok, problem] = pcall(() => this.think(os.clock()));
      if (!ok) {
        warn(`[HardSon] ${problem}`);
      }
      task.wait(H.HUNT_TICK);
    }
  }

  // --- Un pensamiento -------------------------------------------------------------------------

  private think(now: number) {
    const position = this.root.Position;
    this.hunt.noteMoved(position);
    // Siempre, también en plena embestida: si no, closeSince queda congelado y el golpe pasa con tiempos viejos.
    this.trackCloseness(now, position);
    if (this.busy) {
      return; // embistiendo: lo lleva Charge
    }
    const trap = Hazards.nearestArmedTrap(position);
    if (trap && position.sub(trap.position).Magnitude <= 2.5) {
      Sfx.at(trap.position, 'door.open', { volume: 1, speed: 1.5, maxDistance: 60 });
      this.forceStun(H.TRAP_STUN);
      Hazards.avoidTrap(trap.position);
      Hazards.removeTrap(trap.id);
      return;
    }
    if (this.pushOutOfRefuge(position) || this.respawnIfStuck(position, now)) {
      return;
    }
    const night = DayNight.getDay();
    const chaseMult = this.phase === 'chase' ? 1.2 : 1;
    this.humanoid.WalkSpeed =
      HuntStats.speed(night) * this.variant.speedMult * chaseMult * (Run.nightFlags.sonFast ?? 1);

    if (this.handleHighWait(now, position)) {
      this.updateGrass();
      return;
    }

    if (FalseDawn.isActive()) {
      if (this.handleFalseDawn(now, position)) {
        this.strikeIfClose(now, position);
        this.updateGrass();
        return;
      }
    }

    const perceives = this.phase !== 'breather' && this.phase !== 'retreat';
    const seen = perceives ? this.seePrey(position, night) : undefined;
    const heard = perceives ? this.listen(position, now) : undefined;
    if (seen) {
      Intel.noteSeen(seen.loudest.root.Position);
    }
    if (this.handleDoorWait(now, position, night, seen, heard)) {
      this.strikeIfClose(now, position);
      this.updateGrass();
      return;
    }
    this.advance(now, seen, heard);
    if (this.busy) {
      return; // advance lo mandó a embestir
    }
    this.act(now, position);
    this.strikeIfClose(now, position);
    this.updateGrass();
  }

  // Espera abajo si aprendió el hábito 'high' y la presa está en un lugar alto
  private handleHighWait(now: number, position: Vector3): boolean {
    if (this.highWaitUntil !== undefined) {
      if (now < this.highWaitUntil) {
        if (this.highWaitSpot) {
          if (flat(this.highWaitSpot).sub(flat(position)).Magnitude < H.SEARCH_ARRIVE_DIST) {
            this.stand();
          } else {
            this.moveToward(this.highWaitSpot, now);
          }
        } else {
          this.stand();
        }
        return true;
      }
      this.highWaitUntil = undefined;
      this.highWaitSpot = undefined;
      this.startSearch(now);
      return false;
    }

    if (Intel.waitsUnderHigh() && (this.phase === 'chase' || this.phase === 'stalk')) {
      for (const player of Players.GetPlayers()) {
        const body = aliveBody(player);
        if (!body) {
          continue;
        }
        const at = body.root.Position;
        const groundY = TerrainGen.groundAt(at.X, at.Z);
        const isHigh = readPlayer(player, 'HighOn') !== undefined || at.Y - groundY > 6;
        if (isHigh && flat(at).sub(flat(position)).Magnitude < 40) {
          this.highWaitUntil = now + H.HIGH_WAIT_TIME;
          this.highWaitSpot = new Vector3(at.X, groundY, at.Z);
          this.setPhase('search', now);
          return true;
        }
      }
    }
    return false;
  }

  // Durante el falso amanecer: vigila la puerta y embosca a quien salga con 1 s de aviso (son.growl).
  private handleFalseDawn(now: number, position: Vector3): boolean {
    if (
      this.phase === 'chase' ||
      this.phase === 'windup' ||
      this.phase === 'charge' ||
      this.phase === 'stun'
    ) {
      return false;
    }

    if (this.falseDawnAmbushUntil !== undefined) {
      if (now >= this.falseDawnAmbushUntil) {
        const target = this.falseDawnTarget ?? position;
        this.falseDawnAmbushUntil = undefined;
        this.falseDawnTarget = undefined;
        this.startChase(now, target);
        return false;
      }
      this.stand();
      if (this.falseDawnTarget) {
        this.model.PivotTo(CFrame.lookAt(this.root.Position, this.falseDawnTarget));
      }
      return true;
    }

    for (const prey of this.candidates(position)) {
      if (!Config.isInRefuge(prey.root.Position) && !Presence.isHiding(prey.player, position)) {
        Sfx.at(this.root, 'son.growl', { volume: 2 });
        this.falseDawnAmbushUntil = now + 1;
        this.falseDawnTarget = prey.root.Position;
        this.stand();
        this.model.PivotTo(CFrame.lookAt(this.root.Position, prey.root.Position));
        return true;
      }
    }

    const doorPos = this.nearestDoor(position);
    if (flat(doorPos).sub(flat(position)).Magnitude < H.SEARCH_ARRIVE_DIST) {
      this.stand();
      this.model.PivotTo(CFrame.lookAt(this.root.Position, REFUGE_CENTER));
    } else {
      this.moveToward(doorPos, now);
    }
    return true;
  }

  // Espera frente a la puerta del refugio si aprendió a qué hora vuelves.
  private handleDoorWait(
    now: number,
    position: Vector3,
    night: number,
    seen: Sighting | undefined,
    heard: NoiseEvent | undefined,
  ): boolean {
    if (
      this.phase === 'chase' ||
      this.phase === 'windup' ||
      this.phase === 'charge' ||
      this.phase === 'stun' ||
      this.phase === 'retreat' || // tras un golpe se aleja, no vuelve a la puerta
      this.phase === 'breather'
    ) {
      return false;
    }
    if (seen || (heard && isLoud(heard))) {
      this.doorWaitUntil = undefined;
      return false;
    }
    const waitSecs = this.variant.alwaysDoorWait
      ? H.DOOR_WAIT_MAX
      : Intel.doorWait(Lighting.ClockTime, night);
    if (waitSecs > 0 && this.doorWaitUntil === undefined) {
      this.doorWaitUntil = now + waitSecs;
      this.doorSpot = this.nearestDoor(position);
    }
    if (this.doorWaitUntil !== undefined && this.doorSpot !== undefined && now < this.doorWaitUntil) {
      const doorPos = this.doorSpot;
      if (flat(doorPos).sub(flat(position)).Magnitude < H.SEARCH_ARRIVE_DIST) {
        this.stand();
        this.model.PivotTo(CFrame.lookAt(this.root.Position, REFUGE_CENTER));
      } else {
        this.moveToward(doorPos, now);
      }
      return true;
    }
    return false;
  }

  // Las 4 entradas están sobre los ejes (world/refuge/RefugeStructure): la del lado donde está.
  private nearestDoor(position: Vector3): Vector3 {
    const away = flat(position).sub(REFUGE_CENTER);
    let side: Vector3;
    if (math.abs(away.X) >= math.abs(away.Z)) {
      side = new Vector3(away.X >= 0 ? 1 : -1, 0, 0);
    } else {
      side = new Vector3(0, 0, away.Z >= 0 ? 1 : -1);
    }
    return REFUGE_CENTER.add(side.mul(Config.REFUGE_RADIUS + H.DOOR_WAIT_OFFSET));
  }

  // Seguro: si de algún modo entró al refugio sin irrupción, lo saca al borde.
  private pushOutOfRefuge(position: Vector3): boolean {
    const fromCenter = flat(position).sub(REFUGE_CENTER);
    if (this.keepOutRadius() <= 0 || fromCenter.Magnitude >= REFUGE_EDGE - 1) {
      return false;
    }
    const out = fromCenter.Magnitude > 0.1 ? fromCenter.Unit : new Vector3(1, 0, 0);
    const edge = REFUGE_CENTER.add(out.mul(REFUGE_EDGE)).add(new Vector3(0, HardCreature.ROOT_HEIGHT + 1, 0));
    this.model.PivotTo(new CFrame(edge));
    return true;
  }

  // §13: si lleva STUCK_RESPAWN_TIME s sin moverse con una meta lejos, reaparece en el borde.
  private respawnIfStuck(position: Vector3, now: number): boolean {
    const far = this.goal !== undefined && flat(this.goal).sub(flat(position)).Magnitude > FAR_GOAL;
    if (!far || position.sub(this.stuckPosition).Magnitude >= MIN_MOVED) {
      this.stuckPosition = position;
      this.stuckSince = now;
      return false;
    }
    if (now - this.stuckSince < H.STUCK_RESPAWN_TIME) {
      return false;
    }
    const spot = SpawnRules.pick();
    if (!spot) {
      return false; // no hay punto válido: reintenta en el siguiente pensamiento
    }
    this.model.PivotTo(new CFrame(spot.add(new Vector3(0, HardCreature.ROOT_HEIGHT + 1, 0))));
    this.stuckPosition = spot;
    this.stuckSince = now;
    this.clearPath();
    return true;
  }

  // --- Percepción -------------------------------------------------------------------------------

  // Todos los jugadores vivos a los que puede llegar (afuera del refugio, salvo irrupción), con su distancia.
  private candidates(from: Vector3): Prey[] {
    const found: Prey[] = [];
    for (const player of Players.GetPlayers()) {
      const body = aliveBody(player);
      if (!body || readPlayer(player, 'InVision') === true || readPlayer(player, 'HiddenIn') !== undefined) {
        continue; // el escondido no se ve: la búsqueda lo trata
      }
      const at = body.root.Position;
      const groundY = TerrainGen.groundAt(at.X, at.Z);
      const isHigh = readPlayer(player, 'HighOn') !== undefined || at.Y - groundY > 6;
      if (isHigh) {
        continue; // en un lugar alto: el cazador no puede subir
      }
      if (outsideMap(at) || (Config.isInRefuge(at) && this.keepOutRadius() > 0)) {
        continue;
      }
      found.push({ player, ...body, distance: flat(at).sub(flat(from)).Magnitude, seenAt: at });
    }
    return found;
  }

  // Lo que ve ahora: dentro de su detección y con línea de vista, o muy cerca aunque no la haya
  // (te nota), salvo que te escondas (isHiding). `loudest` (la que más ruido hizo) es la meta;
  // `nearest` es la que dispara la persecución en acecho (a menos de STALK_TRIGGER_DIST).
  private seePrey(from: Vector3, night: number): Sighting | undefined {
    const sight = this.sightParams();
    const eye = from.add(new Vector3(0, EYE_HEIGHT, 0));
    let best: Prey | undefined;
    let nearest: Prey | undefined;
    for (const prey of this.candidates(from)) {
      const baseDetect = HuntStats.detect(night, Presence.lampOn(prey.player));
      const maxDetect =
        this.variant.detectMax !== undefined ? math.min(baseDetect, this.variant.detectMax) : baseDetect;
      if (prey.distance > maxDetect) {
        continue;
      }
      // Cualquier impacto entre los dos tapa la vista, también un muro pegado al jugador.
      const clear = Workspace.Raycast(eye, prey.root.Position.sub(eye), sight) === undefined;
      const noticed = !Presence.isHiding(prey.player, from) && prey.distance <= H.NEAR_SENSE_DIST;
      if (!clear && !noticed) {
        continue;
      }
      if (!best || isBetterPrey(prey, best)) {
        best = prey;
      }
      if (!nearest || prey.distance < nearest.distance) {
        nearest = prey;
      }
    }
    return best && nearest ? { loudest: best, nearest } : undefined;
  }

  // La vista atraviesa a los hijos y a los jugadores: solo la tapa el mundo.
  private sightParams(): RaycastParams {
    const params = new RaycastParams();
    params.FilterType = Enum.RaycastFilterType.Exclude;
    const ignore: Instance[] = this.hunt.sonModels();
    for (const player of Players.GetPlayers()) {
      if (player.Character) {
        ignore.push(player.Character);
      }
    }
    params.FilterDescendantsInstances = ignore;
    return params;
  }

  // Revisa la cola de ruido cada NOISE_POLL y devuelve el ruido más fuerte que cayó en su oído.
  private listen(from: Vector3, now: number): NoiseEvent | undefined {
    if (now - this.polledNoiseAt < H.NOISE_POLL) {
      return undefined;
    }
    const since = math.max(this.polledNoiseAt, now - NOISE_FRESH); // lo viejo (de cuando no oía) ya no cuenta
    this.polledNoiseAt = now;
    let loudest: NoiseEvent | undefined;
    const hearMult = (Fog.isFog() ? H.FOG_SON_HEAR_MULT : 1) * (this.variant.hearMult ?? 1);
    for (const event of Noise.since(since)) {
      if (Intel.ignoresDecoy(event.kind)) {
        continue;
      }
      const radius = event.radius * hearMult;
      const inEar = event.position.sub(from).Magnitude <= radius;
      if (inEar && (!loudest || radius > loudest.radius * hearMult)) {
        loudest = event;
      }
    }
    return loudest;
  }

  // --- Fases ------------------------------------------------------------------------------------

  private breathersOff(): boolean {
    if (Run.hasMod('SinRespiros')) {
      return true;
    }
    // «En la primera mitad de la noche no hay respiros» (Noche 10): después se apaga (decisión 11)
    return Run.nightFlags.noBreathers === true && DayNight.progress() < 0.5;
  }

  private setPhase(phase: HuntPhase, now: number) {
    const clues = this.phase === 'lost' ? this.searchQueue : []; // pistas que oyó mientras olfateaba
    this.phase = phase;
    this.goal = undefined;
    this.noiseLead = undefined;
    this.otherGoal = undefined;
    this.clearPath();
    if (phase === 'stalk') {
      this.stalkLength = HuntStats.between(H.STALK_TIME);
      this.phaseEndsAt = now + this.stalkLength;
      this.stalkDistance = HuntStats.between(H.STALK_DISTANCE);
      this.stalkApproachDeadline = now + 12;
    } else if (phase === 'lost') {
      this.phaseEndsAt = now + H.TRACK_LOST_TIME;
      this.searchQueue = [];
      Sfx.at(this.root, 'son.growl', { volume: 2, speed: 0.7 });
    } else if (phase === 'search') {
      Learning.armPending();
      this.phaseEndsAt = now + (this.variant.searchTime ?? HuntStats.between(H.SEARCH_TIME));
      // Primero lo aprendido (escondite…), luego lo que oyó mientras olfateaba y al final la ruta aprendida.
      this.searchQueue = [...Intel.searchTargets(DayNight.getDay()), ...clues, ...Intel.patrolRoute()];
    } else if (phase === 'breather') {
      this.phaseEndsAt = now + HuntStats.between(H.BREATHER_TIME);
      this.otherGoal = edgePosition();
    } else if (phase === 'retreat') {
      this.phaseEndsAt = now + H.HUNT_HIT_RETREAT;
    }
    this.model.SetAttribute('HuntPhase', phase); // solo para mirarlo en el Explorer
    this.model.SetAttribute('Mode', modeOf(phase));
    this.breath.Volume = phase === 'stalk' ? H.BREATH_VOLUME_STALK : H.BREATH_VOLUME;
    this.updateGrass();
  }

  private startChase(now: number, goal: Vector3) {
    this.chaseGoal = goal;
    this.lastSensedAt = now;
    this.setPhase('chase', now);
  }

  private startSearch(now: number) {
    this.setPhase('search', now);
  }

  // Termina la búsqueda: respiro (12–20 s lejos) o, sin respiros, vuelve a acechar.
  private endSearch(now: number) {
    this.setPhase(this.breathersOff() ? 'stalk' : 'breather', now);
  }

  // Termina la persecución: pérdida de rastro (4 s) o, sin respiros, directo a buscar.
  private loseTrack(now: number) {
    if (this.breathersOff()) {
      this.startSearch(now);
    } else {
      this.setPhase('lost', now);
    }
  }

  private advance(now: number, seen: Sighting | undefined, heard: NoiseEvent | undefined) {
    const phase = this.phase;
    if (phase === 'chase') {
      this.followSenses(now, seen, heard);
      this.tryCharge(now, seen);
      return;
    }
    if (phase === 'breather' || phase === 'retreat') {
      if (now >= this.phaseEndsAt) {
        this.setPhase('stalk', now);
      }
      return;
    }
    const triggered =
      phase !== 'stalk' || (seen !== undefined && seen.nearest.distance < H.STALK_TRIGGER_DIST);
    if (seen && triggered) {
      this.screamAt(seen.loudest);
      this.startChase(now, seen.loudest.root.Position);
    } else if (heard && isLoud(heard)) {
      this.startChase(now, heard.position);
    } else if (heard) {
      this.followSoftNoise(phase, heard.position);
    } else if (now >= this.phaseEndsAt) {
      this.endPhase(now);
    }
  }

  // Un ruido flojo no lo hace correr: en acecho va hacia ahí; en pérdida o búsqueda es una pista.
  private followSoftNoise(phase: HuntPhase, point: Vector3) {
    if (phase === 'stalk') {
      this.noiseLead = point;
    } else {
      this.searchQueue.unshift(point);
    }
  }

  // Se acabó el tiempo de stalk, lost o search.
  // §3: el acecho dura STALK_TIME y después persigue a la presa que venía siguiendo. Sin presa (todos
  // escondidos o en el refugio) pasa a buscar.
  private endPhase(now: number) {
    if (this.phase === 'stalk') {
      const target = this.stalkTarget(this.root.Position);
      if (target) {
        this.screamAt(target);
        this.startChase(now, target.root.Position);
      } else {
        this.startSearch(now);
      }
    } else if (this.phase === 'lost') {
      this.startSearch(now);
    } else {
      this.endSearch(now);
    }
  }

  // Persecución: sigue lo que ve u oye; si pasa CHASE_LOSE_TIME sin nada, pierde el rastro.
  private followSenses(now: number, seen: Sighting | undefined, heard: NoiseEvent | undefined) {
    if (seen) {
      this.screamAt(seen.loudest);
      this.chaseGoal = seen.loudest.root.Position;
      this.lastSensedAt = now;
    } else if (heard) {
      this.chaseGoal = heard.position;
      this.lastSensedAt = now;
    }
    if (now - this.lastSensedAt >= H.CHASE_LOSE_TIME) {
      this.loseTrack(now);
    }
  }

  private screamAt(prey: Prey) {
    if (!this.screamedAt.has(prey.player)) {
      this.screamedAt.add(prey.player);
      Sfx.at(this.root, 'son.scream', { volume: 2 });
    }
  }

  // --- Movimiento por fase ------------------------------------------------------------------------

  private act(now: number, position: Vector3) {
    const phase = this.phase;
    if (phase === 'stalk') {
      this.stalk(now, position);
    } else if (phase === 'chase' && this.chaseGoal) {
      this.moveToward(this.chaseGoal, now);
    } else if (phase === 'search') {
      this.searchStep(now, position);
    } else if (phase === 'breather' && this.otherGoal) {
      this.moveToward(this.otherGoal, now);
    } else if (phase === 'retreat' && this.otherGoal) {
      this.moveToward(this.otherGoal, now);
    } else {
      this.stand();
    }
  }

  // Quieto (lost, o ya en su sitio): sin meta, así que tampoco cuenta como atorado.
  private stand() {
    this.goal = undefined;
    this.humanoid.MoveTo(this.root.Position);
  }

  // Sigue a la presa a stalkDistance: se acerca si está lejos, se aleja si está cerca y se queda
  // quieto dentro del margen. Nunca ataca.
  private stalk(now: number, position: Vector3) {
    if (this.noiseLead) {
      if (flat(this.noiseLead).sub(flat(position)).Magnitude < H.SEARCH_ARRIVE_DIST) {
        this.noiseLead = undefined;
      } else {
        this.moveToward(this.noiseLead, now);
        return;
      }
    }
    const target = this.stalkTarget(position);
    if (!target) {
      const lure = Lures.nearest(position);
      if (lure && !Intel.ignoresDecoy(lure.kind)) {
        this.moveToward(lure.position, now);
        return;
      }
      const scent = Scent.nearest(position, HuntStats.detect(DayNight.getDay(), false));
      if (scent) {
        this.moveToward(scent, now);
        return;
      }
      if (this.walkToOpeningGoal(now, position)) {
        return;
      }
      const patrol = Intel.patrolRoute();
      if (patrol.size() > 0) {
        this.moveToward(this.patrolPoint(position, patrol), now);
      } else {
        this.moveToward(this.wanderPoint(position), now);
      }
      return;
    }
    const away = flat(position).sub(flat(target.root.Position));
    if (away.Magnitude > this.stalkDistance + H.STALK_SLACK && now < this.stalkApproachDeadline) {
      // Todavía viene desde lejos (aparece en el borde): el reloj del acecho no corre hasta llegar (tope 12 s).
      this.phaseEndsAt = now + this.stalkLength;
    }
    if (math.abs(away.Magnitude - this.stalkDistance) <= H.STALK_SLACK) {
      this.stand();
      return;
    }
    const direction = away.Magnitude > 0.1 ? away.Unit : randomDirection();
    this.moveToward(flat(target.root.Position).add(direction.mul(this.stalkDistance)), now);
  }

  // La presa que sigue en acecho: la más prioritaria de las que no se esconden (ver isBetterPrey).
  private stalkTarget(position: Vector3): Prey | undefined {
    let target: Prey | undefined;
    for (const prey of this.candidates(position)) {
      if (!Presence.isHiding(prey.player, position) && (!target || isBetterPrey(prey, target))) {
        target = prey;
      }
    }
    return target;
  }

  // Va al punto aprendido del inicio de la noche hasta llegar (no se pierde al cambiar de fase).
  private walkToOpeningGoal(now: number, position: Vector3): boolean {
    if (this.openingGoal === undefined) {
      return false;
    }
    const goal = this.reachable(this.openingGoal); // si cae dentro del refugio, hasta el borde
    if (flat(goal).sub(flat(position)).Magnitude < H.SEARCH_ARRIVE_DIST) {
      this.openingGoal = undefined;
      return false;
    }
    this.moveToward(goal, now);
    return true;
  }

  // Revisa los puntos de la búsqueda en orden; sin pistas, patrulla el mapa.
  private searchStep(now: number, position: Vector3) {
    const lure = Lures.nearest(position);
    if (lure && !Intel.ignoresDecoy(lure.kind)) {
      if (flat(lure.position).sub(flat(position)).Magnitude < H.SEARCH_ARRIVE_DIST) {
        this.stand();
        return;
      }
      this.moveToward(lure.position, now);
      return;
    }
    const scent = Scent.nearest(position, HuntStats.detect(DayNight.getDay(), false));
    if (scent) {
      if (flat(scent).sub(flat(position)).Magnitude < H.SEARCH_ARRIVE_DIST) {
        this.stand();
        return;
      }
      this.moveToward(scent, now);
      return;
    }
    const lead = this.searchQueue[0];
    // Un punto dentro del refugio se mide contra el borde que sí alcanza (si no, nunca «llega»).
    const reach = lead !== undefined ? this.reachable(lead) : undefined;
    if (reach && flat(reach).sub(flat(position)).Magnitude < H.SEARCH_ARRIVE_DIST) {
      this.searchQueue.remove(0);
      this.stand();
      return;
    }
    this.moveToward(reach ?? this.wanderPoint(position), now);
  }

  // El mismo punto, o el borde del refugio más cercano a él si cae en lo que no puede pisar.
  private reachable(point: Vector3): Vector3 {
    const limit = this.keepOutRadius();
    const fromCenter = flat(point).sub(REFUGE_CENTER);
    if (limit <= 0 || fromCenter.Magnitude >= limit) {
      return point;
    }
    const out = fromCenter.Magnitude > 0.1 ? fromCenter.Unit : Vector3.xAxis;
    return REFUGE_CENTER.add(out.mul(limit));
  }

  // Un punto al azar del mapa; cambia solo al llegar al anterior.
  private wanderPoint(position: Vector3): Vector3 {
    if (!this.otherGoal || flat(this.otherGoal).sub(flat(position)).Magnitude < H.SEARCH_ARRIVE_DIST) {
      const radius = math.random(H.WANDER_MIN, math.floor(Config.MAP_SIZE * H.WANDER_MAP_FRACTION));
      this.otherGoal = REFUGE_CENTER.add(randomDirection().mul(radius));
    }
    return this.otherGoal;
  }

  // Avanza por la ruta de patrulla aprendida
  private patrolPoint(position: Vector3, patrol: Vector3[]): Vector3 {
    let current = patrol[this.patrolIndex % patrol.size()];
    if (flat(current).sub(flat(position)).Magnitude < H.SEARCH_ARRIVE_DIST) {
      this.patrolIndex = (this.patrolIndex + 1) % patrol.size();
      current = patrol[this.patrolIndex % patrol.size()];
    }
    return current;
  }

  // --- Ruta ---------------------------------------------------------------------------------------

  // Camina hacia `goal` por PathfindingService (cada PATH_INTERVAL_CHASE s en persecución, cada
  // PATH_INTERVAL_OTHER en las demás); sin ruta, o con usesPath en false, va directo.
  private moveToward(goal: Vector3, now: number) {
    const limited = this.safeGoal(this.root.Position, goal);
    // Las metas salen de varios sitios con Y = 0 o a la altura de la presa: se pegan al suelo.
    const safe = new Vector3(limited.X, TerrainGen.groundAt(limited.X, limited.Z), limited.Z);
    this.goal = safe;
    if (!this.variant.usesPath || this.phase === 'chase') {
      this.humanoid.MoveTo(safe);
      return;
    }
    if (now >= this.nextPathAt && !this.pathBusy) {
      this.nextPathAt = now + H.PATH_INTERVAL_OTHER;
      this.requestPath(safe);
    }
    this.humanoid.MoveTo(this.nextWaypoint() ?? safe);
  }

  private nextWaypoint(): Vector3 | undefined {
    let waypoint = this.waypoints[this.waypointIndex];
    while (waypoint && flat(waypoint.Position).sub(flat(this.root.Position)).Magnitude < WAYPOINT_REACHED) {
      this.waypointIndex += 1;
      waypoint = this.waypoints[this.waypointIndex];
    }
    return waypoint?.Position;
  }

  // Calcula la ruta aparte (ComputeAsync espera) para no frenar los pensamientos.
  private requestPath(goal: Vector3) {
    this.pathBusy = true;
    task.spawn(() => {
      const path = PathfindingService.CreatePath({
        AgentRadius: 1.2,
        AgentHeight: H.HARD_SON_HITBOX_HEIGHT,
        AgentCanJump: false,
        AgentCanClimb: false,
      });
      const [ok] = pcall(() => path.ComputeAsync(this.root.Position, goal));
      if (this.model.Parent) {
        const found = ok && path.Status === Enum.PathStatus.Success;
        this.waypoints = found ? path.GetWaypoints() : [];
        this.waypointIndex = 1; // el 0 es donde está parado
      }
      this.pathBusy = false;
    });
  }

  private clearPath() {
    this.waypoints = [];
    this.waypointIndex = 0;
    this.nextPathAt = 0;
  }

  // --- Refugio ------------------------------------------------------------------------------------

  // Radio que no puede cruzar ahora: el borde, o más afuera si las Luces están prendidas.
  private keepOutRadius(): number {
    if (this.hunt.isBreaching() && this.variant.canEnterShelter) {
      return 0;
    }
    return REFUGE_EDGE + (World.lightsOn() ? Config.LIGHTS_KEEP_OUT : 0);
  }

  // El mismo objetivo, o uno que respeta el borde del refugio, bengalas y cepos evitados.
  private safeGoal(from: Vector3, goal: Vector3): Vector3 {
    // 0. Miedo a la luz (manada / crías)
    if (this.variant.fearsLight) {
      const fearDist = H.PACK_LIGHT_FEAR_DIST;
      let lightRepulsion = new Vector3(0, 0, 0);
      for (const player of Players.GetPlayers()) {
        const char = player.Character;
        const hasHandLight = char?.FindFirstChild('HandLight', true) !== undefined;
        if (readPlayer(player, 'LampOn') === true || hasHandLight) {
          const root = char?.FindFirstChild('HumanoidRootPart') as BasePart | undefined;
          if (root) {
            const offset = flat(from).sub(flat(root.Position));
            if (offset.Magnitude < fearDist && offset.Magnitude > 0.1) {
              lightRepulsion = lightRepulsion.add(offset.Unit.mul((fearDist - offset.Magnitude) / fearDist));
            }
          }
        }
      }
      for (const flare of Hazards.activeFlares()) {
        const offset = flat(from).sub(flat(flare.position));
        if (offset.Magnitude < fearDist && offset.Magnitude > 0.1) {
          lightRepulsion = lightRepulsion.add(offset.Unit.mul((fearDist - offset.Magnitude) / fearDist));
        }
      }
      if (World.lightsOn()) {
        const fromCenter = flat(from).sub(REFUGE_CENTER);
        if (fromCenter.Magnitude < Config.REFUGE_RADIUS + fearDist && fromCenter.Magnitude > 0.1) {
          lightRepulsion = lightRepulsion.add(fromCenter.Unit);
        }
      }
      for (const child of Workspace.GetChildren()) {
        if (child.Name === 'Vela' && child.IsA('Model')) {
          const pos = child.GetPivot().Position;
          const offset = flat(from).sub(flat(pos));
          if (offset.Magnitude < fearDist && offset.Magnitude > 0.1) {
            lightRepulsion = lightRepulsion.add(offset.Unit.mul((fearDist - offset.Magnitude) / fearDist));
          }
        }
      }
      if (lightRepulsion.Magnitude > 0) {
        return from.add(lightRepulsion.Unit.mul(8));
      }
    }

    // 1. Repulsión de bengalas
    const flareRepulsion = Hazards.repulsionFromFlares(from);
    if (flareRepulsion.Magnitude > 0) {
      return from.add(flareRepulsion.mul(8));
    }
    for (const flare of Hazards.activeFlares()) {
      const offset = flat(goal).sub(flat(flare.position));
      if (offset.Magnitude < flare.radius) {
        const dir = offset.Magnitude > 0.1 ? offset.Unit : Vector3.xAxis;
        goal = flat(flare.position).add(dir.mul(flare.radius + 2));
      }
    }

    // 2. Rodear cepos evitados
    if (Hazards.isNearAvoidedTrap(goal, 3)) {
      for (const trapPos of Hazards.avoidedTrapPositions()) {
        const offset = flat(goal).sub(flat(trapPos));
        if (offset.Magnitude < 3) {
          const dir = offset.Magnitude > 0.1 ? offset.Unit : Vector3.xAxis;
          goal = flat(trapPos).add(dir.mul(4));
        }
      }
    }

    const limit = this.keepOutRadius();
    if (limit <= 0) {
      return goal;
    }
    const toGoal = flat(goal).sub(flat(from));
    if (toGoal.Magnitude < 0.1) {
      return goal;
    }
    const fromCenter = flat(from).sub(REFUGE_CENTER);
    const direction = toGoal.Unit;
    // Cerca del borde y avanzando hacia dentro: rodear por la tangente.
    if (
      fromCenter.Magnitude < limit + 4 &&
      fromCenter.Magnitude > 0.1 &&
      direction.Dot(fromCenter.Unit.mul(-1)) > 0
    ) {
      let tangent = new Vector3(-fromCenter.Z, 0, fromCenter.X).Unit;
      if (tangent.Dot(direction) < 0) {
        tangent = tangent.mul(-1);
      }
      return REFUGE_CENTER.add(fromCenter.Unit.mul(limit + 1)).add(tangent.mul(6));
    }
    const goalFromCenter = flat(goal).sub(REFUGE_CENTER);
    if (goalFromCenter.Magnitude < limit) {
      const out = goalFromCenter.Magnitude > 0.1 ? goalFromCenter.Unit : Vector3.xAxis;
      return REFUGE_CENTER.add(out.mul(limit));
    }
    return goal;
  }

  // --- Señales y embestida ------------------------------------------------------------------------

  // Desde cuándo cada presa está dentro de BREATH_HEAR_DIST (donde se oye su respiración).
  private trackCloseness(now: number, position: Vector3) {
    const near = new Set<Player>();
    for (const prey of this.candidates(position)) {
      if (prey.distance <= H.BREATH_HEAR_DIST) {
        near.add(prey.player);
        if (!this.closeSince.has(prey.player)) {
          this.closeSince.set(prey.player, now);
        }
      }
    }
    const gone: Player[] = [];
    for (const [player] of this.closeSince) {
      if (!near.has(player)) {
        gone.push(player);
      }
    }
    for (const player of gone) {
      this.closeSince.delete(player);
    }
  }

  // §5 y §13: todo ataque tiene antes una señal de SIGNAL_MIN_TIME s o más (la respiración se oye
  // desde BREATH_HEAR_DIST). Ni el golpe ni la embestida salen sin que la presa lleve ese tiempo cerca.
  private canAttack(player: Player, now: number): boolean {
    const since = this.closeSince.get(player);
    return since !== undefined && now - since >= H.SIGNAL_MIN_TIME;
  }

  // En persecución y viendo a la presa a distancia de embestida: se agacha y embiste.
  private tryCharge(now: number, seen: Sighting | undefined) {
    if (this.phase !== 'chase' || !seen || DayNight.getDay() < H.CHARGE_MIN_NIGHT) {
      return;
    }
    const prey = seen.loudest;
    const ready = this.charge.ready(now) && this.charge.inRange(prey.distance);
    if (ready && this.canAttack(prey.player, now) && this.hasLineTo(prey)) {
      this.startCharge(prey);
    }
  }

  // Línea de vista de verdad (seePrey también acepta «te nota» a 15 studs sin verte, y a través
  // de una pared no se embiste).
  private hasLineTo(prey: Prey): boolean {
    const eye = this.root.Position.add(new Vector3(0, EYE_HEIGHT, 0));
    return Workspace.Raycast(eye, prey.root.Position.sub(eye), this.sightParams()) === undefined;
  }

  // Charge espera hasta que acaba; mientras tanto `busy` frena los pensamientos.
  private startCharge(prey: Prey) {
    this.busy = true;
    task.spawn(() => {
      const [ok, result] = pcall(() => {
        if (this.variant.chainCharges && this.variant.chainCharges > 1) {
          return this.charge.runChain(prey, this.variant.chainCharges);
        }
        return this.charge.run(prey);
      });
      this.busy = false;
      if (!this.model.Parent) {
        return;
      }
      const now = os.clock();
      if (!ok) {
        warn(`[HardSon] embestida: ${result}`);
        this.setPhase('stalk', now);
      } else if (result === 'hit') {
        this.retreatFrom(now, prey.root.Position);
      } else {
        this.startChase(now, prey.root.Position); // falló: sigue persiguiendo
      }
    });
  }

  // Lo que Charge necesita de este hijo (Charge no lo importa).
  private chargeHooks(): ChargeHooks {
    return {
      stage: (stage: ChargeStage) => this.setPhase(stage, os.clock()),
      speed: () =>
        HuntStats.speed(DayNight.getDay()) * this.variant.speedMult * (Run.nightFlags.sonFast ?? 1),
      targets: () => {
        const now = os.clock();
        return this.candidates(this.root.Position).filter((prey) => this.canAttack(prey.player, now));
      },
      strike: (prey: Prey) => this.hunt.strike(prey, os.clock(), this.variant.damage),
      ignored: () => this.hunt.sonModels(),
      blockedAt: (point: Vector3) => {
        const limit = this.keepOutRadius();
        return limit > 0 && flat(point).sub(REFUGE_CENTER).Magnitude < limit;
      },
      cooldown: () => this.variant.chargeCooldown ?? H.CHARGE_COOLDOWN,
      stunDuration: () => this.variant.stunOnMiss ?? H.CHARGE_STUN,
    };
  }

  // El pasto salta al andar, más al agacharse y nada si está quieto o aturdido.
  private updateGrass() {
    if (!this.grass) {
      return;
    }
    let rate = 0;
    if (this.phase === 'windup') {
      rate = H.GRASS_RATE_WINDUP;
    } else if (this.phase === 'charge' || (this.phase !== 'stun' && this.goal !== undefined)) {
      rate = H.GRASS_RATE;
    }
    this.grass.Rate = rate;
    this.grass.Enabled = rate > 0;
  }

  // --- Golpe --------------------------------------------------------------------------------------

  // En persecución, golpea a la presa más cercana a H.HIT_DISTANCE (aunque persiga a otra que hizo
  // más ruido; tan cerca siempre la nota) si HardHunt lo permite, y se retira.
  private strikeIfClose(now: number, position: Vector3) {
    if (this.phase !== 'chase') {
      return;
    }
    let closest: Prey | undefined;
    for (const prey of this.candidates(position)) {
      const reachable =
        prey.distance <= math.max(H.HIT_DISTANCE, 5) &&
        math.abs(prey.root.Position.Y - position.Y) <= H.HIT_HEIGHT &&
        this.canAttack(prey.player, now);
      if (reachable && (!closest || prey.distance < closest.distance)) {
        closest = prey;
      }
    }
    if (closest && this.hunt.strike(closest, now, this.variant.damage)) {
      this.retreatFrom(now, closest.root.Position);
    }
  }

  // Después de un golpe camina lejos de la presa HUNT_HIT_RETREAT s (sin atacar).
  private retreatFrom(now: number, preyPosition: Vector3) {
    this.setPhase('retreat', now);
    const away = flat(this.root.Position).sub(flat(preyPosition));
    const direction = away.Magnitude > 0.1 ? away.Unit : randomDirection();
    const half = Config.MAP_SIZE / 2 - 5;
    const goal = flat(this.root.Position).add(direction.mul(H.RETREAT_DISTANCE));
    this.otherGoal = new Vector3(math.clamp(goal.X, -half, half), 0, math.clamp(goal.Z, -half, half));
  }
}
