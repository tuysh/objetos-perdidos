// El bus de ruido del modo difícil (docs/modo-dificil.md, sección 5). Todo lo que hace ruido
// (cavar, comerciar, correr, una bengala…) lo anuncia aquí con una posición y un radio; el hijo
// revisa la cola 5 veces por segundo con `since(t)` y va hacia lo que cae dentro de su oído.
// Es una hoja pura: solo importa Config y Signal, así que cualquier sistema puede emitir sin ciclos.
import { Signal } from 'common/shared/Signal';
import * as Config from 'game/shared/Config';

export type NoiseKind =
  | 'dig'
  | 'trade'
  | 'flare'
  | 'run'
  | 'walk'
  | 'door'
  | 'crouch'
  | 'throw'
  | 'lure'
  | 'bark'
  | 'radio';

export interface NoiseEvent {
  position: Vector3;
  radius: number; // studs, ya con las escalas aplicadas
  kind: NoiseKind;
  source?: Player; // quién lo hizo (undefined = una herramienta o el mundo)
  at: number; // os.clock() del servidor
  decoyKey?: string; // señuelos: sirve para saber si el hijo ya cayó en este
}

const QUEUE_MAX = 64;

interface LoudRecord {
  at: number;
  radius: number;
}

class NoiseBus {
  // Cada ruido, para que lo escuchen los sistemas que no consultan la cola
  readonly fired = new Signal<[event: NoiseEvent]>();

  private queue: NoiseEvent[] = []; // los últimos QUEUE_MAX, del más viejo al más nuevo
  private readonly scales = new Map<string, number>(); // clave → multiplicador del radio
  private readonly kindScales = new Map<NoiseKind, number>(); // tipo de ruido → multiplicador
  private readonly loud = new Map<Player, LoudRecord[]>(); // lo que hizo cada jugador en los últimos 30 s

  // Anuncia un ruido. Con escalas en 0 (silencio total) no queda nada que anunciar.
  emit(position: Vector3, radius: number, kind: NoiseKind, source?: Player, decoyKey?: string) {
    const kindScale = this.kindScales.get(kind) ?? 1;
    const scaled = radius * this.scale() * kindScale;
    if (scaled <= 0) {
      return;
    }
    const now = os.clock();
    const event: NoiseEvent = { position, radius: scaled, kind, source, at: now, decoyKey };
    this.queue.push(event);
    if (this.queue.size() > QUEUE_MAX) {
      this.queue.remove(0);
    }
    if (source) {
      this.recordLoud(source, now, scaled);
    }
    this.fired.fire(event);
  }

  // Los ruidos posteriores a `t` (os.clock()), del más viejo al más nuevo. since(0) da todo lo que queda.
  since(t: number): NoiseEvent[] {
    return this.queue.filter((event) => event.at > t);
  }

  // Cuándo fue el último ruido de este jugador (0 si no ha hecho ninguno en 30 s).
  lastLoudAt(player: Player): number {
    const records = this.recent(player);
    return records.size() > 0 ? records[records.size() - 1].at : 0;
  }

  // Suma de los radios que hizo en los últimos 30 s: el hijo va primero por el que más suena.
  loudnessLast30s(player: Player): number {
    let total = 0;
    for (const record of this.recent(player)) {
      total += record.radius;
    }
    return total;
  }

  // Multiplica todos los radios mientras exista la clave (Noche 1: 0.5, Lluvia ruidosa: 0.5,
  // Silencio total: 0…). Varias claves se multiplican entre sí.
  setScale(key: string, multiplier: number) {
    this.scales.set(key, multiplier);
  }

  clearScale(key: string) {
    this.scales.delete(key);
  }

  setKindScale(kind: NoiseKind, mult: number) {
    this.kindScales.set(kind, mult);
  }

  clearKindScale(kind: NoiseKind) {
    this.kindScales.delete(kind);
  }

  forget(player: Player) {
    this.loud.delete(player);
  }

  // Partida nueva: sin cola, sin historial y sin escalas.
  clear() {
    this.queue = [];
    this.scales.clear();
    this.kindScales.clear();
    this.loud.clear();
  }

  private scale(): number {
    let product = 1;
    for (const [, multiplier] of this.scales) {
      product *= multiplier;
    }
    return product;
  }

  private recordLoud(player: Player, now: number, radius: number) {
    const records = this.recent(player);
    records.push({ at: now, radius });
    this.loud.set(player, records);
  }

  // Los registros del jugador sin los de hace más de 30 s.
  private recent(player: Player): LoudRecord[] {
    const cutoff = os.clock() - Config.HardMode.NOISE_LOUD_WINDOW;
    const kept = (this.loud.get(player) ?? []).filter((record) => record.at >= cutoff);
    this.loud.set(player, kept);
    return kept;
  }
}

export const Noise = new NoiseBus();
