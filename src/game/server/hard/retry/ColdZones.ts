// Zona fría: celda de 16 studs a la que el hijo no puede llegar (docs/modo-dificil.md, sección 12).
// Se calcula al entrar, con caché. Decisión 18: no se precalcula el mapa.
import { PathfindingService, Players, RunService } from '@rbxts/services';
import { livingRoot } from 'game/server/economy/digging/Field';
import { Run } from 'game/server/run/Run';
import { TerrainGen } from 'game/server/world/TerrainGen';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { readPlayer } from 'game/shared/WorldState';

const H = Config.HardMode;
const TICK = 1;
const HALF = Config.MAP_SIZE / 2;

interface ColdJob {
  key: string;
  center: Vector3;
}

interface Stay {
  key: string;
  since: number;
  frost: boolean;
}

class ColdZonesSystem {
  private started = false;
  private generation = 0;
  private pumping = false;
  private readonly cache = new Map<string, boolean>();
  private readonly waiting = new Set<string>();
  private readonly queue: ColdJob[] = [];
  private readonly stay = new Map<Player, Stay>();

  start() {
    if (this.started) {
      return;
    }
    this.started = true;
    Players.PlayerRemoving.Connect((player) => this.stay.delete(player));
    Run.restarted.connect(() => this.reset());
    task.spawn(() => this.loop());
    if (RunService.IsStudio()) {
      const globals = _G as unknown as { hardCold?: () => void };
      globals.hardCold = () => {
        for (const player of Players.GetPlayers()) {
          const root = livingRoot(player);
          if (!root) {
            continue;
          }
          const key = this.keyOf(root.Position);
          print(`[Cold] ${player.Name} ${key} fria=${this.cache.get(key)} caché=${this.cache.size()}`);
        }
      };
    }
  }

  private loop() {
    while (true) {
      task.wait(TICK);
      if (Run.isHard()) {
        for (const player of Players.GetPlayers()) {
          this.watch(player);
        }
      }
    }
  }

  private watch(player: Player) {
    const root = livingRoot(player);
    if (!root || readPlayer(player, 'HiddenIn') !== undefined || Config.isInRefuge(root.Position)) {
      this.clearStay(player);
      return;
    }
    const key = this.keyOf(root.Position);
    const known = this.cache.get(key);
    if (known === undefined) {
      this.enqueue(key, this.centerOf(root.Position));
      this.clearStay(player);
      return;
    }
    if (!known) {
      this.clearStay(player);
      return;
    }
    let stay = this.stay.get(player);
    if (!stay || stay.key !== key) {
      stay = { key, since: os.clock(), frost: false };
      this.stay.set(player, stay);
    }
    if (os.clock() - stay.since < H.COLD_ZONE_TIME) {
      return;
    }
    if (!stay.frost) {
      stay.frost = true;
      Remotes.Frost.fireClient(player, true);
    }
    const humanoid = player.Character?.FindFirstChildOfClass('Humanoid');
    if (humanoid && humanoid.Health > 0) {
      humanoid.TakeDamage(H.COLD_ZONE_DAMAGE);
    }
  }

  private clearStay(player: Player) {
    const stay = this.stay.get(player);
    if (stay?.frost) {
      Remotes.Frost.fireClient(player, false);
    }
    this.stay.delete(player);
  }

  private keyOf(position: Vector3): string {
    const cx = math.floor((position.X + HALF) / H.COLD_CELL_SIZE);
    const cz = math.floor((position.Z + HALF) / H.COLD_CELL_SIZE);
    return `${cx}_${cz}`;
  }

  private centerOf(position: Vector3): Vector3 {
    const cx = math.floor((position.X + HALF) / H.COLD_CELL_SIZE);
    const cz = math.floor((position.Z + HALF) / H.COLD_CELL_SIZE);
    return new Vector3(-HALF + (cx + 0.5) * H.COLD_CELL_SIZE, 0, -HALF + (cz + 0.5) * H.COLD_CELL_SIZE);
  }

  private enqueue(key: string, center: Vector3) {
    if (this.cache.has(key) || this.waiting.has(key)) {
      return;
    }
    this.waiting.add(key);
    this.queue.push({ key, center });
    if (!this.pumping) {
      this.pump();
    }
  }

  private pump() {
    const generation = this.generation;
    this.pumping = true;
    task.spawn(() => {
      while (generation === this.generation && this.queue.size() > 0) {
        const job = this.queue.shift();
        if (!job) {
          break;
        }
        const cold = this.probe(job.center);
        if (generation !== this.generation) {
          return;
        }
        this.cache.set(job.key, cold);
        this.waiting.delete(job.key);
      }
      if (generation !== this.generation) {
        return;
      }
      this.pumping = false;
      if (this.queue.size() > 0) {
        this.pump();
      }
    });
  }

  // true si el hijo no tiene camino desde el borde del mapa hasta la celda.
  private probe(center: Vector3): boolean {
    const flat = new Vector3(center.X, 0, center.Z);
    if (flat.Magnitude < 8) {
      return false;
    }
    const edge = flat.Unit.mul(HALF - 8);
    const path = PathfindingService.CreatePath({
      AgentRadius: H.COLD_AGENT_RADIUS,
      AgentHeight: H.COLD_AGENT_HEIGHT,
      AgentCanClimb: false,
    });
    const from = new Vector3(edge.X, TerrainGen.groundAt(edge.X, edge.Z) + 3, edge.Z);
    const to = new Vector3(center.X, TerrainGen.groundAt(center.X, center.Z) + 3, center.Z);
    const [ok] = pcall(() => path.ComputeAsync(from, to));
    return ok && path.Status !== Enum.PathStatus.Success;
  }

  private reset() {
    this.generation += 1;
    this.pumping = false;
    this.cache.clear();
    this.waiting.clear();
    this.queue.clear();
    for (const player of Players.GetPlayers()) {
      this.clearStay(player);
    }
  }
}

export const ColdZones = new ColdZonesSystem();
