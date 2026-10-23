// La partida: una sola por servidor y compartida por todos (docs/diseno-loop.md, sección 12).
// Aquí vive lo que no es de un jugador: objetos entregados a Sol, piedad, medidor Verdad/Víctima,
// modificadores, semilla del día, el bote del refugio, dónde está cada objeto perdido y las
// banderas que dejan los eventos del mazo. Lo de cada jugador está en PlayerData.
//
// Publica en workspace (para el cliente): Delivered · DeliveredIds (JSON) · Pot · DayEvent.
// El medidor y la piedad NO se publican: el jugador nunca debe verlos.
import { HttpService, Players } from '@rbxts/services';
import { Collection } from 'common/server/Collection';
import { modifierById, recordMultiplierOf } from 'common/shared/Catalog';
import { daySeed } from 'common/shared/Daily';
import { Signal } from 'common/shared/Signal';
import * as Config from 'game/shared/Config';
import { writeWorld } from 'game/shared/WorldState';

// Dónde está un objeto perdido: suelto en el campo, en la mano de alguien, en el bulto de un
// muerto o ya en la mesa de Sol.
export type LostState = 'free' | 'carried' | 'bundle' | 'delivered';

// Qué cambió (lo escuchan los sistemas que dependen de la partida, p. ej. Digging con "lost").
export type RunChange =
  | 'start'
  | 'restart'
  | 'delivered'
  | 'lost'
  | 'meter'
  | 'pot'
  | 'mods'
  | 'event';

// Efectos del día actual que deja una carta para otros sistemas. Se borran al amanecer (Deck).
export interface DayFlags {
  dawnMult?: number; // Día sin fin: multiplica el bono que cobra al terminar
  sellBonus?: number; // Día de pago: venta +50 %
  sellMult?: number; // Día sin fin: venta ×1.25
  shedShovel?: boolean; // La pala del cobertizo: los hoyos salen de un golpe
  detectorSilenced?: boolean; // Estática: el detector no pita
}

// Lo mismo para la noche (también se borran al amanecer, después de cobrar el bono).
export interface NightFlags {
  dawnMult?: number; // El hijo madruga: bono del amanecer ×1.5
  noBreak?: boolean; // Vigilia: con todas las velas encendidas el hijo no rompe nada
  redPeak?: number; // os.clock() hasta el que dura el pico de las 3:17 de la Luna roja
  sonSlow?: number; // Visitante: le creíste y el hijo va más lento (fracción)
  vigilMult?: number; // Vigilia completa: bono del amanecer ×1.5
  beaconErrorBonus?: Map<number, number>; // grados menos de error en los destellos, por UserId (Alcantarilla, Oculista)
}

// Lo que se reinicia con una partida nueva (los modificadores no: valen para todo el servidor).
interface RunState {
  seed: number;
  loops: number;
  deliveredOrder: string[]; // ids entregados a Sol, en orden
  lost: Map<string, LostState>; // sin valor = "free"
  pityDays: number; // D: días completos sin objeto perdido nuevo
  foundToday: number;
  meter: number; // Verdad (+) / Víctima (-)
  pot: number;
  holesDug: number;
  dayEvent?: string;
  nightEvent?: string;
  startedAt: number;
  firstFoundAt?: number;
}

function newRunState(): RunState {
  return {
    seed: daySeed(),
    loops: 0,
    deliveredOrder: [],
    lost: new Map(),
    pityDays: 0,
    foundToday: 0,
    meter: 0,
    pot: 0,
    holesDug: 0,
    startedAt: os.clock(),
  };
}

class SharedRun {
  readonly changed = new Signal<
    [
      key: RunChange,
    ]
  >();
  readonly allDelivered = new Signal(); // se entregó el 8.º objeto (Endings decide el final)
  readonly looped = new Signal(); // empieza otra vuelta (El bucle sigue)
  readonly restarted = new Signal(); // partida nueva en el mismo servidor

  // Se leen y se escriben directo: Run.dayFlags.sellBonus = Config.EVENT.Pago.sellBonus
  dayFlags: DayFlags = {};
  nightFlags: NightFlags = {};

  private state = newRunState();
  private readonly activeMods = new Set<string>();
  private modsLocked = false;

  start() {
    this.publish('start');
    Players.PlayerAdded.Connect((player) => {
      return this.readMods(player);
    });
    for (const player of Players.GetPlayers()) {
      this.readMods(player);
    }
  }

  // Semilla y azar ----------------------------------------------------------------------

  // Random propio para cada uso (mazo, mapa de hoyos…): con la semilla del día, todos los
  // servidores sacan lo mismo ese día para la misma noche.
  rng(purpose: string, n = 0): Random {
    let hash = 0;
    for (let i = 1; i <= purpose.size(); i++) {
      hash = (hash * 31 + string.byte(purpose, i)[0]) % 1000003;
    }
    return new Random(
      this.state.seed * 7919 + hash * 131 + n + this.state.loops * 104729,
    );
  }

  seed(): number {
    return this.state.seed;
  }

  elapsed(): number {
    return os.clock() - this.state.startedAt;
  }

  // Modificadores (los fija el primer jugador que llega desde el lobby) -------------------

  hasMod(id: string): boolean {
    return this.activeMods.has(id);
  }

  mods(): ReadonlySet<string> {
    return this.activeMods;
  }

  modsMultiplier(): number {
    return recordMultiplierOf(this.activeMods);
  }

  // Los modificadores llegan en el TeleportData del lobby: { mods: string[] }.
  private readMods(player: Player) {
    if (this.modsLocked) {
      return;
    }
    this.modsLocked = true;
    const [ok, teleportData] = pcall(() => {
      return player.GetJoinData().TeleportData;
    });
    const mods =
      ok && typeIs(teleportData, 'table')
        ? (
            teleportData as {
              mods?: unknown;
            }
          ).mods
        : undefined;
    if (typeIs(mods, 'table')) {
      for (const id of mods as unknown[]) {
        if (typeIs(id, 'string') && modifierById.has(id)) {
          this.activeMods.add(id);
        }
      }
    }
    this.publish('mods');
  }

  // Objetos perdidos: dónde está cada uno y entregas -----------------------------------

  deliveredCount(): number {
    return this.state.deliveredOrder.size();
  }

  isDelivered(id: string): boolean {
    return this.state.deliveredOrder.includes(id);
  }

  lostState(id: string): LostState {
    return this.state.lost.get(id) ?? 'free';
  }

  // "delivered" solo lo pone deliver().
  setLost(id: string, where: Exclude<LostState, 'delivered'>) {
    this.state.lost.set(id, where);
    this.publish('lost');
  }

  // Objetos que todavía se pueden encontrar (ni entregados, ni cargados, ni en un bulto).
  freeLost(): string[] {
    return Config.LOST_ITEMS.filter((item) => {
      return this.lostState(item.id) === 'free';
    }).map((item) => {
      return item.id;
    });
  }

  // Recompensa de entregar ahora (sube con cada objeto ya entregado).
  returnReward(): number {
    return (
      Config.RETURN_REWARD_BASE +
      Config.RETURN_REWARD_STEP * this.deliveredCount()
    );
  }

  // Entrega a Sol. Devuelve el número de entrega (1..8) o undefined si no se pudo.
  deliver(id: string): number | undefined {
    if (this.isDelivered(id) || !Config.getLostItem(id)) {
      return undefined;
    }
    this.state.lost.set(id, 'delivered');
    this.state.deliveredOrder.push(id);
    const deliveryNumber = this.deliveredCount();
    this.publish('delivered');
    if (deliveryNumber >= Config.LOST_ITEMS.size()) {
      this.allDelivered.fire();
    }
    return deliveryNumber;
  }

  // Piedad (sección 7): el contador nunca se ve ---------------------------------------

  pityDays(): number {
    return this.hasMod('SinPiedad') ? 0 : this.state.pityDays;
  }

  // Probabilidad de objeto perdido en un hoyo (al tercer golpe). detMult = M_det del jugador.
  pityHole(detMult: number): number {
    return this.pityChance(
      Config.PITY_HOLE_BASE,
      Config.PITY_HOLE_STEP,
      Config.PITY_HOLE_CAP,
      detMult,
    );
  }

  // Probabilidad en un punto brillante.
  pityFlash(detMult: number): number {
    return this.pityChance(
      Config.PITY_FLASH_BASE,
      Config.PITY_FLASH_STEP,
      Config.PITY_FLASH_CAP,
      detMult,
    );
  }

  // Sube con los días secos; el segundo objeto del día cuesta el doble y no hay un tercero.
  private pityChance(
    base: number,
    step: number,
    cap: number,
    detMult: number,
  ): number {
    if (this.freeLost().size() === 0) {
      return 0;
    }
    const found = this.state.foundToday;
    let todayScale = 1;
    if (found >= Config.PITY_MAX_PER_DAY) {
      todayScale = 0;
    } else if (found >= 1) {
      todayScale = 0.5;
    }
    return math.min(cap, base + step * this.pityDays()) * detMult * todayScale;
  }

  // Se levantó un objeto perdido NUEVO (no de un bulto): la piedad vuelve a 0.
  onLostFound() {
    this.state.foundToday += 1;
    this.state.pityDays = 0;
    this.state.firstFoundAt ??= os.clock();
  }

  // Amanecer: un día sin objeto sube D (más `extra` si la red contra espirales lo pide).
  dawnPity(extra: number) {
    if (this.state.foundToday === 0) {
      this.state.pityDays += 1;
    }
    this.state.pityDays += extra;
    this.state.foundToday = 0;
  }

  foundToday(): number {
    return this.state.foundToday;
  }

  firstFoundAt(): number | undefined {
    return this.state.firstFoundAt;
  }

  // Medidor Verdad / Víctima (6.3): un número oculto, -100..100 --------------------------

  addMeter(delta: number) {
    this.state.meter = math.clamp(
      this.state.meter + delta,
      Config.VERDAD_METER_MIN,
      Config.VERDAD_METER_MAX,
    );
    this.changed.fire('meter');
  }

  meter(): number {
    return this.state.meter;
  }

  isTruth(): boolean {
    return this.state.meter >= Config.VERDAD_THRESHOLD;
  }

  isVictim(): boolean {
    return this.state.meter <= -Config.VERDAD_THRESHOLD;
  }

  // Cartas del mazo y sus banderas --------------------------------------------------------

  setEvent(kind: 'day' | 'night', id?: string) {
    if (kind === 'day') {
      this.state.dayEvent = id;
    } else {
      this.state.nightEvent = id;
    }
    this.publish('event');
  }

  dayEvent(): string | undefined {
    return this.state.dayEvent;
  }

  nightEvent(): string | undefined {
    return this.state.nightEvent;
  }

  clearDayFlags() {
    this.dayFlags = {};
  }

  clearNightFlags() {
    this.nightFlags = {};
  }

  // Economía compartida -------------------------------------------------------------------

  // Cuenta los hoyos de la partida: los primeros siempre dan un común (aprender "tres golpes = algo").
  holeDug(): number {
    this.state.holesDug += 1;
    return this.state.holesDug;
  }

  pot(): number {
    return this.state.pot;
  }

  addPot(delta: number) {
    this.state.pot = math.max(0, this.state.pot + delta);
    this.publish('pot');
  }

  // Lo que ganan todos los que están en el servidor --------------------------------------

  fragment(id: string) {
    for (const player of Players.GetPlayers()) {
      Collection.giveFragment(player, id);
    }
  }

  awardAll(id: string) {
    for (const player of Players.GetPlayers()) {
      Collection.award(player, id);
    }
  }

  // Vueltas y partidas nuevas -------------------------------------------------------------

  loops(): number {
    return this.state.loops;
  }

  // El bucle sigue: la cuenta de noches no se reinicia y vuelven a aparecer 8 objetos.
  loop() {
    this.state.loops += 1;
    this.state.deliveredOrder = [];
    this.state.lost.clear();
    this.state.pityDays = 0;
    this.state.foundToday = 0;
    this.publish('delivered');
    this.looped.fire();
  }

  // Partida nueva en el mismo servidor (todos se quedaron sin grietas y no hay lobby).
  restart() {
    this.state = newRunState();
    this.clearDayFlags();
    this.clearNightFlags();
    this.publish('restart');
    this.restarted.fire();
  }

  private publish(key: RunChange) {
    writeWorld('Delivered', this.deliveredCount());
    writeWorld(
      'DeliveredIds',
      HttpService.JSONEncode(this.state.deliveredOrder),
    );
    writeWorld('Pot', this.state.pot);
    writeWorld('DayEvent', this.state.dayEvent);
    this.changed.fire(key);
  }
}

export const Run = new SharedRun();
