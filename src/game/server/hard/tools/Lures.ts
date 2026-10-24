// Registro hoja de señuelos activos (tools/):
// ladrido de Eco, radio, lanzables (lata/piedra) y bengala.
// Regla del §13: máximo 1 señuelo activo por jugador (owner); si ya tenía uno activo, se reemplaza.
// HardSon y Noise consultan aquí; Lures nunca importa cazadores.
import { Run } from 'game/server/run/Run';

export type LureKind = 'bark' | 'radio' | 'throw' | 'flare';

export interface Lure {
  id: string;
  position: Vector3;
  kind: LureKind;
  until: number;
  radius: number;
  owner?: Player;
}

class LureSystem {
  private lures = new Map<string, Lure>();
  private nextId = 1;

  constructor() {
    Run.restarted.connect(() => this.reset());
  }

  // Agrega un señuelo. Si el jugador ya tenía un señuelo activo, lo reemplaza (§13).
  add(data: Omit<Lure, 'id'> & { id?: string }): Lure {
    if (data.owner) {
      for (const [id, existing] of this.lures) {
        if (existing.owner === data.owner) {
          this.lures.delete(id);
        }
      }
    }

    const id = data.id ?? `lure_${this.nextId++}`;
    const lure: Lure = {
      id,
      position: data.position,
      kind: data.kind,
      until: data.until,
      radius: data.radius,
      owner: data.owner,
    };
    this.lures.set(id, lure);
    return lure;
  }

  remove(id: string) {
    this.lures.delete(id);
  }

  nearest(from: Vector3): Lure | undefined {
    const now = os.clock();
    let best: Lure | undefined;
    let minDistance = math.huge;

    for (const [id, lure] of this.lures) {
      if (now >= lure.until) {
        this.lures.delete(id);
        continue;
      }
      const distance = from.sub(lure.position).Magnitude;
      if (distance <= lure.radius && distance < minDistance) {
        minDistance = distance;
        best = lure;
      }
    }

    return best;
  }

  all(): Lure[] {
    const now = os.clock();
    const result: Lure[] = [];
    for (const [id, lure] of this.lures) {
      if (now < lure.until) {
        result.push(lure);
      } else {
        this.lures.delete(id);
      }
    }
    return result;
  }

  reset() {
    this.lures.clear();
  }
}

export const Lures = new LureSystem();
