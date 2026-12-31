// Un servidor reservado, un trazado. Las memorias personales duran la sesión del servidor.
import { PhysicsService, Players, RunService, Workspace } from '@rbxts/services';
import { SoloTravel } from 'common/server/SoloTravel';
import { Places } from 'common/shared/Places';
import { prairie } from 'game/shared/appearances/road/Prairie';
import { bedroom, RoadWorld } from 'game/shared/appearances/road/World';
import { ROAD } from 'game/shared/Config';
import { readWorld } from 'game/shared/WorldState';
import { Remotes } from 'game/shared/Remotes';
import {
  canJoin,
  missing,
  newPlayer,
  newShared,
  options,
  runningBlink,
  type Personal,
} from 'game/shared/road/Journey';
import type { Action } from 'game/shared/story/Road';
import { Traveler } from './Traveler';

const GROUP = 'Travelers';
const RELOAD_SECONDS = 2;

// Una visita sobrevive a los reintentos de carga del avatar, pero no a una desconexión.
interface Visit {
  state: Personal;
  ready: boolean;
  room?: Model;
  traveler?: Traveler;
}

// Leer una sola vez en el servidor. Las reconexiones conservan el avance
// personal y ninguna intención del cliente puede seleccionar el inicio.
function studioStart() {
  if (!RunService.IsStudio()) return;
  switch (readWorld('StudioInicio')) {
    case 'escalera':
      return 7;
    case 'rotura':
      return 8;
    case 'pradera':
      return 10;
    case 'mirador':
      return 12;
    default:
      return;
  }
}

class Session {
  private readonly initial = studioStart();
  private readonly map = new RoadWorld();
  private readonly group = newShared();
  private readonly memories = new Map<number, Personal>();
  private readonly visits = new Map<Player, Visit>();
  private readonly home = new SoloTravel(Places.LOBBY, (player, problem) => {
    warn('[RoadServer]', player.Name, problem);
    const visit = this.visits.get(player);
    if (!visit) return;
    visit.state.returning = undefined;
    visit.traveler?.send('failed');
  });

  start() {
    if (!PhysicsService.IsCollisionGroupRegistered(GROUP)) PhysicsService.RegisterCollisionGroup(GROUP);
    PhysicsService.CollisionGroupSetCollidable(GROUP, GROUP, false);
    this.map.build().Parent = Workspace;
    // Si se omite la subida, preparar primero el suelo que sostendrá al avatar.
    if (this.initial !== undefined && this.initial >= 10) prairie(this.map.root);
    else task.defer(() => prairie(this.map.root));
    Remotes.RoadIntent.onServer((p, op) => this.intent(p, op));
    this.home.start();
    Players.PlayerAdded.Connect((p) => this.join(p));
    Players.PlayerRemoving.Connect((p) => {
      const visit = this.visits.get(p);
      if (visit) visit.state.returning = undefined;
      if (visit?.traveler) visit.traveler.ready = false;
      visit?.room?.Destroy();
      this.visits.delete(p);
      this.releaseStop(p);
      this.clearClimb(p);
      if (this.group.driver?.id === p.UserId) {
        this.group.driver = undefined;
        this.broadcast();
      }
    });
    for (const p of Players.GetPlayers()) this.join(p);
    let elapsed = 0;
    RunService.Heartbeat.Connect((dt) => {
      elapsed += dt;
      if (elapsed < ROAD.tick) return;
      for (const [, visit] of this.visits) {
        visit.traveler?.tick();
        if (visit.state.cp >= 0 && visit.room) {
          visit.room.Destroy();
          visit.room = undefined;
        }
      }
      elapsed = 0;
    });
  }

  private join(p: Player) {
    if (p.Parent !== Players || this.visits.has(p)) return;
    let state = this.memories.get(p.UserId);
    if (!state) {
      state = newPlayer(this.memories.size());
      if (this.initial !== undefined) state.cp = this.initial;
      this.memories.set(p.UserId, state);
    }
    const visit: Visit = { state, ready: false };
    this.visits.set(p, visit);
    if (state.cp < 0) visit.room = bedroom(this.map.root, state.slot);
    task.spawn(() => this.spawn(p, visit));
  }

  private clearClimb(p: Player) {
    const key = tostring(p.UserId);
    if (!this.group.climbers[key]) return;
    delete this.group.climbers[key];
    this.broadcast();
  }

  private spawn(p: Player, visit: Visit) {
    if (p.Parent !== Players || this.visits.get(p) !== visit) return;
    if (visit.traveler) visit.traveler.ready = false;
    visit.traveler = undefined;
    this.releaseStop(p);
    this.clearClimb(p);
    const [ok] = pcall(() => p.LoadCharacterAsync());
    if (p.Parent !== Players || this.visits.get(p) !== visit) return;
    const avatar = p.Character;
    const root = avatar?.FindFirstChild('HumanoidRootPart');
    const body = avatar?.FindFirstChildOfClass('Humanoid');
    const retry = () => task.delay(RELOAD_SECONDS, () => this.spawn(p, visit));
    if (!ok || !avatar || !root?.IsA('BasePart') || !body || body.Health <= 0) {
      retry();
      return;
    }
    const assign = (obj: Instance) => {
      if (obj.IsA('BasePart')) obj.CollisionGroup = GROUP;
    };
    avatar.DescendantAdded.Connect(assign);
    for (const obj of avatar.GetDescendants()) assign(obj);
    body.Died.Once(retry);
    const traveler = new Traveler(
      p,
      visit.state,
      this.group,
      root,
      body,
      () => this.broadcast(),
      (cf) => this.map.moveTraffic(cf),
      () => {
        this.map.openRoute();
        this.group.route = true;
        this.releaseStop(p);
      },
    );
    visit.traveler = traveler;
    if (visit.ready) traveler.start();
  }

  private releaseStop(p: Player) {
    if (this.group.passenger?.id !== p.UserId) return;
    this.map.clearTraffic();
    this.group.passenger = undefined;
    this.broadcast();
  }

  private broadcast() {
    for (const [, visit] of this.visits) visit.traveler?.send();
  }

  private open(t: Traveler) {
    const closed = t.closed;
    t.closed = undefined;
    if (!closed || os.clock() - closed.start < ROAD.blink - ROAD.grace || !t.alive() || t.busy) return;
    if (closed.running) {
      if (!runningBlink(t.state, t.root.Position)) return;
      t.state.repaired = true;
      t.send();
      return;
    }
    if (
      !closed.key ||
      (t.state.phase !== 'walk' && t.state.phase !== 'keys') ||
      missing(t.root.Position, this.group) !== closed.key
    )
      return;
    this.map.restore(closed.key);
    this.group.restored[closed.key] = true;
    this.broadcast();
  }

  private intent(p: Player, op: unknown) {
    const visit = this.visits.get(p);
    if (!visit || !typeIs(op, 'string')) return;
    // La primera señal puede llegar mientras LoadCharacterAsync está esperando.
    if (op === 'ready') visit.ready = true;
    const t = visit.traveler;
    if (!t) return;
    if (op === 'cancel') {
      t.closed = undefined;
      return;
    }
    if (op === 'open') {
      if (t.closed && !t.closed.tap) this.open(t);
      return;
    }
    if (os.clock() < t.next) return;
    if (op === 'ready') {
      t.next = os.clock() + 0.25;
      t.start();
      return;
    }
    if (!t.canAct() || this.home.has(p)) return;
    const s = t.state;
    const pos = t.root.Position;
    if (op === 'close' && s.phase === 'bench') return t.closeEyes();
    if (op === 'close' || op === 'tap') {
      const running = runningBlink(s, pos);
      if ((!running && s.phase !== 'walk' && s.phase !== 'keys') || t.closed) return;
      const key = missing(pos, this.group);
      if (op === 'tap' && key === 'Sun' && s.phase !== 'keys') return;
      t.next = os.clock() + 0.1;
      const closed = { running, key, start: os.clock(), tap: op === 'tap' };
      t.closed = closed;
      if (closed.tap)
        task.delay(ROAD.blink, () => {
          if (t.closed === closed && this.visits.get(p)?.traveler === t) this.open(t);
        });
      return;
    }
    if (op === 'join' && canJoin(s, this.group)) {
      s.cp = this.group.rally;
      t.transition('cloud', () => t.reset());
      return;
    }
    const action = options(pos, s, this.group).find((entry) => entry === op);
    if (!action) return;
    t.closed = undefined;
    if (action === 'left' || action === 'right') return t.grip(action);
    // Al salir se puede pedir ayuda y correr seguido. Al caer se cuentan todas las pulsaciones.
    if (action !== 'help' && action !== 'sprint' && action !== 'getUp')
      t.next = os.clock() + (action === 'lobby' ? 3 : 0.28);
    this.act(t, action);
  }

  private act(t: Traveler, op: Action) {
    const s = t.state;
    switch (op) {
      case 'engine':
        return t.enterCar();
      case 'sit':
        return t.sit();
      case 'advance':
        t.advance();
        if (s.phase === 'impact') this.map.traffic();
        return;
      case 'phone':
        s.answered = true;
        t.send('phone');
        break;
      case 'soda':
        return t.send('soda');
      case 'slip':
        return t.send('slip');
      case 'stamp':
        // Reservar la entrega ya. El sonido y el folio esperan al golpe.
        this.group.stamp = true;
        this.map.deliver(() => {
          if (this.visits.get(t.player)?.traveler === t && t.alive()) t.send('stamp');
        });
        break;
      case 'mirror':
        this.group.angle = (this.group.angle + 1) % 3;
        this.map.rotate(this.group.angle);
        if (this.group.angle === 2) t.send('mirror');
        break;
      case 'sprint':
        s.sprinting = true;
        if (s.phase === 'run') t.body.WalkSpeed = ROAD.run;
        break;
      case 'getUp':
        return t.getUp();
      case 'help':
        s.help = true;
        break;
      case 'climb':
        return t.beginClimb();
      case 'pause':
      case 'resume':
        return t.toggleClimb();
      case 'lobby':
        if (RunService.IsStudio() || Places.LOBBY === 0) return t.send('failed');
        s.returning = true;
        t.send();
        this.home.send(t.player);
        return;
    }
    this.broadcast();
  }
}
class Chapter {
  start() {
    new Session().start();
  }
}
export const RoadServer = new Chapter();
