// Registro hoja de peligros físicos temporales del modo difícil (hunt/):
// bengalas activas, cepos armados y posiciones de cepos evitados.
// Las herramientas (tools/) escriben aquí y la IA del cazador (hunt/HardSon) lee de aquí.
// Cero dependencias circulares: Hazards nunca importa herramientas ni cazadores.
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { Signal } from 'common/shared/Signal';

export interface ActiveFlare {
  id: string;
  position: Vector3;
  radius: number;
  expiresAt: number;
}

export interface ArmedTrap {
  id: string;
  owner: Player;
  position: Vector3;
  model?: Model;
  placedAt: number;
}

class HazardSystem {
  // Disparado para aturdir a cazadores en un radio (o a todos si no se pasa posición).
  readonly stunned = new Signal<[duration: number, targetPos?: Vector3, radius?: number]>();

  private flares = new Map<string, ActiveFlare>();
  private traps = new Map<string, ArmedTrap>();
  private avoidedTraps: Vector3[] = [];

  constructor() {
    Run.restarted.connect(() => this.reset());
  }

  // --- Bengalas ---

  addFlare(
    id: string,
    position: Vector3,
    radius: number = Config.HardMode.FLARE_RADIUS,
    duration: number = Config.HardMode.FLARE_TIME,
  ): ActiveFlare {
    const flare: ActiveFlare = {
      id,
      position,
      radius,
      expiresAt: os.clock() + duration,
    };
    this.flares.set(id, flare);
    return flare;
  }

  removeFlare(id: string) {
    this.flares.delete(id);
  }

  activeFlares(): ActiveFlare[] {
    const now = os.clock();
    const result: ActiveFlare[] = [];
    for (const [id, flare] of this.flares) {
      if (now < flare.expiresAt) {
        result.push(flare);
      } else {
        this.flares.delete(id);
      }
    }
    return result;
  }

  nearestFlare(from: Vector3): ActiveFlare | undefined {
    let nearest: ActiveFlare | undefined;
    let minDistance = math.huge;
    for (const flare of this.activeFlares()) {
      const distance = from.sub(flare.position).Magnitude;
      if (distance < minDistance) {
        minDistance = distance;
        nearest = flare;
      }
    }
    return nearest;
  }

  // Devuelve un vector de repulsión alejándose de las bengalas si está a menos de 12 studs.
  repulsionFromFlares(from: Vector3): Vector3 {
    let push = new Vector3(0, 0, 0);
    const now = os.clock();
    for (const [id, flare] of this.flares) {
      if (now >= flare.expiresAt) {
        this.flares.delete(id);
        continue;
      }
      const offset = from.sub(flare.position);
      const flatOffset = new Vector3(offset.X, 0, offset.Z);
      const distance = flatOffset.Magnitude;
      if (distance < flare.radius) {
        const factor = 1 - distance / flare.radius;
        const dir = distance > 0.1 ? flatOffset.Unit : new Vector3(1, 0, 0);
        push = push.add(dir.mul(factor));
      }
    }
    return push.Magnitude > 0.05 ? push.Unit : new Vector3(0, 0, 0);
  }

  // --- Cepos ---

  placeTrap(id: string, player: Player, position: Vector3, model?: Model): ArmedTrap {
    const trap: ArmedTrap = {
      id,
      owner: player,
      position,
      model,
      placedAt: os.clock(),
    };
    this.traps.set(id, trap);
    return trap;
  }

  removeTrap(id: string) {
    const trap = this.traps.get(id);
    if (trap) {
      trap.model?.Destroy();
      this.traps.delete(id);
    }
  }

  activeTraps(): ArmedTrap[] {
    const result: ArmedTrap[] = [];
    for (const [, trap] of this.traps) {
      result.push(trap);
    }
    return result;
  }

  activeTrapsFor(player: Player): ArmedTrap[] {
    const result: ArmedTrap[] = [];
    for (const [, trap] of this.traps) {
      if (trap.owner === player) {
        result.push(trap);
      }
    }
    return result;
  }

  nearestArmedTrap(from: Vector3): ArmedTrap | undefined {
    let nearest: ArmedTrap | undefined;
    let minDistance = math.huge;
    for (const trap of this.activeTraps()) {
      const distance = from.sub(trap.position).Magnitude;
      if (distance < minDistance) {
        minDistance = distance;
        nearest = trap;
      }
    }
    return nearest;
  }

  // --- Cepos evitados por el cazador ---

  avoidTrap(position: Vector3) {
    this.avoidedTraps.push(position);
  }

  avoidedTrapPositions(): Vector3[] {
    return [...this.avoidedTraps];
  }

  isNearAvoidedTrap(position: Vector3, distance = 4): boolean {
    for (const avoided of this.avoidedTraps) {
      if (position.sub(avoided).Magnitude <= distance) {
        return true;
      }
    }
    return false;
  }

  // --- Aturdimiento ---

  stunAt(pos?: Vector3, radius?: number, duration: number = Config.HardMode.TRAP_STUN) {
    this.stunned.fire(duration, pos, radius);
  }

  // --- Limpieza ---

  reset() {
    this.flares.clear();
    for (const [, trap] of this.traps) {
      trap.model?.Destroy();
    }
    this.traps.clear();
    this.avoidedTraps = [];
  }
}

export const Hazards = new HazardSystem();
