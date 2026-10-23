// Un hijo de Sol y la Luna durante la noche: su cuerpo y su cerebro (docs/diseno-loop.md,
// sección 5). Lo crea y lo borra creatures/Creature, que decide cuántos salen y cuándo; aquí está
// cómo se mueve. Lo que hace depende de la noche (Config.SON_*_FROM):
//   N1   camina lejos, no persigue
//   N2+  persigue a quien ve (distancia y línea de visión) y pierde el interés
//   N4+  si nadie está afuera rodea el refugio y golpea las paredes (solo susto)
//   N8+  sin verte, va al último lugar donde te vio
//   N16+ con alguien afuera, corta camino hacia el refugio
//   N20+ apunta 2 s adelante de tu ruta
// Nunca pasa del borde del refugio (ni de las Luces) salvo en una irrupción.
// El servidor solo mueve la raíz; cada cliente lo anima según el atributo Mode (common SonAnimation).
import { Players, Workspace } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import { DayNight } from 'game/server/cycle/DayNight';
import { Nights } from 'game/server/cycle/Nights';
import { Run } from 'game/server/run/Run';
import { World } from 'game/server/world/World';
import * as CreatureLook from 'game/shared/appearances/Creature';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { SystemLines } from 'game/shared/story/SystemLines';
import { readPlayer } from 'game/shared/WorldState';
import type { Creature } from './Creature';

type SonMode = 'chase' | 'stare' | 'wander';

// Alguien a quien el hijo vio, tal como estaba al verlo.
export interface Prey {
  player: Player;
  character: Model;
  humanoid: Humanoid;
  root: BasePart;
  distance: number;
  seenAt: Vector3; // dónde estaba al verlo por última vez
}

const TICK = 0.25;
const HIT_DISTANCE = 4;
const REFUGE_EDGE = Config.REFUGE_RADIUS + 3; // sin irrupción, nunca pasa de aquí hacia el centro
const RED_MOON_EXTRA_SPEED = 1.5;
const RED_PEAK_EXTRA_SPEED = 2.5; // el pico de la Noche Roja, a las 3:17

function flat(vector: Vector3): Vector3 {
  return new Vector3(vector.X, 0, vector.Z);
}

const REFUGE_CENTER = flat(Config.REFUGE_CENTER);

// Fuera del mapa jugable (salas secretas, alcantarilla): ahí el hijo no busca a nadie.
function outsideMap(position: Vector3): boolean {
  return (
    math.max(math.abs(position.X), math.abs(position.Z)) >
    Config.MAP_SIZE / 2 + 50
  );
}

function aliveBody(player: Player):
  | {
      character: Model;
      humanoid: Humanoid;
      root: BasePart;
    }
  | undefined {
  const character = player.Character;
  const humanoid = character?.FindFirstChildOfClass('Humanoid');
  const root = character?.FindFirstChild('HumanoidRootPart');
  if (
    !character ||
    !humanoid ||
    !root?.IsA('BasePart') ||
    humanoid.Health <= 0
  ) {
    return undefined;
  }
  return {
    character,
    humanoid,
    root,
  };
}

function anyoneOutside(): boolean {
  return Players.GetPlayers().some((player) => {
    const body = aliveBody(player);
    return (
      body !== undefined &&
      !Config.isInRefuge(body.root.Position) &&
      !outsideMap(body.root.Position)
    );
  });
}

// Velocidad de esta noche con todo lo que la cambia.
function currentSpeed(): number {
  let speed = Config.sonStats(DayNight.getDay()).speed;
  if (Nights.has('Roja')) {
    speed += RED_MOON_EXTRA_SPEED;
  }
  if (Run.isVictim()) {
    speed *= 1 - Config.VICTIM_SON_SLOW;
  }
  speed *= 1 - (Run.nightFlags.sonSlow ?? 0); // le creíste al visitante
  if (os.clock() < (Run.nightFlags.redPeak ?? 0)) {
    speed += RED_PEAK_EXTRA_SPEED;
  }
  return speed;
}

function randomDirection(): Vector3 {
  const angle = math.random() * math.pi * 2;
  return new Vector3(math.cos(angle), 0, math.sin(angle));
}

export class Son {
  readonly model: Model;
  private readonly root: BasePart;
  private readonly humanoid: Humanoid;
  private mode?: SonMode;
  private goal?: Vector3; // adonde camina sin presa
  private prey?: Prey;
  private lastSeenTime = 0;
  private readonly screamedAt = new Set<Player>(); // grita una sola vez por jugador
  // Ritmo del pánico: se detiene a mirarte y se lanza; ráfagas de carrera
  private stareUntil = 0;
  private nextStare = 0;
  private burstUntil = 0;
  private burstMultiplier = 1;
  private nextSprint = 0;
  // Rodear el refugio
  private circleAngle?: number;
  private nextBang = 0;

  // Lo pone en `groundPosition` y empieza a pensar cada TICK hasta que lo borren.
  constructor(
    groundPosition: Vector3,
    silent: boolean,
    private readonly creatures: typeof Creature,
  ) {
    this.model = CreatureLook.create(groundPosition, silent);
    this.root = this.model.PrimaryPart!;
    Sfx.loop('son.growl', this.root, {
      volume: 1,
      minDistance: 8,
      maxDistance: 120,
    });

    this.humanoid = new Instance('Humanoid');
    this.humanoid.RigType = Enum.HumanoidRigType.R15; // sin piernas reales: R15 usa HipHeight para flotar
    this.humanoid.HipHeight = CreatureLook.HIP_HEIGHT;
    this.humanoid.RequiresNeck = false;
    this.humanoid.WalkSpeed = currentSpeed();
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

    task.spawn(() => {
      while (this.model.Parent) {
        this.think(os.clock());
        task.wait(TICK);
      }
    });
  }

  position(): Vector3 {
    return this.root.Position;
  }

  destroy() {
    this.model.Destroy();
  }

  private think(now: number) {
    const night = DayNight.getDay();
    const position = this.root.Position;
    const baseSpeed = currentSpeed();
    this.creatures.moved.fire(position);

    // Seguro: si de algún modo entró al refugio sin irrupción, sacarlo al borde.
    const fromCenter = flat(position).sub(REFUGE_CENTER);
    if (
      !this.creatures.isBreaching() &&
      fromCenter.Magnitude < REFUGE_EDGE - 1
    ) {
      const out =
        fromCenter.Magnitude > 0.1 ? fromCenter.Unit : new Vector3(1, 0, 0);
      const edge = REFUGE_CENTER.add(out.mul(REFUGE_EDGE)).add(
        new Vector3(0, CreatureLook.HIP_HEIGHT + 1, 0),
      );
      this.model.PivotTo(new CFrame(edge));
      return;
    }

    // Noche 1: camina lejos, no persigue.
    if (night < Config.SON_CHASE_FROM) {
      this.setMode('wander');
      this.humanoid.WalkSpeed = baseSpeed * 0.6;
      this.humanoid.MoveTo(this.wanderGoal(position, Config.MAP_SIZE * 0.3));
      return;
    }

    const visible = this.closestVisiblePrey(position, night);
    if (visible) {
      if (!this.screamedAt.has(visible.player)) {
        this.screamedAt.add(visible.player);
        Sfx.at(this.root, 'son.scream', {
          volume: 2,
        });
      }
      this.prey = visible;
      this.lastSeenTime = now;
    } else if (
      this.prey &&
      now - this.lastSeenTime > Config.sonStats(night).interest
    ) {
      this.prey = undefined; // perdió el interés
    }

    const prey = this.prey;
    if (prey && prey.player.Parent && prey.humanoid.Health > 0) {
      this.chase(prey, visible !== undefined, position, now, night, baseSpeed);
      return;
    }

    this.prey = undefined;
    this.humanoid.WalkSpeed = baseSpeed;
    this.setMode('wander');
    const someoneOutside = anyoneOutside();
    if (!someoneOutside && night >= Config.SON_CIRCLE_FROM) {
      this.circleRefuge(fromCenter, now);
    } else if (someoneOutside && night >= Config.SON_CUT_FROM) {
      this.humanoid.MoveTo(this.safeGoal(position, REFUGE_CENTER)); // espera a quien vuelve
    } else {
      const radius = math.random(60, math.floor(Config.MAP_SIZE * 0.45));
      this.humanoid.MoveTo(
        this.safeGoal(position, this.wanderGoal(position, radius)),
      );
    }
  }

  private chase(
    prey: Prey,
    canSee: boolean,
    position: Vector3,
    now: number,
    night: number,
    baseSpeed: number,
  ) {
    const distance = flat(prey.root.Position).sub(flat(position)).Magnitude;
    let aim = prey.root.Position;
    if (!canSee && night >= Config.SON_LAST_SEEN_FROM) {
      aim = prey.seenAt; // no te ve: va adonde te vio por última vez
    } else if (night >= Config.SON_PREDICT_FROM) {
      aim = prey.root.Position.add(
        prey.root.AssemblyLinearVelocity.mul(Config.SON_PREDICT_SECONDS),
      );
    }

    if (
      now >= this.stareUntil &&
      now >= this.nextStare &&
      distance > 14 &&
      distance < 40 &&
      math.random() < 0.15
    ) {
      this.stareUntil = now + 1 + math.random() * 0.6;
      this.nextStare = now + 12 + math.random() * 8;
    }
    const staring = now < this.stareUntil;
    this.setMode(staring ? 'stare' : 'chase');
    if (staring) {
      this.humanoid.WalkSpeed = 0;
      const look = flat(prey.root.Position).sub(flat(position));
      if (look.Magnitude > 0.1) {
        this.root.CFrame = CFrame.lookAt(position, position.add(look));
      }
      // al terminar de mirar: embestida
      this.burstUntil = this.stareUntil + 0.9;
      this.burstMultiplier = 1.6;
    } else {
      if (now >= this.nextSprint) {
        this.nextSprint = now + 5 + math.random() * 2;
        this.burstUntil = now + 1.5;
        this.burstMultiplier = 1.25;
      }
      this.humanoid.WalkSpeed =
        baseSpeed * (now < this.burstUntil ? this.burstMultiplier : 1);
      this.humanoid.MoveTo(this.safeGoal(position, aim));
    }
    if (canSee && distance <= HIT_DISTANCE) {
      this.creatures.hit(prey, now);
    }
  }

  // Nadie afuera: rodea el refugio y a veces golpea las paredes (con todo comprado, solo susto).
  private circleRefuge(fromCenter: Vector3, now: number) {
    this.circleAngle =
      (this.circleAngle ?? math.atan2(fromCenter.Z, fromCenter.X)) + 0.12;
    const radius = this.keepOutRadius() + 2;
    this.humanoid.MoveTo(
      REFUGE_CENTER.add(
        new Vector3(
          math.cos(this.circleAngle),
          0,
          math.sin(this.circleAngle),
        ).mul(radius),
      ),
    );
    if (
      now > this.nextBang &&
      fromCenter.Magnitude < this.keepOutRadius() + 8
    ) {
      this.nextBang = now + 14 + math.random() * 10;
      Sfx.at(this.root, 'son.step', {
        volume: 3,
        speed: 0.8,
      });
      Remotes.Notify.fireAll(SystemLines.creatureBang);
    }
  }

  // Un punto al azar a `radius` del refugio; cambia solo al llegar al anterior.
  private wanderGoal(position: Vector3, radius: number): Vector3 {
    if (!this.goal || flat(this.goal).sub(flat(position)).Magnitude < 6) {
      this.goal = REFUGE_CENTER.add(randomDirection().mul(radius));
    }
    return this.goal;
  }

  // Radio que no puede cruzar ahora: el borde, o más afuera si las Luces están prendidas.
  private keepOutRadius(): number {
    if (this.creatures.isBreaching()) {
      return 0;
    }
    return REFUGE_EDGE + (World.lightsOn() ? Config.LIGHTS_KEEP_OUT : 0);
  }

  // El mismo objetivo, o uno que respeta el borde del refugio.
  private safeGoal(from: Vector3, goal: Vector3): Vector3 {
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
      return REFUGE_CENTER.add(fromCenter.Unit.mul(limit + 1)).add(
        tangent.mul(6),
      );
    }
    const goalFromCenter = flat(goal).sub(REFUGE_CENTER);
    if (goalFromCenter.Magnitude < limit) {
      const out =
        goalFromCenter.Magnitude > 0.1 ? goalFromCenter.Unit : Vector3.xAxis;
      return REFUGE_CENTER.add(out.mul(limit));
    }
    return goal;
  }

  // El jugador más cercano que ve ahora: dentro de su detección y sin nada en medio.
  private closestVisiblePrey(from: Vector3, night: number): Prey | undefined {
    const detect = Config.sonStats(night).detect;
    const breaching = this.creatures.isBreaching();
    const sight = this.sightParams();
    const eye = from.add(new Vector3(0, 4, 0));
    let closest: Prey | undefined;
    for (const player of Players.GetPlayers()) {
      const body = aliveBody(player);
      if (!body || readPlayer(player, 'InVision') === true) {
        continue;
      }
      const at = body.root.Position;
      if (outsideMap(at) || (!breaching && Config.isInRefuge(at))) {
        continue;
      }
      const distance = flat(at).sub(flat(from)).Magnitude;
      if (distance > detect || (closest && distance >= closest.distance)) {
        continue;
      }
      const hit = Workspace.Raycast(eye, at.sub(eye), sight);
      if (hit && hit.Position.sub(at).Magnitude >= 3) {
        continue;
      }
      closest = {
        player,
        ...body,
        distance,
        seenAt: at,
      };
    }
    return closest;
  }

  // La vista atraviesa a los hijos y a los jugadores: solo la tapa el mundo.
  private sightParams(): RaycastParams {
    const params = new RaycastParams();
    params.FilterType = Enum.RaycastFilterType.Exclude;
    const ignore: Instance[] = this.creatures.sonModels();
    for (const player of Players.GetPlayers()) {
      if (player.Character) {
        ignore.push(player.Character);
      }
    }
    params.FilterDescendantsInstances = ignore;
    return params;
  }

  private setMode(mode: SonMode) {
    if (this.mode === mode) {
      return;
    }
    this.mode = mode;
    this.model.SetAttribute('Mode', mode);
  }
}
