// El cazador del modo difícil (docs/modo-dificil.md, sección 3): cuántos hijos salen cada noche,
// cuándo y dónde aparecen, y la regla de que un golpe nunca se encadena con otro. Cómo se mueve y
// piensa cada uno está en ./HardSon. Reemplaza a creatures/Creature (que en duro no arranca).
// Apariciones: en la Noche 1 a los HUNT_FIRST_SPAWN s (en las demás, al empezar), siempre lejos (SpawnRules). Cuántos:
// la misma regla del modo normal (Creature.count). La irrupción al refugio la sigue marcando
// Creature.breach (la rebanada shelter-phase2 la rehace).
import { Players, RunService } from '@rbxts/services';
import { Creature } from 'game/server/creatures/Creature';
import { aliveBody, flat, type Prey } from 'game/server/creatures/PreyKit';
import { DayNight } from 'game/server/cycle/DayNight';
import { Nights } from 'game/server/cycle/Nights';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { writeCharacter } from 'game/shared/WorldState';
import { Bosses, type BossId } from '../escalation/Bosses';
import { Pack } from '../escalation/Pack';
import { Variants, type VariantId } from '../escalation/Variants';
import { DEFAULT_VARIANT, HardSon, type HuntVariant } from './HardSon';
import { Intel } from './Intel';
import * as SpawnRules from './SpawnRules';

const H = Config.HardMode;

class HardHuntSystem {
  private started = false;
  private sons: HardSon[] = [];
  // Sube en cada amanecer y anochecer: lo programado para una noche que ya pasó se cancela.
  private phaseId = 0;
  // Compartido por todos los hijos: un jugador golpeado no recibe otro golpe de nadie en HUNT_HIT_RETREAT s.
  private readonly lastStrikeAt = new Map<Player, number>();
  private trail: Vector3[] = []; // por dónde anduvo esta noche (un punto cada TRAIL_INTERVAL s)
  private previousTrail: Vector3[] = [];
  private breachUntil = 0; // hasta cuándo dura la irrupción al refugio de Fase 2 (shelter-phase2)

  start() {
    if (this.started) {
      return;
    }
    this.started = true;
    DayNight.nightStarted.connect(() => this.onNight());
    DayNight.dayStarted.connect(() => this.onDay());
    Run.restarted.connect(() => this.reset());
    Players.PlayerRemoving.Connect((player) => this.lastStrikeAt.delete(player));
    if (DayNight.getPhase() === 'Night') {
      task.defer(() => this.onNight());
    }
    task.spawn(() => this.recordTrail());
    if (RunService.IsStudio()) {
      this.exposeStudioHelpers();
    }
  }

  // El rastro de la última noche que terminó (para la carta «Rastro» del mazo y las notas de Sol):
  // de día es el que acaba de grabarse; de noche, el de la noche anterior.
  lastNightTrail(): Vector3[] {
    return DayNight.getPhase() === 'Day' ? this.trail : this.previousTrail;
  }

  // Cacería al mediodía (carta del mazo): un hijo sale durante el día por `seconds` segundos.
  daytimeHunt(seconds: number) {
    task.spawn(() => {
      let spot: Vector3 | undefined;
      const startWait = os.clock();
      while (!spot && os.clock() - startWait < 5) {
        spot = SpawnRules.pick();
        if (!spot) {
          task.wait(H.SPAWN_RETRY);
        }
      }
      if (!spot) {
        return;
      }
      const son = new HardSon(spot, false, this, DEFAULT_VARIANT);
      this.sons.push(son);

      task.delay(seconds, () => {
        const idx = this.sons.indexOf(son);
        if (idx !== -1) {
          this.sons.remove(idx);
          son.destroy();
        }
      });
    });
  }

  // Para HardSon ------------------------------------------------------------------------------

  // Durante una irrupción puede entrar al refugio (Creature.breach o HardHunt.breach en Fase 2).
  isBreaching(): boolean {
    if (Run.nightFlags.noEntry) {
      return false;
    }
    return Creature.isBreaching() || os.clock() < this.breachUntil;
  }

  // Activa la irrupción al refugio durante `duration` segundos (Fase 2 de HardShelter).
  breach(duration: number): void {
    if (Run.nightFlags.noEntry) {
      return;
    }
    this.breachUntil = os.clock() + duration;
  }

  sonModels(): Model[] {
    return this.sons.map((son) => son.model);
  }

  // Cada tick de cada hijo: lo oyen las velas de la Vigilia (apaga las que tiene cerca).
  noteMoved(position: Vector3) {
    Creature.moved.fire(position);
  }

  // Lo llama Capture al arrancar: anota por qué fue el golpe, antes de que el daño borre el estado.
  captureHook?: (player: Player) => void;

  // Golpea a la presa, salvo que ya la hayan golpeado hace menos de HUNT_HIT_RETREAT s (cualquier hijo).
  strike(prey: Prey, now: number, damage: number): boolean {
    const last = this.lastStrikeAt.get(prey.player);
    if (last !== undefined && now - last < H.HUNT_HIT_RETREAT) {
      return false;
    }
    this.lastStrikeAt.set(prey.player, now);
    writeCharacter(prey.character, 'LastHit', 'Criatura');
    this.captureHook?.(prey.player);
    prey.humanoid.TakeDamage(damage);
    return true;
  }

  anyWaitingAtDoor(): boolean {
    return this.sons.some((son) => son.isWaitingAtDoor());
  }

  // Los últimos ~20 s de rastro (un punto cada TRAIL_INTERVAL, de cada hijo).
  recentTrail(): Vector3[] {
    const perSon = math.max(1, math.ceil(H.HEAT_POSITION_HISTORY / H.TRAIL_INTERVAL));
    const keep = perSon * math.max(1, this.sons.size());
    const start = math.max(0, this.trail.size() - keep);
    const out: Vector3[] = [];
    for (let index = start; index < this.trail.size(); index++) {
      out.push(this.trail[index]);
    }
    return out;
  }

  // ¿Hay algún hijo a distancia de oír su respiración de este punto? (el escondite lo usa)
  hunterNear(position: Vector3): boolean {
    return this.sons.some((son) => flat(son.position()).sub(flat(position)).Magnitude <= H.BREATH_HEAR_DIST);
  }

  // Golpe al jugador que campea en un escondite; con el mismo tope de un golpe cada HUNT_HIT_RETREAT s.
  strikeHidden(player: Player): boolean {
    const body = aliveBody(player);
    if (!body) {
      return false;
    }
    const prey: Prey = { player, ...body, distance: 0, seenAt: body.root.Position };
    return this.strike(prey, os.clock(), H.HARD_SON_DAMAGE);
  }

  // Emboscada directa al abrir una puerta falsa (FakeDoor).
  ambush(player: Player, doorCFrame: CFrame): boolean {
    const body = aliveBody(player);
    if (!body) {
      return false;
    }
    const prey: Prey = { player, ...body, distance: 0, seenAt: body.root.Position };
    let targetSon = this.sons[0];
    if (!targetSon) {
      const spot = doorCFrame.Position.add(doorCFrame.LookVector.mul(-4));
      targetSon = new HardSon(spot, Nights.has('Silenciosa'), this);
      this.sons.push(targetSon);
    } else {
      const behindDoor = doorCFrame.Position.add(doorCFrame.LookVector.mul(-3));
      targetSon.teleportTo(behindDoor, body.root.Position);
    }
    targetSon.ambush(prey);
    return true;
  }

  // Coloca o dirige a los hijos activos a vigilar la entrada exterior del refugio (Falso amanecer).
  stationAtRefugeDoor() {
    for (const son of this.sons) {
      son.stationAtDoor();
    }
  }

  // Noches y días ------------------------------------------------------------------------------

  private isNight(phaseId: number): boolean {
    return this.phaseId === phaseId && DayNight.getPhase() === 'Night';
  }

  private onNight() {
    this.phaseId += 1;
    const phaseId = this.phaseId;
    this.breachUntil = 0;
    this.despawn();
    Intel.forget();
    this.previousTrail = this.trail;
    this.trail = [];
    task.spawn(() => {
      const night = DayNight.getDay();
      if (night <= 1) {
        task.wait(H.HUNT_FIRST_SPAWN); // en las demás noches aparece en cuanto empieza
      }
      if (!this.isNight(phaseId)) {
        return;
      }

      const bossVar = Bosses.bossVariant();
      const rotVar = Variants.huntVariant();
      const mainVariant: HuntVariant = { ...DEFAULT_VARIANT, ...(bossVar ?? rotVar ?? {}) };

      const mainCount = Creature.count();
      const packCount = Pack.count(night);
      const maxCreatures = 6;
      const actualMain = math.min(mainCount, maxCreatures);
      const actualPack = math.min(packCount, math.max(0, maxCreatures - actualMain));

      for (let i = 0; i < actualMain; i++) {
        task.spawn(() => this.spawnWhenPossible(phaseId, mainVariant));
      }
      for (let i = 0; i < actualPack; i++) {
        task.spawn(() => this.spawnWhenPossible(phaseId, Pack.variant()));
      }
    });
  }

  private onDay() {
    this.phaseId += 1;
    this.breachUntil = 0;
    this.despawn();
  }

  // Sin punto válido (nadie a menos de SPAWN_MIN_PLAYER_DIST ni a su espalda) reintenta cada segundo.
  private spawnWhenPossible(phaseId: number, variant: HuntVariant = DEFAULT_VARIANT) {
    while (this.isNight(phaseId)) {
      const spot = SpawnRules.pick();
      if (spot) {
        this.sons.push(new HardSon(spot, Nights.has('Silenciosa'), this, variant));
        return;
      }
      task.wait(H.SPAWN_RETRY);
    }
  }

  private despawn() {
    for (const son of this.sons) {
      son.destroy();
    }
    this.sons = [];
  }

  // «Otra vez»: sin hijos, sin rastro y sin golpes anotados.
  private reset() {
    this.phaseId += 1;
    this.breachUntil = 0;
    this.despawn();
    Intel.forget();
    this.trail = [];
    this.previousTrail = [];
    this.lastStrikeAt.clear();
  }

  private recordTrail() {
    while (true) {
      task.wait(H.TRAIL_INTERVAL);
      for (const son of this.sons) {
        this.trail.push(son.position()); // los hijos solo existen de noche: no hace falta tope
      }
    }
  }

  // Solo para probar en Studio, en la consola del servidor: _G.hardPhase() imprime la fase de cada hijo
  // y cuánto le falta para poder embestir.
  private exposeStudioHelpers() {
    const globals = _G as unknown as {
      hardPhase?: () => void;
      hardBoss?: (boss?: BossId) => void;
      hardVariant?: (variant?: VariantId) => void;
      hardPack?: (count?: number) => void;
    };
    globals.hardPhase = () => {
      print(`[HardHunt] ${this.sons.size()} hijo(s), noche ${DayNight.getDay()}`);
      for (const son of this.sons) {
        print(
          `[HardHunt] ${son.currentPhase()} en ${son.position()}, embestida lista en ${string.format('%.1f', son.chargeCooldownLeft())} s`,
        );
      }
    };
    globals.hardBoss = (boss) => Bosses.setForced(boss);
    globals.hardVariant = (variant) => Variants.setForced(variant);
    globals.hardPack = (count) => Pack.setForced(count);
  }
}

export const HardHunt = new HardHuntSystem();
