// El jugador confirma que ya ve suelo. El servidor elige la salida y concede el hallazgo al llegar.
import { PhysicsService, Players, Workspace } from '@rbxts/services';
import type { Stage } from 'game/shared/appearances/dream/Stage';
import { DREAM, VIGIL } from 'game/shared/Config';
import { type Company, hasPhoto, negatives, signs } from 'game/shared/dream/Album';
import type { SceneId } from 'game/shared/dream/Map';
import { Remotes } from 'game/shared/Remotes';
import type { Journey } from './Journey';
import * as Passages from './Passages';
import * as Trials from './Trials';
import type { Rooms } from './World';

type Step = ReturnType<typeof Passages.at>;
interface Traveler extends Passages.Watcher, Trials.Attempts {
  room: SceneId;
  character: Model;
  root: BasePart;
  body: Humanoid;
  moving: boolean;
  after: number;
  nextAction: number;
  blocked?: Step;
  ticket?: number;
  loaded?: boolean;
  ending?: boolean;
  heardHouse?: boolean;
}

const GROUP = 'Dreamers';
const update = Remotes.DreamUpdate;

function place(state: Traveler, cf: CFrame) {
  state.root.AssemblyLinearVelocity = Vector3.zero;
  state.root.AssemblyAngularVelocity = Vector3.zero;
  state.character.PivotTo(cf.mul(new CFrame(0, 3.4, 0)));
}

export class Travel {
  private readonly people = new Map<Player, Traveler>();
  private readonly lives = new Map<Player, number>();
  private serial = 0;

  constructor(
    private readonly rooms: Rooms,
    private readonly run: Journey,
    private readonly onChange: (line: string | undefined, player: Player) => void,
  ) {}

  start() {
    if (!PhysicsService.IsCollisionGroupRegistered(GROUP)) {
      PhysicsService.RegisterCollisionGroup(GROUP);
    }
    PhysicsService.CollisionGroupSetCollidable(GROUP, GROUP, false);
  }

  // Solo nombres y salas confirmadas, sin coordenadas ni actualizaciones por paso.
  company(): Company {
    const rooms: Company = {};
    for (const [player, state] of this.people) {
      if (!state.ending && state.body.Health > 0 && state.character === player.Character) {
        const players = rooms[state.room] ?? [];
        players.push(player.Name);
        rooms[state.room] = players;
      }
    }
    return rooms;
  }

  private regroup() {
    update.fireAll({ kind: 'Company', data: this.company() });
  }

  leave(player: Player) {
    this.people.delete(player);
    this.lives.delete(player);
    this.regroup();
  }

  spawn(player: Player) {
    if (player.Parent !== Players) {
      return;
    }
    const life = (this.lives.get(player) ?? 0) + 1;
    this.lives.set(player, life);
    this.people.delete(player);
    const [ok, err] = pcall(() => player.LoadCharacterAsync());
    if (this.lives.get(player) !== life || player.Parent !== Players) {
      return;
    }
    const retry = () =>
      task.delay(DREAM.respawn, () => {
        if (this.lives.get(player) === life) {
          this.spawn(player);
        }
      });
    const character = player.Character;
    const body = character?.FindFirstChildOfClass('Humanoid');
    const root = character?.FindFirstChild('HumanoidRootPart');
    if (!ok || !character || !body || body.Health <= 0 || !root?.IsA('BasePart')) {
      if (!ok) {
        warn('[Dream] LoadCharacterAsync', err);
      }
      retry();
      return;
    }
    for (const part of character.GetDescendants()) {
      if (part.IsA('BasePart')) {
        part.CollisionGroup = GROUP;
      }
    }
    body.Died.Once(() => {
      this.regroup();
      retry();
    });
    const state: Traveler = { room: 'Field', character, root, body, moving: true, after: 0, nextAction: 0 };
    this.people.set(player, state);
    this.reset(player, state);
  }

  private apart(state: Traveler, room: SceneId, center: CFrame, step?: Step) {
    const positions: Vector3[] = [];
    for (const [, other] of this.people) {
      if (other !== state && other.room === room && other.body.Health > 0 && other.root.Parent) {
        positions.push(other.root.Position);
      }
    }
    return Passages.apart(this.rooms[room], center, positions, step?.port);
  }

  private reset(player: Player, state: Traveler) {
    Trials.clear(state);
    state.pause = undefined;
    state.blocked = undefined;
    const pose = this.apart(state, 'Field', Passages.landing(this.rooms.Field));
    place(state, pose);
    state.root.Anchored = false;
    state.moving = false;
    state.room = 'Field';
    state.after = os.clock() + DREAM.reentry;
    update.fireClient(player, { kind: 'Here', room: 'Field', pose });
    this.regroup();
  }

  ready(player: Player) {
    const state = this.people.get(player);
    if (
      state &&
      !state.moving &&
      state.body.Health > 0 &&
      state.root.Parent === state.character &&
      player.Character === state.character
    ) {
      return state;
    }
    return undefined;
  }

  confirm(player: Player, ticket: unknown) {
    if (
      !typeIs(ticket, 'number') ||
      !(ticket > 0 && ticket <= this.serial) ||
      ticket !== math.floor(ticket)
    ) {
      return;
    }
    const state = this.people.get(player);
    if (state?.ticket === ticket && state.moving) {
      state.loaded = true;
    }
  }

  move(player: Player, step?: Step) {
    const state = this.ready(player);
    if (!state || os.clock() < state.after) {
      return;
    }
    if (!step && (state.room === 'Bedroom' || !hasPhoto(this.run.flags))) {
      return;
    }
    if (step && Passages.at(this.rooms[state.room], state.root.Position) !== step) {
      return;
    }
    const dest = step?.room ?? 'Bedroom';
    this.cross(player, state, dest, Passages.landing(this.rooms[dest], step?.port), step);
  }

  // La elección del álbum es privada. El servidor conoce la cuerda y las ocho
  // posibles llegadas. Nunca acepta un destino que el grupo no haya revelado.
  negative(player: Player, id: unknown) {
    if (!typeIs(id, 'string')) {
      return;
    }
    const state = this.ready(player);
    if (state?.room !== 'Field' || os.clock() < state.after) {
      return;
    }
    const rack = this.rooms.Field.model.GetAttribute('PrintGate');
    if (
      !typeIs(rack, 'CFrame') ||
      !(rack.Position.sub(state.root.Position).Magnitude <= DREAM.printReach + 0.75)
    ) {
      return;
    }
    for (const sign of signs) {
      for (const dest of negatives[sign]) {
        if (id === dest && this.run.flags[`Print${dest}`]) {
          this.cross(player, state, dest, Passages.byCamera(this.rooms[dest]));
          return;
        }
      }
    }
  }

  private cross(player: Player, state: Traveler, dest: SceneId, arrival: CFrame, step?: Step) {
    state.pause = undefined;
    const origin = state.room;
    this.serial++;
    state.ticket = this.serial;
    state.moving = true;
    state.loaded = false;
    state.root.Anchored = true;
    update.fireClient(player, { kind: 'Fade', room: dest, ticket: state.ticket, position: arrival.Position });
    const start = os.clock();
    const [ok] = pcall(() => {
      if (Workspace.StreamingEnabled) {
        player.RequestStreamAroundAsync(arrival.Position, DREAM.streamTimeout);
      }
    });
    while (ok && this.people.get(player) === state && os.clock() - start < DREAM.streamTimeout) {
      if (state.loaded && os.clock() - start >= DREAM.fade) {
        break;
      }
      task.wait();
    }
    if (this.people.get(player) !== state || !state.root.Parent) {
      return;
    }
    state.moving = false;
    state.ticket = undefined;
    state.after = os.clock() + DREAM.reentry;
    if (state.body.Health <= 0 || !ok || !state.loaded) {
      state.blocked = step;
      state.root.Anchored = false;
      update.fireClient(player, { kind: 'Stay' });
      return;
    }
    const pose = this.apart(state, dest, arrival, step);
    place(state, pose);
    state.root.Anchored = false;
    Trials.clear(state);
    state.room = dest;
    const result = this.run.arrive(origin, step?.id !== undefined ? step : undefined);
    // Un paso de vuelta ya revela el recuerdo. La sombra solo pertenece a la ida.
    const stitch =
      step?.id === this.run.stitch && !this.run.flags.Memory ? { from: origin, at: arrival } : undefined;
    update.fireClient(player, { kind: 'Here', room: dest, pose, stitch });
    if (result.changed) {
      this.onChange(result.line, player);
    }
    this.regroup();
  }

  private reward(player: Player, id: 'Feather' | 'Petal') {
    const change = this.run.signal(id);
    if (change.changed) {
      this.onChange(change.line, player);
    } else {
      update.fireClient(player, { kind: 'Line', id: id === 'Petal' ? 'PetalEcho' : 'FeatherEcho' });
    }
  }

  // La única entrada es un prompt de la sala actual, ya validado por Chapter.
  play(player: Player, id: string) {
    const visitor = this.ready(player);
    if (visitor?.room !== 'Park') {
      return false;
    }
    const now = Workspace.GetServerTimeNow();
    if (id === 'Song') {
      const song = Trials.listen(visitor, this.run.map.seed, this.rooms.Park.variant, now);
      update.fireClient(player, { kind: 'Song', ...song });
      return true;
    }
    if (id !== 'Petal1' && id !== 'Petal2' && id !== 'Petal3') {
      return false;
    }
    const key = tonumber(id.sub(6)) ?? 0;
    const result = Trials.answer(visitor, key, now);
    if (result === 'Petal') {
      update.fireClient(player, { kind: 'Key', id: key, index: VIGIL.melodySize });
      this.reward(player, 'Petal');
    } else if (result === 'Next') {
      update.fireClient(player, { kind: 'Key', id: key, index: visitor.echo?.index ?? 0 });
    } else {
      update.fireClient(player, { kind: 'Line', id: result });
    }
    return true;
  }

  private watch(player: Player, state: Traveler, field: Stage, grounded: boolean) {
    const p = field.cf.PointToObjectSpace(state.root.Position);
    const previous = state.crossing;
    const change = Trials.cross(state, p, grounded, Workspace.GetServerTimeNow());
    const active = state.crossing !== undefined;
    if ((previous !== undefined) !== active) {
      update.fireClient(player, { kind: 'Lane', active });
      if (previous && previous.depth > 0 && !change?.won) {
        update.fireClient(player, { kind: 'Line', id: 'LostLane' });
      }
    }
    if (change?.reset) {
      place(state, field.cf.mul(change.reset));
      state.after = os.clock() + DREAM.reentry;
      update.fireClient(player, { kind: 'Line', id: 'Caught' });
    } else if (change?.won) {
      this.reward(player, 'Feather');
    }
  }

  // Cada jugador abre su propia puerta. El resto puede seguir buscando recuerdos.
  finish(player: Player) {
    const state = this.ready(player);
    const field = this.rooms.Field;
    const threshold = field.threshold;
    if (!state || !threshold || state.room !== 'Field' || this.run.count !== DREAM.total) {
      return;
    }
    if (!Passages.inReach(field, field.actions.EnterHouse, state.root.Position)) {
      return;
    }
    state.moving = true;
    state.ending = true;
    state.root.Anchored = true;
    place(state, threshold.mul(new CFrame(0, 0, 5.7)));
    update.fireClient(player, { kind: 'Finale', threshold });
    this.regroup();
    task.delay(DREAM.doorTime, () => {
      if (this.people.get(player) === state && state.ending && state.root.Parent) {
        place(state, threshold.mul(new CFrame(0, 0, -3)));
      }
    });
  }

  ending(player: Player) {
    return this.people.get(player)?.ending === true;
  }

  stay(player: Player) {
    const state = this.people.get(player);
    if (state?.ending && state.body.Health > 0) {
      state.ending = false;
      this.reset(player, state);
    }
  }

  tick(discover: (player: Player, room: Stage, id: string) => void) {
    for (const [player] of this.people) {
      const state = this.ready(player);
      if (!state || os.clock() < state.after) {
        continue;
      }
      const room = this.rooms[state.room];
      const pos = state.root.Position;
      const step = Passages.at(room, pos);
      if (state.blocked && state.blocked === step) {
        continue;
      }
      state.blocked = undefined;
      const open = this.run.count === DREAM.total;
      const grounded = state.body.FloorMaterial !== Enum.Material.Air;
      if (pos.Y < DREAM.rescue || pos.sub(room.cf.Position).Magnitude > DREAM.spacing / 2) {
        this.reset(player, state);
        update.fireClient(player, { kind: 'Line', id: 'Fell' });
      } else if (state.room === 'Field' && Passages.beyondFence(room, pos, open)) {
        this.reset(player, state);
        update.fireClient(player, { kind: 'Line', id: 'Fence' });
      } else if (step) {
        task.spawn(() => this.move(player, step));
      } else if (state.room === 'Field' && (state.crossing !== undefined || pos.X < -59)) {
        this.watch(player, state, room, grounded);
      } else if (grounded && Passages.onSand(room, pos, this.run.flags)) {
        discover(player, room, 'Follow');
      } else if (!this.run.flags.Skip && grounded && Passages.onSquare(room, pos)) {
        discover(player, room, 'Skip');
      } else if (!this.run.flags.Reflection && Passages.paused(room, state, pos, grounded, os.clock())) {
        discover(player, room, 'Reflection');
      } else if (
        open &&
        !state.heardHouse &&
        room.threshold &&
        pos.sub(room.threshold.Position).Magnitude < DREAM.houseVoiceRange
      ) {
        state.heardHouse = true;
        update.fireClient(player, { kind: 'Line', id: 'House' });
      }
    }
  }
}
