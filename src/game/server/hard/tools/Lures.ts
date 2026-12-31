// Registro hoja de señuelos activos (tools/):
// ladrido de Eco, radio, lanzables (lata/piedra) y bengala.
// Regla del §13: máximo 1 señuelo activo por jugador (owner); si ya tenía uno activo, se reemplaza.
// HardSon y Noise consultan aquí; Lures nunca importa cazadores.

export type LureKind = 'bark' | 'radio' | 'throw' | 'flare';

export interface Lure {
  id: string;
  position: Vector3;
  kind: LureKind;
  until: number;
  radius: number;
  owner?: Player;
  dispose?: () => void;
}

class LureSystem {
  private lures = new Map<string, Lure>();
  private nextId = 1;

  removeOwner(player: Player) {
    for (const [id, lure] of this.lures) {
      if (lure.owner === player) this.remove(id);
    }
  }

  // Cada señuelo conserva la retirada de su efecto, aunque se reemplace o nadie lo consulte.
  add(data: Omit<Lure, 'id'> & { id?: string }): Lure {
    if (data.owner) this.removeOwner(data.owner);
    const id = data.id ?? `lure_${this.nextId++}`;
    this.remove(id);
    const lure = { ...data, id };
    this.lures.set(id, lure);
    task.delay(math.max(0, lure.until - os.clock()), () => {
      if (this.lures.get(id) === lure) this.remove(id);
    });
    return lure;
  }

  private remove(id: string) {
    const lure = this.lures.get(id);
    if (!lure) return;
    this.lures.delete(id);
    lure.dispose?.();
  }

  nearest(from: Vector3): Lure | undefined {
    const now = os.clock();
    let best: Lure | undefined;
    let minDistance = math.huge;

    for (const [id, lure] of this.lures) {
      if (now >= lure.until) {
        this.remove(id);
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
        this.remove(id);
      }
    }
    return result;
  }

  reset() {
    for (const [id] of this.lures) this.remove(id);
  }
}

export const Lures = new LureSystem();
