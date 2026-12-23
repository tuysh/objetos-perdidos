// Colas de los cuartos del lobby: quien entra en un cuarto se une a su grupo. Cuando entra
// el primero empieza la cuenta atrás del cuarto (más corta si el cuarto se llena); al terminar,
// el grupo (hasta `size` jugadores) viaja junto a un servidor RESERVADO del juego.
import { Players, RunService, TeleportService } from '@rbxts/services';
import { tripFor } from 'common/shared/GameMode';
import { Places } from 'common/shared/Places';
import * as Config from 'lobby/shared/Config';
import { type QueueState, Remotes } from 'lobby/shared/Remotes';
import { Story } from 'lobby/shared/Story';
import { Boards } from './Boards';
import { type Bedroom, Room } from './Room';

interface RoomQueue {
  room: Bedroom;
  members: Player[]; // en orden de llegada; solo los primeros `room.size` viajan
  countdownEndsAt?: number;
}

function isInZone(player: Player, zone: BasePart): boolean {
  const root = player.Character?.FindFirstChild('HumanoidRootPart');
  if (!root?.IsA('BasePart')) {
    return false;
  }
  const rel = zone.CFrame.PointToObjectSpace(root.Position);
  const half = zone.Size.div(2);
  return math.abs(rel.X) <= half.X && math.abs(rel.Y) <= half.Y && math.abs(rel.Z) <= half.Z;
}

function partyOf(queue: RoomQueue): Player[] {
  const group: Player[] = [];
  const limit = math.min(queue.members.size(), queue.room.size);
  for (let i = 0; i < limit; i++) {
    group.push(queue.members[i]);
  }
  return group;
}

function notice(players: Player[], text: string) {
  for (const player of players) {
    Remotes.Notice.fireClient(player, text);
  }
}

// Por qué no se puede viajar ahora, o undefined si sí se puede.
function blockedReason(): string | undefined {
  if (RunService.IsStudio()) {
    return Story.doorStudio;
  }
  if (Places.GAME === 0) {
    return Story.doorNotConfigured;
  }
  return undefined;
}

class LobbyQueue {
  private readonly queues: RoomQueue[] = [];
  private readonly launching = new Set<Player>(); // ya en proceso de teletransporte
  private readonly lastSent = new Map<Player, string>(); // último estado enviado, para no repetir mensajes

  start() {
    this.queues.clear();
    for (const room of Room.bedrooms) {
      this.queues.push({ room, members: [] });
    }

    // Si un teletransporte falla después de empezar (p. ej. el servidor reservado no responde),
    // el jugador sigue aquí: lo devolvemos a la cola y le avisamos.
    TeleportService.TeleportInitFailed.Connect((player, _result, message) => {
      warn('[Queue] TeleportInitFailed:', player.Name, message);
      this.launching.delete(player);
      Remotes.Notice.fireClient(player, Story.doorFailed);
    });

    Players.PlayerRemoving.Connect((player) => {
      this.launching.delete(player);
      this.lastSent.delete(player);
    });

    task.spawn(() => {
      // eslint-disable-next-line no-constant-condition
      while (true) {
        task.wait(Config.QUEUE_TICK);
        for (const queue of this.queues) {
          this.tick(queue);
        }
        this.broadcast();
      }
    });
  }

  // Actualiza `queue.members`: conserva el orden de llegada, quita a quien salió y añade a los nuevos.
  private refreshMembers(queue: RoomQueue) {
    const zone = queue.room.zone;
    const stillHere: Player[] = [];
    for (const player of queue.members) {
      if (player.Parent && !this.launching.has(player) && isInZone(player, zone)) {
        stillHere.push(player);
      }
    }
    for (const player of Players.GetPlayers()) {
      if (!this.launching.has(player) && !stillHere.includes(player) && isInZone(player, zone)) {
        stillHere.push(player);
      }
    }
    queue.members = stillHere;
  }

  private launch(group: Player[], beds: number) {
    if (group.size() === 0) {
      return;
    }
    const reason = blockedReason();
    if (reason !== undefined) {
      notice(group, reason);
      return;
    }

    for (const player of group) {
      this.launching.add(player);
    }
    notice(group, Story.doorOpening);

    const options = new Instance('TeleportOptions');
    options.ShouldReserveServer = true;
    // Se recuerdan todas las camas del cuarto aunque el grupo salga sin llenarlo.
    options.SetTeleportData(tripFor(Boards.mode(group[0]), beds, Boards.mods(group[0])));
    const [ok, err] = pcall(() => TeleportService.TeleportAsync(Places.GAME, group, options));
    if (!ok) {
      warn('[Queue] TeleportAsync falló:', err);
      for (const player of group) {
        this.launching.delete(player);
      }
      notice(group, Story.doorFailed);
    }
  }

  // Estado de la cola para un jugador: la del cuarto donde está, o vacío si no está en ninguno.
  private stateFor(player: Player): QueueState {
    for (const queue of this.queues) {
      if (!queue.members.includes(player)) {
        continue;
      }
      const group = partyOf(queue);
      const inGroup = group.includes(player);
      return {
        inQueue: inGroup,
        waiting: !inGroup, // en el cuarto pero sin cama
        count: group.size(),
        max: queue.room.size,
        secondsLeft:
          queue.countdownEndsAt !== undefined
            ? math.max(0, math.ceil(queue.countdownEndsAt - os.clock()))
            : undefined,
        mode: Boards.mode(group[0]), // el del primero del cuarto, como los modificadores
      };
    }
    return {
      inQueue: false,
      waiting: false,
      count: 0,
      max: 0,
      mode: Boards.mode(player),
    };
  }

  // Envía a cada jugador su estado de la cola (solo si cambió).
  private broadcast() {
    for (const player of Players.GetPlayers()) {
      const state = this.stateFor(player);
      const key = `${state.inQueue}|${state.waiting}|${state.count}|${state.max}|${state.secondsLeft}|${state.mode}`;
      if (this.lastSent.get(player) !== key) {
        this.lastSent.set(player, key);
        Remotes.QueueState.fireClient(player, state);
      }
    }
  }

  private tick(queue: RoomQueue) {
    this.refreshMembers(queue);
    const now = os.clock();
    if (queue.members.size() === 0) {
      queue.countdownEndsAt = undefined;
      return;
    }
    if (queue.countdownEndsAt === undefined) {
      queue.countdownEndsAt = now + queue.room.countdown;
    }
    if (queue.members.size() >= queue.room.size) {
      queue.countdownEndsAt = math.min(queue.countdownEndsAt, now + Config.FULL_COUNTDOWN);
    }
    if (now >= queue.countdownEndsAt) {
      queue.countdownEndsAt = undefined;
      this.launch(partyOf(queue), queue.room.size);
      this.refreshMembers(queue); // los que viajaron salen; los que sobraron vuelven a esperar
    }
  }
}

export const Queue = new LobbyQueue();
