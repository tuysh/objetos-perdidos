// Lo que el hijo del modo difícil sabe para buscar: dónde vio a alguien por última vez, qué ruido
// fue el más fuerte y lo que aprende de los hábitos del jugador (IntelProvider). HardSon pregunta
// aquí a dónde ir en la fase de búsqueda, acecho e inicio de noche; las rebanadas del mapa de
// calor y los escondites agregan sus datos registrando proveedores en `register`.
import { RunService } from '@rbxts/services';
import { Noise } from 'game/server/hard/Noise';
import * as Config from 'game/shared/Config';

const H = Config.HardMode;

export interface IntelProvider {
  searchTargets(night: number): Vector3[];
  initialGoal?(night: number): Vector3 | undefined;
  doorWait?(clockHour: number, night: number): number;
  ignoresDecoy?(kind: string): boolean;
  campBonus?(): number;
  patrolRoute?(): Vector3[];
  sniffTarget?(): Vector3 | undefined;
  waitsUnderHigh?(): boolean;
}

class IntelSystem {
  private readonly providers: IntelProvider[] = [];
  private lastSeen: Vector3 | undefined;
  private sniffPos: Vector3 | undefined;

  register(provider: IntelProvider) {
    this.providers.push(provider);
    if (RunService.IsStudio()) {
      this.exposeStudioHelpers();
    }
  }

  // Alguien vio a un jugador aquí (todos los hijos comparten la pista).
  noteSeen(position: Vector3) {
    this.lastSeen = position;
  }

  // Se activa al superar HIDE_MAX_TIME (45 s) en un escondite.
  sniffAt(pos: Vector3) {
    this.sniffPos = pos;
  }

  clearSniff() {
    this.sniffPos = undefined;
  }

  sniffTarget(): Vector3 | undefined {
    if (this.sniffPos) {
      return this.sniffPos;
    }
    for (const provider of this.providers) {
      const target = provider.sniffTarget?.();
      if (target) {
        return target;
      }
    }
    return undefined;
  }

  // Puntos a revisar al empezar una búsqueda, en orden de prioridad:
  // 1. Objetivo olfateado (anti-campeo)
  // 2. Objetivos de proveedores (escondites aprendidos, jugador con más ruido)
  // 3. El último punto visto
  // 4. El ruido más fuerte reciente
  searchTargets(night = 1): Vector3[] {
    const targets: Vector3[] = [];

    const sniff = this.sniffTarget();
    if (sniff) {
      targets.push(sniff);
    }

    for (const provider of this.providers) {
      for (const target of provider.searchTargets(night)) {
        targets.push(target);
      }
    }

    if (this.lastSeen) {
      targets.push(this.lastSeen);
    }

    const loudest = this.loudestRecentNoise();
    if (loudest) {
      targets.push(loudest);
    }

    return targets;
  }

  initialGoal(night = 1): Vector3 | undefined {
    for (const provider of this.providers) {
      const goal = provider.initialGoal?.(night);
      if (goal !== undefined) {
        return goal;
      }
    }
    return undefined;
  }

  doorWait(clockHour: number, night = 1): number {
    let maxWait = 0;
    for (const provider of this.providers) {
      const waitTime = provider.doorWait?.(clockHour, night) ?? 0;
      if (waitTime > maxWait) {
        maxWait = waitTime;
      }
    }
    return math.min(maxWait, H.DOOR_WAIT_MAX);
  }

  ignoresDecoy(kind: string): boolean {
    for (const provider of this.providers) {
      if (provider.ignoresDecoy?.(kind) === true) {
        return true;
      }
    }
    return false;
  }

  campBonus(): number {
    let total = 0;
    for (const provider of this.providers) {
      const bonus = provider.campBonus?.() ?? 0;
      if (bonus > total) {
        total = bonus;
      }
    }
    return total;
  }

  patrolRoute(): Vector3[] {
    const route: Vector3[] = [];
    for (const provider of this.providers) {
      const points = provider.patrolRoute?.() ?? [];
      for (const p of points) {
        route.push(p);
      }
    }
    return route;
  }

  waitsUnderHigh(): boolean {
    for (const provider of this.providers) {
      if (provider.waitsUnderHigh?.() === true) {
        return true;
      }
    }
    return false;
  }

  forget() {
    this.lastSeen = undefined;
    this.sniffPos = undefined;
  }

  private exposeStudioHelpers() {
    const globals = _G as unknown as { hardIntel?: () => void };
    globals.hardIntel = () => {
      print('=== [Hard Intel Targets] ===');
      const targets = this.searchTargets();
      for (let i = 0; i < targets.size(); i++) {
        const t = targets[i];
        print(`  Objetivo ${i}: (${math.floor(t.X)}, ${math.floor(t.Y)}, ${math.floor(t.Z)})`);
      }
    };
  }

  private loudestRecentNoise(): Vector3 | undefined {
    let best: Vector3 | undefined;
    let bestRadius = 0;
    for (const event of Noise.since(os.clock() - H.NOISE_MEMORY)) {
      if (event.radius > bestRadius) {
        bestRadius = event.radius;
        best = event.position;
      }
    }
    return best;
  }
}

export const Intel = new IntelSystem();
