// Cerebro de hábitos del hijo en el modo difícil (docs/modo-dificil.md, secciones 4, 8 y 14).
// Evalúa en vivo y al amanecer cuándo el hijo aprende un hábito a partir del mapa de calor.
// Emite avisos al aprender, arma los aprendizajes en búsqueda y los caduca si no se refuerzan.
import { Players, RunService } from '@rbxts/services';
import { DayNight } from 'game/server/cycle/DayNight';
import { Nights } from 'game/server/cycle/Nights';
import { PlayerData } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { LEARN_TEXTS, type LearnId } from 'game/shared/story/hard/LearnTexts';
import { Hideouts } from '../shelter/Hideouts';
import { HeatMap } from './HeatMap';

const H = Config.HardMode;
const DIG_SAME_ZONE = H.HEAT_CELL_SIZE * 2; // dos excavaciones a menos de esto son la misma zona

export interface Learned {
  id: LearnId;
  data?: unknown;
  sinceNight: number;
  lastReinforcedNight: number;
  reinforcements: number;
  armed: boolean;
}

class LearningSystem {
  private started = false;
  // Un aprendizaje por zona/escondite/señuelo: puede haber varios del mismo tipo.
  private learned: Learned[] = [];
  private readonly highUses = new Map<string, number>();
  private readonly decoyNightUses = new Map<string, number>();
  private readonly playerCampedNight = new Map<number, number>(); // userId -> night
  private frozenNight: number | undefined;

  private campSecondsProvider: (player: Player) => number = () => 0;

  start() {
    if (this.started) {
      return;
    }
    this.started = true;
    Nights.dawnSettled.connect(() => this.onDawnSettled());
    Run.restarted.connect(() => this.reset());
    Hideouts.used.connect((hideId, player) => this.noteHide(hideId, player));
    Hideouts.broken.connect((hideId) => this.forgetHide(hideId));
    DayNight.nightStarted.connect(() => this.decoyNightUses.clear());
    Hideouts.setIsLearnedHook((id) => this.isHideLearned(id));
    if (RunService.IsStudio()) {
      this.exposeStudioHelpers();
    }
  }

  isHideLearned(id: string): boolean {
    return this.find('hide', id) !== undefined;
  }

  setCampSecondsProvider(provider: (player: Player) => number) {
    this.campSecondsProvider = provider;
  }

  // --- Capacidad y umbrales ---

  maxActive(night: number): number {
    return math.min(H.HEAT_MAX_ACTIVE, H.HEAT_MAX_ACTIVE_BASE + math.floor(night / H.HEAT_MAX_ACTIVE_EVERY));
  }

  thresholdMult(night: number): number {
    return night >= H.HEAT_LATE_FROM ? H.HEAT_LATE_THRESHOLD_MULT : 1;
  }

  expireNights(night: number): number {
    return night >= H.HEAT_LATE_FROM ? H.HEAT_LATE_EXPIRE_NIGHTS : H.HEAT_EXPIRE_NIGHTS;
  }

  freezeNight(night: number) {
    this.frozenNight = night;
  }

  isFrozen(night: number = DayNight.getDay()): boolean {
    return this.frozenNight === night;
  }

  // ¿Puede nacer un aprendizaje nuevo esa noche? (reforzar uno existente no pasa por aquí)
  canLearn(night: number): boolean {
    if (!Run.isHard() || night < H.HEAT_MIN_NIGHT || this.isFrozen(night)) {
      return false;
    }
    return this.learned.size() < this.maxActive(night);
  }

  // Busca el aprendizaje que ya cubre esto: mismo escondite/lugar/señuelo, misma zona de
  // excavación, o el único de su tipo (ruta, encierro, regreso).
  private find(id: LearnId, data?: unknown): Learned | undefined {
    for (const item of this.learned) {
      if (item.id !== id) {
        continue;
      }
      if (typeIs(data, 'string') || typeIs(item.data, 'string')) {
        if (item.data === data) {
          return item;
        }
      } else if (id === 'dig' && typeIs(data, 'Vector3') && typeIs(item.data, 'Vector3')) {
        if (item.data.sub(data).Magnitude <= DIG_SAME_ZONE) {
          return item;
        }
      } else {
        return item;
      }
    }
    return undefined;
  }

  // --- Aprendizaje y refuerzo ---

  // `night` es la noche de la evidencia: en vivo es el día actual; al amanecer, la noche que acaba.
  learn(id: LearnId, data?: unknown, night: number = DayNight.getDay()) {
    const existing = this.find(id, data);
    if (existing) {
      this.reinforce(existing, data, night);
      return;
    }
    if (!this.canLearn(night)) {
      return;
    }
    this.learned.push({
      id,
      data,
      sinceNight: night,
      lastReinforcedNight: night,
      reinforcements: 0,
      armed: false,
    });
    Remotes.LearnNotice.fireAll(id, LEARN_TEXTS[id]);
  }

  private reinforce(item: Learned, data: unknown, night: number) {
    item.lastReinforcedNight = night;
    item.reinforcements += 1;
    if (data !== undefined) {
      item.data = data;
    }
  }

  // Lo llama HardSon en la fase de búsqueda para activar aprendizajes pendientes.
  armPending() {
    for (const item of this.learned) {
      item.armed = true;
    }
  }

  // --- Evaluaciones en vivo ---

  checkDigInVivo(pos: Vector3) {
    const [cx, cz] = HeatMap.cellOf(pos);
    const sum = HeatMap.zoneSum('digToday', cx, cz, 1); // golpes de hoy, no el buffer que decae
    const night = DayNight.getDay();
    const threshold = H.HEAT_DIG_HITS * this.thresholdMult(night);
    if (sum >= threshold) {
      this.learn('dig', pos);
    }
  }

  checkReturnInVivo(player: Player, clockHour: number) {
    const night = DayNight.getDay();
    const prevHour = HeatMap.getReturn(player.UserId, night - 1);
    if (prevHour !== undefined) {
      if (Config.clockGap(clockHour, prevHour) <= H.HEAT_RETURN_WINDOW_H) {
        this.learn('return', clockHour);
      }
    }
  }

  noteHide(hideId: string, player?: Player) {
    HeatMap.addHide(hideId, player);
    const uses = HeatMap.hideUses(hideId);
    // Reforzar uno ya aprendido siempre vale; solo uno nuevo pasa por la regla de justicia.
    if (uses >= H.HEAT_HIDE_REPEAT && (this.isHideLearned(hideId) || Hideouts.canLearn(hideId))) {
      this.learn('hide', hideId);
    }
    // «El tercer uso en una partida lo rompe»: se cuenta en el escondite, no en el mapa que decae.
    if ((Hideouts.get(hideId)?.uses ?? 0) >= H.HEAT_HIDE_BREAK) {
      Hideouts.breakHideout(hideId);
    }
  }

  // Un escondite roto deja de servir en la partida: el hijo ya no lo busca.
  private forgetHide(hideId: string) {
    this.learned = this.learned.filter((item) => !(item.id === 'hide' && item.data === hideId));
  }

  noteHighPlace(placeId: string) {
    const uses = (this.highUses.get(placeId) ?? 0) + 1;
    this.highUses.set(placeId, uses);
    if (uses >= H.HEAT_HIGH_REPEAT) {
      this.learn('high', placeId);
    }
  }

  noteDecoy(decoyKind: string) {
    if (DayNight.getPhase() !== 'Night') {
      return; // el conteo es «3 veces en una noche»
    }
    const uses = (this.decoyNightUses.get(decoyKind) ?? 0) + 1;
    this.decoyNightUses.set(decoyKind, uses);
    if (uses >= H.HEAT_DECOY_REPEAT) {
      this.learn('decoy', decoyKind);
    }
  }

  // --- Amanecer ---

  private onDawnSettled() {
    if (!Run.isHard()) {
      return;
    }
    const currentDay = DayNight.getDay();
    for (const player of Players.GetPlayers()) {
      const profile = PlayerData.get(player);
      if (profile && profile.spiralDay === currentDay) {
        this.freezeNight(currentDay);
        break;
      }
    }
    const night = currentDay - 1;
    if (night < 1) {
      return;
    }

    // 1. Caducidad de hábitos no reforzados (primero: libera hueco para los nuevos).
    // El señuelo aprendido dura solo hasta el amanecer.
    const maxAge = this.expireNights(night);
    this.learned = this.learned.filter(
      (item) => item.id !== 'decoy' && night - item.lastReinforcedNight < maxAge,
    );

    // 2. Ruta: mejor ventana 3x3 de las últimas 2 noches
    const bestRoute = HeatMap.bestRouteWindow();
    const routeThreshold = H.HEAT_ROUTE_SECONDS * this.thresholdMult(night);
    if (bestRoute.sum >= routeThreshold) {
      this.learn('route', HeatMap.cellToWorld(bestRoute.cx, bestRoute.cz), night);
    }

    // 3. Encierro: más del 70 % de la noche dentro del refugio 2 noches seguidas
    const nightLen = Run.rules().nightLength(night);
    const campThreshold = nightLen * H.HEAT_CAMP_SHARE;
    let someoneCamped = false;
    for (const player of Players.GetPlayers()) {
      const campSecs = this.campSecondsProvider(player);
      if (campSecs >= campThreshold) {
        if (this.playerCampedNight.get(player.UserId) === night - 1) {
          someoneCamped = true;
        }
        this.playerCampedNight.set(player.UserId, night);
      } else {
        this.playerCampedNight.delete(player.UserId);
      }
    }
    if (someoneCamped) {
      this.learn('camp', undefined, night);
    }

    // 4. Decaimiento y rotación del mapa de calor
    HeatMap.decay();
  }

  // --- Consultas públicas ---

  active(): Learned[] {
    return this.learned.filter((item) => item.armed);
  }

  all(): Learned[] {
    return [...this.learned];
  }

  has(id: LearnId): boolean {
    return this.get(id) !== undefined;
  }

  // El primero de ese tipo (para los hábitos que solo admiten uno: ruta, encierro, regreso).
  get(id: LearnId): Learned | undefined {
    return this.learned.find((item) => item.id === id);
  }

  // Todos los armados de ese tipo (escondites, excavaciones, lugares altos y señuelos son varios).
  armedOf(id: LearnId): Learned[] {
    return this.learned.filter((item) => item.id === id && item.armed);
  }

  // El más fuerte es el más reforzado; a igualdad, el más antiguo.
  forgetStrongest(): Learned | undefined {
    let strongest: Learned | undefined;
    for (const item of this.learned) {
      if (
        !strongest ||
        item.reinforcements > strongest.reinforcements ||
        (item.reinforcements === strongest.reinforcements && item.sinceNight < strongest.sinceNight)
      ) {
        strongest = item;
      }
    }
    if (strongest) {
      this.learned = this.learned.filter((item) => item !== strongest);
    }
    return strongest;
  }

  private reset() {
    this.learned = [];
    this.highUses.clear();
    this.decoyNightUses.clear();
    this.playerCampedNight.clear();
    this.frozenNight = undefined;
  }

  // Solo para probar en Studio en la consola del servidor.
  private exposeStudioHelpers() {
    const globals = _G as unknown as {
      hardHeat?: () => void;
      hardLearn?: (id: LearnId) => void;
      hardLearned?: () => void;
    };
    globals.hardHeat = () => {
      print('=== [HeatMap Top 5] ===');
      for (const layer of ['dig', 'route'] as const) {
        const top = HeatMap.top5(layer);
        print(`Capa ${layer}:`);
        for (const cell of top) {
          const w = HeatMap.cellToWorld(cell.cx, cell.cz);
          print(
            `  (${cell.cx}, ${cell.cz}) -> mundo (${math.floor(w.X)}, ${math.floor(w.Z)}): ${cell.value}`,
          );
        }
      }
    };
    globals.hardLearn = (id: LearnId) => {
      this.learn(id);
    };
    globals.hardLearned = () => {
      print(`=== [Learning (${this.learned.size()})] ===`);
      for (const item of this.learned) {
        print(
          `  ${item.id}: aprendió N${item.sinceNight}, reforzado N${item.lastReinforcedNight} (${item.reinforcements}), armado: ${item.armed}`,
        );
      }
    };
  }
}

export const Learning = new LearningSystem();
