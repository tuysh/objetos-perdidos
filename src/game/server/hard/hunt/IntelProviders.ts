// Proveedor de inteligencia del hijo que traduce los hábitos aprendidos de Learning y el mapa
// de calor a comportamientos concretos de caza (docs/modo-dificil.md, sección 4).
// Conecta los 7 aprendizajes:
//   route  -> patrulla la franja aprendida en acecho sin presa (y al final de la cola de búsqueda, ver HardSon)
//   hide   -> el escondite aprendido va primero en búsqueda (coop: prioriza mayor ruido)
//   return -> espera en la puerta a la hora que sueles volver (hasta 30 s)
//   dig    -> al empezar la noche pasa por la celda donde cavas
//   high   -> sabe si aprendió a esperar abajo (la espera la hace HardSon cuando existan los lugares altos)
//   decoy  -> 50 % de probabilidad de ignorar el señuelo aprendido
//   camp   -> en Fase 1 intenta romper el refugio; en Fase 2 suma bono de irrupción
import { DayNight } from 'game/server/cycle/DayNight';
import { HeatMap } from 'game/server/hard/heat/HeatMap';
import { Learning } from 'game/server/hard/heat/Learning';
import { Noise } from 'game/server/hard/Noise';
import { Hideouts } from 'game/server/hard/shelter/Hideouts';
import { Run } from 'game/server/run/Run';
import { World } from 'game/server/world/World';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { SystemLines } from 'game/shared/story/SystemLines';
import { Intel, type IntelProvider } from './Intel';

const H = Config.HardMode;

export class IntelProvidersSystem implements IntelProvider {
  private started = false;

  start() {
    if (this.started) {
      return;
    }
    this.started = true;
    Intel.register(this);
    DayNight.nightStarted.connect(() => this.onNight());
  }

  // --- 1. Escondites (hide) y Coop ---
  // En búsqueda, revisa primero a los jugadores escondidos (el más ruidoso primero) y luego el escondite aprendido.
  searchTargets(_night: number): Vector3[] {
    const targets: Vector3[] = [];

    // Coop: ordenar a los jugadores escondidos por ruido en los últimos 30 s
    const occupied = Hideouts.occupied();
    if (occupied.size() > 0) {
      occupied.sort((a, b) => {
        const loudA = Noise.loudnessLast30s(a.player);
        const loudB = Noise.loudnessLast30s(b.player);
        return loudA > loudB;
      });
      for (const item of occupied) {
        targets.push(item.hideout.position);
      }
    }

    // Escondite aprendido
    for (const hideItem of Learning.armedOf('hide')) {
      if (typeIs(hideItem.data, 'string')) {
        const pos = Hideouts.position(hideItem.data);
        if (pos) {
          targets.push(pos);
        }
      }
    }

    return targets;
  }

  // --- 2. Excavación aprendida (dig) ---
  // Al arrancar la noche devuelve la celda de excavación aprendida.
  initialGoal(_night: number): Vector3 | undefined {
    const digItems = Learning.armedOf('dig');
    const latest = digItems[digItems.size() - 1]; // la zona aprendida más reciente
    if (latest !== undefined && typeIs(latest.data, 'Vector3')) {
      return latest.data;
    }
    return undefined;
  }

  // --- 3. Hora de regreso aprendida (return) ---
  // Si la hora del reloj coincide (±1 h), espera en la puerta hasta 30 s.
  doorWait(clockHour: number, night: number): number {
    const returnItem = Learning.get('return');
    if (!returnItem?.armed || !typeIs(returnItem.data, 'number')) {
      return 0;
    }
    if (night <= returnItem.sinceNight) {
      return 0; // se aprendió esta misma noche: espera desde la siguiente
    }
    const learnedHour = returnItem.data;
    if (Config.clockGap(clockHour, learnedHour) <= H.HEAT_RETURN_WINDOW_H) {
      return H.DOOR_WAIT_MAX;
    }
    return 0;
  }

  // --- 4. Señuelos (decoy) ---
  // 50 % de probabilidad de ignorar el señuelo aprendido.
  ignoresDecoy(kind: string): boolean {
    for (const decoyItem of Learning.armedOf('decoy')) {
      if (decoyItem.data === undefined || decoyItem.data === kind) {
        return math.random() < H.DECOY_FATIGUE_CHANCE;
      }
    }
    return false;
  }

  // --- 5. Encierro (camp) ---
  // En Fase 2 suma bono de irrupción a la probabilidad base del refugio.
  campBonus(): number {
    if (Run.isSurvival() && Learning.has('camp')) {
      return H.CAMP_BREACH_BONUS;
    }
    return 0;
  }

  // --- 6. Ruta (route) ---
  // Puntos de patrulla a lo largo de la franja aprendida.
  patrolRoute(): Vector3[] {
    const routeItem = Learning.get('route');
    if (!routeItem?.armed) {
      return [];
    }
    const points: Vector3[] = [];
    if (routeItem.data !== undefined) {
      points.push(routeItem.data as Vector3);
    }
    for (const cell of HeatMap.top5('route')) {
      points.push(HeatMap.cellToWorld(cell.cx, cell.cz));
    }
    return points;
  }

  // --- 7. Lugar alto (high) ---
  // Sabe si aprendió a esperar debajo cuando la presa está en un lugar alto.
  waitsUnderHigh(): boolean {
    return Learning.armedOf('high').size() > 0;
  }

  // En Fase 1: si aprendió 'camp', intenta romper una parte del refugio durante la noche.
  private onNight() {
    if (!Run.isHard() || Run.isSurvival() || !Learning.has('camp')) {
      return;
    }
    // Se aprende al amanecer y solo rompe la primera noche tras aprenderlo (el arme llega después,
    // en la búsqueda, así que aquí no se mira `armed`).
    const campItem = Learning.get('camp');
    if (!campItem || campItem.sinceNight < DayNight.getDay() - 1) {
      return;
    }
    // Espera un momento prudente de la noche para intentar la rotura
    task.delay(math.random(H.CAMP_BREAK_DELAY_MIN, H.CAMP_BREAK_DELAY_MAX), () => {
      this.tryBreakPart();
    });
  }

  private tryBreakPart() {
    if (Run.isSurvival() || DayNight.getPhase() !== 'Night') {
      return;
    }
    const breakable = World.breakable();
    if (breakable.size() === 0) {
      return;
    }
    World.alarm(SystemLines.creatureBreaking);
    task.delay(Config.ALARM_WARNING, () => {
      if (Run.isSurvival() || DayNight.getPhase() !== 'Night') {
        return;
      }
      const options = World.breakable();
      if (options.size() === 0) {
        return;
      }
      const pick = options[math.random(0, options.size() - 1)];
      World.breakPart(pick);
      const partName = Config.REFUGE_PARTS[pick as Config.RefugePartId]?.name ?? pick;
      Remotes.Notify.fireAll(SystemLines.creatureBroke(partName));
    });
  }
}

export const IntelProviders = new IntelProvidersSystem();
