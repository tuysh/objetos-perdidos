// El hijo de Sol y la Luna (docs/diseno-loop.md, sección 5): cuántos salen cada noche, cuándo y
// lo que hacen contra el refugio. Cómo se mueve cada uno está en ./Son; su silueta, en
// game/shared/appearances/Creature.
//   N1   aparece a los SON_NIGHT1_APPEAR s
//   N3+  a media noche puede ENTRAR al refugio: P = 0.25 × partes básicas que faltan (+0.05 por
//        jugador extra afuera). La Alarma avisa ALARM_WARNING s antes.
//   N10+ intenta romper una parte (el Refuerzo o la Vigilia lo evitan)
// La Noche Roja tiene un pico a las 3:17. La muerte se resuelve en run/Death.
// Lo usan: events/Vigilia (moved: apaga velas), events/Llamada (breach), npcs (buildModel).
import { Players } from '@rbxts/services';
import { Signal } from 'common/shared/Signal';
import { DayNight } from 'game/server/cycle/DayNight';
import { Nights } from 'game/server/cycle/Nights';
import { Run } from 'game/server/run/Run';
import { TerrainGen } from 'game/server/world/TerrainGen';
import { World } from 'game/server/world/World';
import * as CreatureLook from 'game/shared/appearances/Creature';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { SystemLines } from 'game/shared/story/SystemLines';
import { writeCharacter } from 'game/shared/WorldState';
import { type Prey, Son } from './Son';

const MAX_SONS = 6;
const EXTRA_SON_FROM_NIGHT = 6;
const RED_PEAK_SECONDS = 30;

// Un punto al azar en el borde del mapa (Y = 0).
function edgePosition(): Vector3 {
  const half = Config.MAP_SIZE / 2 - 5;
  const along = math.random(-half, half);
  const side = math.random(1, 4);
  if (side === 1) {
    return new Vector3(half, 0, along);
  }
  if (side === 2) {
    return new Vector3(-half, 0, along);
  }
  if (side === 3) {
    return new Vector3(along, 0, half);
  }
  return new Vector3(along, 0, -half);
}

class CreatureSystem {
  // El hijo pasó por `position` (cada tick de cada hijo).
  readonly moved = new Signal<
    [
      position: Vector3,
    ]
  >();
  private sons: Son[] = [];
  private readonly lastHitAt = new Map<Player, number>(); // compartido: dos hijos no pegan el doble
  private breaching = false; // durante una irrupción el hijo puede entrar al refugio
  // Sube en cada amanecer y anochecer: lo programado para una noche que ya pasó se cancela.
  private phaseId = 0;

  // El hijo con su aspecto, anclado y sin IA ni padre (para las escenas de los NPC).
  buildModel(position: Vector3): Model {
    return CreatureLook.forCutscene(position);
  }

  // Cuántos hijos esta noche: +1 cada 3 jugadores, +1 desde la Noche 6 y +1 con De Muchos.
  count(): number {
    let count =
      1 +
      math.floor(Players.GetPlayers().size() / Config.SON_EXTRA_PER_PLAYERS);
    if (DayNight.getDay() >= EXTRA_SON_FROM_NIGHT) {
      count += 1;
    }
    if (Nights.has('Muchos')) {
      count += 1;
    }
    return math.min(count, MAX_SONS);
  }

  positions(): Vector3[] {
    return this.sons.map((son) => {
      return son.position();
    });
  }

  // Irrupción: el hijo puede entrar al refugio `duration` s. Avisa la Alarma (si la tienen).
  breach(duration: number, phaseId = this.phaseId) {
    task.spawn(() => {
      if (!World.alarm(SystemLines.creatureAlarm)) {
        Remotes.Notify.fireAll(SystemLines.creatureBreach);
      }
      task.wait(Config.ALARM_WARNING);
      if (!this.isNight(phaseId)) {
        return;
      }
      this.breaching = true;
      task.wait(duration);
      if (this.phaseId === phaseId && this.breaching) {
        this.breaching = false;
        Remotes.Notify.fireAll(SystemLines.creatureLeft);
      }
    });
  }

  // Para Son ---------------------------------------------------------------------------------

  isBreaching(): boolean {
    return this.breaching;
  }

  sonModels(): Model[] {
    return this.sons.map((son) => {
      return son.model;
    });
  }

  hit(prey: Prey, now: number) {
    const last = this.lastHitAt.get(prey.player);
    if (last !== undefined && now - last < Config.SON_HIT_COOLDOWN) {
      return;
    }
    this.lastHitAt.set(prey.player, now);
    writeCharacter(prey.character, 'LastHit', 'Criatura');
    prey.humanoid.TakeDamage(Config.SON_DAMAGE);
  }

  start() {
    // Las 3:17 de una Noche Roja: RED_PEAK_SECONDS en que el hijo corre más
    DayNight.callTime.connect(() => {
      if (!Nights.has('Roja')) {
        return;
      }
      Run.nightFlags.redPeak = os.clock() + RED_PEAK_SECONDS;
      Remotes.Notify.fireAll(SystemLines.redPeak);
    });
    DayNight.nightStarted.connect(() => {
      return this.onNight();
    });
    DayNight.dayStarted.connect(() => {
      return this.onDay();
    });
    if (DayNight.getPhase() === 'Night') {
      task.defer(() => {
        return this.onNight();
      });
    }
    Players.PlayerRemoving.Connect((player) => {
      return this.lastHitAt.delete(player);
    });
  }

  private isNight(phaseId: number): boolean {
    return this.phaseId === phaseId && DayNight.getPhase() === 'Night';
  }

  private onNight() {
    this.phaseId += 1;
    const phaseId = this.phaseId;
    this.breaching = false;
    this.despawn();
    const night = DayNight.getDay();
    const nightLength = DayNight.timeLeft();
    task.spawn(() => {
      if (night <= 1) {
        task.wait(Config.SON_NIGHT1_APPEAR);
      }
      if (!this.isNight(phaseId)) {
        return;
      }
      const howMany = this.count();
      for (let i = 0; i < howMany; i++) {
        this.spawnOne();
      }
    });
    task.delay(nightLength * 0.4, () => {
      return this.tryBreak(phaseId);
    });
    task.delay(nightLength * 0.5, () => {
      return this.rollEntry(phaseId);
    });
  }

  private onDay() {
    this.phaseId += 1;
    this.breaching = false;
    this.despawn();
  }

  private spawnOne() {
    const edge = edgePosition();
    const ground = edge.add(
      new Vector3(0, TerrainGen.groundAt(edge.X, edge.Z), 0),
    );
    this.sons.push(new Son(ground, Nights.has('Silenciosa'), this));
  }

  private despawn() {
    for (const son of this.sons) {
      son.destroy();
    }
    this.sons = [];
  }

  // A media noche se tira una vez si el hijo entra (desde SON_ENTER_FROM_NIGHT).
  private rollEntry(phaseId: number) {
    if (
      !this.isNight(phaseId) ||
      DayNight.getDay() < Config.SON_ENTER_FROM_NIGHT
    ) {
      return;
    }
    const outside = Players.GetPlayers()
      .filter((player) => {
        const root = player.Character?.FindFirstChild('HumanoidRootPart');
        return (
          root?.IsA('BasePart') === true && !Config.isInRefuge(root.Position)
        );
      })
      .size();
    let chance =
      Config.SON_ENTER_PER_MISSING_PART * World.missingBasic() +
      Config.SON_ENTER_PER_EXTRA_OUTSIDE * math.max(0, outside - 1);
    if (World.isComplete()) {
      chance = 0; // con las 4 partes nunca entra (salvo que rompa una)
    }
    if (math.random() < chance) {
      this.breach(Config.BREACH_DURATION, phaseId);
    }
  }

  // Desde SON_BREAK_FROM_NIGHT intenta romper una parte. El Refuerzo (o la Vigilia completa) lo evita.
  private tryBreak(phaseId: number) {
    if (
      DayNight.getDay() < Config.SON_BREAK_FROM_NIGHT ||
      !this.isNight(phaseId)
    ) {
      return;
    }
    const options = World.breakable();
    if (options.size() === 0) {
      return;
    }
    if (World.has('Refuerzo') || Run.nightFlags.noBreak === true) {
      Remotes.Notify.fireAll(SystemLines.creatureBlocked);
      return;
    }
    World.alarm(SystemLines.creatureBreaking);
    task.wait(Config.ALARM_WARNING);
    if (!this.isNight(phaseId)) {
      return;
    }
    const pick = options[math.random(0, options.size() - 1)];
    World.breakPart(pick);
    Remotes.Notify.fireAll(
      SystemLines.creatureBroke(
        Config.REFUGE_PARTS[pick as Config.RefugePartId].name,
      ),
    );
  }
}

export const Creature = new CreatureSystem();
