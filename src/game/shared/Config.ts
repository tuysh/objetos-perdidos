// Constantes y definiciones del juego. Fuente única de números de diseño.
// Los valores salen del anexo de docs/diseno-loop.md (son de arranque: se afinan en playtests).
// Los textos (nombres de eventos, notas, diálogos) viven en game/shared/story, no aquí.
// Se usa como espacio de nombres: import * as Config from "game/shared/Config" y Config.MAP_SIZE.
// Las listas empiezan en 0 (en Luau empezaban en 1): LAMP_RANGE[nivel], costs[nivel - 1].
import type { GameMode } from 'common/shared/GameMode';

// Sin guardado de la partida: cada partida empieza de cero (a propósito). Lo único que persiste
// (logros, coleccionables, fragmentos, récords) está en common/shared/Catalog y common/server/Collection.

// Valor de una tabla por noche: cada fila es [hasta la noche, valor]; después de la última, `after`.
function byNight<T>(night: number, rows: [upToNight: number, value: T][], after: T): T {
  for (const [upToNight, value] of rows) {
    if (night <= upToNight) {
      return value;
    }
  }
  return after;
}

// ---------------------------------------------------------------------------------------------
// Ciclo (segundos). Ver nightLength y server/DayNight.
// ---------------------------------------------------------------------------------------------
export const DAY1_LENGTH = 480; // el primer día es largo: aprender sin presión
export const DAY_LENGTH = 360;
export const DUSK_WARNING = 45; // últimos segundos del día: música, cielo y Eco jalan hacia el refugio
export const NIGHT1_LENGTH = 120;
export const NIGHT_BASE = 150;
export const NIGHT_PER_NIGHT = 6;
export const NIGHT_MAX = 240;
export const DAWN_SUMMARY = 12; // pantalla de amanecer (saltable)
export const NIGHT_LOOT_MULT = 1.5; // lo que se levanta de noche vale más
// Reloj visible: el día va de 7:00 a 21:00 y la noche de 21:00 a 6:00 (las 3:17 caen al ~70 %).
export const DAY_CLOCK: [from: number, to: number] = [7, 21];
export const NIGHT_CLOCK: [from: number, to: number] = [21, 30]; // 30 = 6:00 del día siguiente
export const CALL_TIME = 3 + 17 / 60; // 3:17

export function nightLength(night: number): number {
  if (night <= 1) {
    return NIGHT1_LENGTH;
  }
  return math.min(NIGHT_MAX, NIGHT_BASE + NIGHT_PER_NIGHT * night);
}

// ---------------------------------------------------------------------------------------------
// Mapa
// ---------------------------------------------------------------------------------------------
export const MAP_SIZE = 768; // zona jugable centrada en el origen (TerrainGen), refugio plano en Y = 0
export const MAP_MARGIN = 20; // distancia mínima de los spots al borde
export const REFUGE_CENTER = new Vector3(0, 0, 0);
export const REFUGE_RADIUS = 30;
export const WORLD_RADIUS = 1250; // el paisaje sigue hasta aquí (inalcanzable)
export const BORDER_WARN_DISTANCE = 14;

// ---------------------------------------------------------------------------------------------
// Excavación, objetos y piedad
// ---------------------------------------------------------------------------------------------
export const COMMON_SPOTS_PER_DAY = 60;
export const DIG_RADIUS = 6; // distancia máxima jugador-spot para excavar
export const DIG_HITS = 3; // siempre 3 golpes: es el ritmo del juego
export const DIG_COOLDOWN = 0.8; // se multiplica por (1 - SHOVEL_SPEEDUP) por nivel de Pala
export const GLINTS_PER_DAY = 3; // puntos brillantes: siempre dan algo
export const LOOSE_ITEMS_PER_DAY = 18; // objetos tirados en la superficie
export const NIGHT_LOOSE_ITEMS = 8; // más objetos sueltos al anochecer (valen NIGHT_LOOT_MULT)
export const FIRST_HOLES_SAFE = 3; // los primeros hoyos de la partida siempre dan un común

// Al tercer golpe. La tirada del objeto perdido (piedad) va antes y reemplaza esto si sale.
export const DIG_TABLE = {
  nothing: 0.35,
  common: 0.5,
  uncommon: 0.12,
  rare: 0.03,
};
export const SHOVEL_RARE_BONUS = 0.05; // Pala nivel 4: este extra sale de "nothing" y va a "rare"

export type ItemTier = 'loose' | 'common' | 'uncommon' | 'rare';

// Valores de venta base por rareza (se multiplican por sellMult de la noche).
export const ITEM_TIERS: Record<ItemTier, [min: number, max: number]> = {
  loose: [5, 10],
  common: [8, 15],
  uncommon: [25, 40],
  rare: [70, 100],
};

export interface ItemDefinition {
  name: string;
  sellMult?: number; // se vende por esto (×1 si falta)
}

// Objetos que se pueden vender. Su rareza (y con ella su precio) la decide ITEMS_BY_TIER o quien
// lo crea: los huesos los suelta el Nido como "uncommon" y el plato tiene precio fijo.
export const ITEMS: Record<string, ItemDefinition> = {
  Lata: { name: 'Lata oxidada' },
  Boton: { name: 'Botón de abrigo' },
  Moneda: { name: 'Moneda antigua' },
  Cuchara: { name: 'Cuchara de plata' },
  Canica: { name: 'Canica de vidrio' },
  Reliquia: { name: 'Reliquia rara' },
  Llavero: { name: 'Llavero sin llaves' },
  Gema: { name: 'Gema brillante' },
  Corona: { name: 'Corona de juguete' },
  Huesos: { name: 'Ropa y huesos', sellMult: 2 }, // del Nido: se venden ×2
  Plato: { name: 'El tercer plato' }, // Mesa para tres: vale EVENT.MesaTres.plateValue
};
export const ITEMS_BY_TIER: Record<ItemTier, string[]> = {
  loose: ['Lata', 'Boton'],
  common: ['Moneda', 'Cuchara', 'Canica'],
  uncommon: ['Reliquia', 'Llavero'],
  rare: ['Gema', 'Corona'],
};

// Un objeto en la bolsa de un jugador (lo que sale de rollItem).
export interface BagItem {
  id: string;
  name: string;
  value: number;
  tier: ItemTier | 'fixed'; // "fixed" = precio fijo (el tercer plato)
}

// Piedad (sección 7). D = días completos sin objeto perdido nuevo.
export const PITY_HOLE_BASE = 0.01;
export const PITY_HOLE_STEP = 0.015;
export const PITY_HOLE_CAP = 0.1;
export const PITY_FLASH_BASE = 0.08;
export const PITY_FLASH_STEP = 0.1;
export const PITY_FLASH_CAP = 0.6;
export const PITY_MAX_PER_DAY = 2; // después del primero del día, las probabilidades se dividen entre 2
export const PITY_FLASH_ERR_PER_DAY = 5; // grados menos de error en los destellos por cada punto de D

export interface LostItem {
  id: string;
  name: string;
  desc: string;
}

// Los 8 objetos perdidos. Se encuentran (piedad, destellos, eventos), se cargan y se entregan
// a Sol en la mesa del refugio. Entregar paga RETURN_REWARD_BASE + STEP × ya entregados.
export const LOST_ITEMS: LostItem[] = [
  {
    id: 'Reloj',
    name: 'El Reloj del Abuelo',
    desc: 'Se detuvo a las 3:17, la hora en que el abuelo se fue.',
  },
  {
    id: 'Llave',
    name: 'La Llave Perdida',
    desc: 'Abre una puerta que nadie recuerda haber visto.',
  },
  {
    id: 'Foto',
    name: 'La Fotografía Desvanecida',
    desc: 'Una familia sonríe; uno de los rostros ya no se distingue.',
  },
  {
    id: 'Anillo',
    name: 'El Anillo de Compromiso',
    desc: "Grabado por dentro: 'Siempre vuelvo'.",
  },
  {
    id: 'Diario',
    name: 'El Diario de la Niña',
    desc: "La última página dice: 'Mañana lo encuentro'.",
  },
  {
    id: 'Brujula',
    name: 'La Brújula Rota',
    desc: 'No apunta al norte, sino a casa.',
  },
  {
    id: 'Medalla',
    name: 'La Medalla del Soldado',
    desc: 'Nunca llegó a ser entregada.',
  },
  {
    id: 'Caja',
    name: 'La Caja de Música',
    desc: 'Todavía suena una nana, aunque nadie le da cuerda.',
  },
];
export const RETURN_REWARD_BASE = 150;
export const RETURN_REWARD_STEP = 25;

// ---------------------------------------------------------------------------------------------
// Dificultad noche por noche (sección 5)
// ---------------------------------------------------------------------------------------------
export const SON_SPEED_MAX = 24;

export interface SonStats {
  speed: number;
  detect: number; // studs
  interest: number; // segundos hasta perder interés
}

// El hijo: velocidad · detección (studs) · segundos hasta perder interés.
export function sonStats(night: number): SonStats {
  let speed: number;
  if (night <= 1) {
    speed = 13;
  } else if (night <= 5) {
    speed = 14 + (night - 2) * 0.5; // 14, 14.5, 15, 15.5
  } else if (night <= 7) {
    speed = 16;
  } else if (night <= 19) {
    speed = 16 + (night - 7) * 0.5; // 16.5 … 22
  } else {
    speed = math.min(SON_SPEED_MAX, 22 + 0.25 * (night - 20));
  }
  const detect = byNight(
    night,
    [
      [1, 40],
      [2, 45],
      [3, 50],
      [5, 55],
      [7, 60],
      [9, 65],
      [12, 70],
      [15, 75],
      [19, 85],
    ],
    90,
  );
  const interest = byNight(
    night,
    [
      [5, 15],
      [12, 20],
    ],
    30,
  );
  return {
    speed,
    detect,
    interest,
  };
}
export const SON_DAMAGE = 50;
export const SON_HIT_COOLDOWN = 1.5;
export const SON_EXTRA_PER_PLAYERS = 3; // +1 hijo cada 3 jugadores (1–2 = 1, 3–5 = 2, 6 = 3)
export const SON_NIGHT1_APPEAR = 40; // la Noche 1 aparece a los 40 s, lejos, y no persigue
// Comportamientos que se desbloquean por noche (server/Creature)
export const SON_CHASE_FROM = 2;
export const SON_ENTER_FROM_NIGHT = 3;
export const SON_CIRCLE_FROM = 4; // rodea el refugio y golpea las paredes (solo susto)
export const SON_LAST_SEEN_FROM = 8; // va al último lugar donde te vio
export const SON_BREAK_FROM_NIGHT = 10; // intenta romper 1 parte del refugio por noche
export const SON_CUT_FROM = 16; // corta camino hacia el refugio
export const SON_PREDICT_FROM = 20; // apunta 2 s adelante de tu ruta
export const SON_PREDICT_SECONDS = 2;

export interface BeaconStats {
  interval: number; // segundos entre destellos
  err: number; // grados de error
}

// Destellos: cada cuántos segundos y error (grados).
export function beaconStats(night: number): BeaconStats {
  const [interval, err] = byNight<[number, number]>(
    night,
    [
      [1, [35, 10]],
      [2, [40, 12]],
      [3, [40, 14]],
      [5, [45, 16]],
      [7, [45, 18]],
      [9, [50, 20]],
      [12, [55, 24]],
      [15, [60, 28]],
      [19, [65, 32]],
    ],
    [70, 35],
  );
  return { interval, err };
}

// Multiplicador de venta de la noche: ×1.00 la Noche 1, +0.05 por noche, ×2.00 desde la 20.
export function sellMult(night: number): number {
  if (night >= 20) {
    return 2;
  }
  return 1 + 0.05 * (math.max(night, 1) - 1);
}

// Probabilidad de que la noche traiga una segunda condición (y una tercera desde la 25).
export function doubleChance(night: number): number {
  return byNight(
    night,
    [
      [7, 0],
      [9, 0.2],
      [12, 0.35],
      [15, 0.5],
      [19, 0.75],
    ],
    1,
  );
}
export const TRIPLE_FROM_NIGHT = 25;
export const TRIPLE_CHANCE = 0.2;

export type ConditionId = 'Roja' | 'Ciega' | 'Muchos' | 'Silenciosa' | 'Ecos';

export interface ConditionDefinition {
  bonus: number; // se suma al bono del amanecer
  fromNight?: number;
}

// Condiciones de noche: bono al amanecer (se suman) y efectos (server/Nights).
export const CONDITIONS_FROM_NIGHT = 2;
export const CONDITIONS: Record<ConditionId, ConditionDefinition> = {
  Roja: { bonus: 0.4 },
  Ciega: { bonus: 0.3 }, // los destellos duran el doble
  Muchos: { bonus: 0.5, fromNight: 4 },
  Silenciosa: { bonus: 0.3 }, // los destellos suenan
  Ecos: { bonus: 0.3 }, // un destello falso por cada dos reales
};
export const CONDITION_ORDER: ConditionId[] = ['Roja', 'Ciega', 'Muchos', 'Silenciosa', 'Ecos'];
export const CONDITIONS_EXCLUSIVE: [ConditionId, ConditionId][] = [['Ciega', 'Silenciosa']]; // nunca juntas: se vuelve injugable
export const CONDITION_ERR_REDUCTION = 4; // cada condición activa resta grados al error de los destellos

// Bono del amanecer: (BASE + PER_NIGHT × N) × (1 + condiciones) × (1 + racha) × (afuera)
export const DAWN_BONUS_BASE = 40;
export const DAWN_BONUS_PER_NIGHT = 10;
export const STREAK_BONUS_STEP = 0.1;
export const STREAK_BONUS_CAP = 0.5;
export const OUTSIDE_BONUS_SECONDS = 60;
export const OUTSIDE_BONUS_MULT = 1.5;

// ---------------------------------------------------------------------------------------------
// Mazo de eventos (sección 6). Los nombres y anuncios están en story/EventCopy.
//   kind: "day" (se roba al amanecer desde el Día 2) | "night" (al atardecer desde la Noche 3)
//   min: noche mínima · early/late: pesos (lerp entre la Noche 4 y la 12) · cooldown en días
//   objects: puede dar objetos perdidos (pesa el doble con 2+ días secos)
// ---------------------------------------------------------------------------------------------
export const DECK_DAY_FROM = 2;
export const DECK_NIGHT_CARD_FROM = 3;
export const DECK_NIGHT_CARD_CHANCE = 0.5;
export const DECK_LERP_FROM = 4;
export const DECK_LERP_SPAN = 8;
export const DECK_STRONG_MIN = 8; // cartas con noche mínima >= esto son "fuertes"
export const DECK_PITY_DAYS = 2;

export interface Card {
  id: string; // el de su archivo en server/events y el de story/EventCopy
  kind: 'day' | 'night';
  min: number;
  early: number;
  late: number;
  cooldown: number;
  objects?: boolean;
  oncePerRun?: boolean;
}

export const CARDS: Card[] = [
  // 6.1 juego y sistemas existentes
  {
    id: 'Tranquilo',
    kind: 'day',
    min: 2,
    early: 6,
    late: 2,
    cooldown: 0,
  },
  {
    id: 'Lluvia',
    kind: 'day',
    min: 2,
    early: 10,
    late: 6,
    cooldown: 1,
  },
  {
    id: 'Pago',
    kind: 'day',
    min: 2,
    early: 8,
    late: 6,
    cooldown: 3,
  },
  {
    id: 'Habitacion',
    kind: 'day',
    min: 2,
    early: 10,
    late: 6,
    cooldown: 2,
  },
  {
    id: 'Alcantarilla',
    kind: 'day',
    min: 2,
    early: 10,
    late: 10,
    cooldown: 3,
  },
  {
    id: 'Cartero',
    kind: 'day',
    min: 3,
    early: 9,
    late: 6,
    cooldown: 2,
  },
  {
    id: 'Oculista',
    kind: 'day',
    min: 3,
    early: 9,
    late: 6,
    cooldown: 2,
  },
  {
    id: 'Visitante',
    kind: 'night',
    min: 3,
    early: 7,
    late: 7,
    cooldown: 2,
  },
  {
    id: 'Pasillo',
    kind: 'day',
    min: 4,
    early: 8,
    late: 6,
    cooldown: 3,
  },
  {
    id: 'Estatica',
    kind: 'day',
    min: 4,
    early: 6,
    late: 6,
    cooldown: 2,
  },
  {
    id: 'LugarVerde',
    kind: 'day',
    min: 5,
    early: 5,
    late: 6,
    cooldown: 4,
    objects: true,
  },
  {
    id: 'EcoPerdido',
    kind: 'day',
    min: 5,
    early: 5,
    late: 4,
    cooldown: 4,
  },
  {
    id: 'Nido',
    kind: 'day',
    min: 6,
    early: 4,
    late: 6,
    cooldown: 4,
    objects: true,
  },
  {
    id: 'Robo',
    kind: 'day',
    min: 6,
    early: 6,
    late: 6,
    cooldown: 3,
  },
  {
    id: 'Madruga',
    kind: 'day',
    min: 8,
    early: 0,
    late: 5,
    cooldown: 3,
  },
  // 6.2 historia (Paco)
  {
    id: 'SeBusca',
    kind: 'day',
    min: 2,
    early: 9,
    late: 5,
    cooldown: 3,
  },
  {
    id: 'Televisores',
    kind: 'day',
    min: 3,
    early: 8,
    late: 5,
    cooldown: 3,
    objects: true,
  },
  {
    id: 'MesaTres',
    kind: 'day',
    min: 4,
    early: 6,
    late: 4,
    cooldown: 5,
  },
  {
    id: 'Llamada',
    kind: 'night',
    min: 5,
    early: 6,
    late: 6,
    cooldown: 4,
  },
  {
    id: 'Batida',
    kind: 'day',
    min: 6,
    early: 5,
    late: 5,
    cooldown: 4,
  },
  {
    id: 'Piscina',
    kind: 'day',
    min: 7,
    early: 4,
    late: 5,
    cooldown: 5,
    objects: true,
  },
  {
    id: 'Vigilia',
    kind: 'night',
    min: 8,
    early: 0,
    late: 5,
    cooldown: 4,
  },
  {
    id: 'Pala',
    kind: 'day',
    min: 9,
    early: 0,
    late: 4,
    cooldown: 6,
  },
  {
    id: 'DiaSinFin',
    kind: 'day',
    min: 10,
    early: 0,
    late: 4,
    cooldown: 6,
  },
  {
    id: 'Cuerpo',
    kind: 'day',
    min: 12,
    early: 0,
    late: 3,
    cooldown: 999,
    oncePerRun: true,
  },
];

// Cartas del juego base que entran al modo difícil (no dependen de NPC ni de la historia).
export const HARD_BASE_CARD_IDS = [
  'Tranquilo', // Eco charla, día tranquilo sin historia
  'Lluvia', // Llueven objetos sueltos en el campo
  'Pago', // Multiplicador de venta
  'Estatica', // Detector silenciado y destellos extra
  'LugarVerde', // Parche de pasto especial
  'Robo', // El hijo roba una parte del refugio
  'Pala', // Pala del cobertizo (cava en 1 golpe)
] as const;

// 12 cartas exclusivas del modo difícil (docs/modo-dificil.md, sección 9).
export const HARD_CARDS: Card[] = [
  { id: 'HuellasFrescas', kind: 'day', min: 3, early: 8, late: 8, cooldown: 3 },
  { id: 'EsconditeNuevo', kind: 'day', min: 3, early: 7, late: 7, cooldown: 3 },
  { id: 'CajaBengalas', kind: 'day', min: 4, early: 6, late: 6, cooldown: 5 },
  { id: 'LluviaRuidosa', kind: 'day', min: 4, early: 7, late: 7, cooldown: 3 },
  { id: 'CazaMediodia', kind: 'day', min: 5, early: 5, late: 5, cooldown: 4 },
  { id: 'MapaBorrado', kind: 'day', min: 6, early: 4, late: 4, cooldown: 6 },
  { id: 'Ofrenda', kind: 'day', min: 6, early: 5, late: 5, cooldown: 5 },
  { id: 'SilencioTotal', kind: 'night', min: 8, early: 5, late: 5, cooldown: 4 },
  { id: 'VendedorNocturno', kind: 'night', min: 9, early: 5, late: 5, cooldown: 5 },
  { id: 'NidoCrias', kind: 'night', min: 11, early: 4, late: 4, cooldown: 6 },
  { id: 'NocheLarga', kind: 'night', min: 14, early: 4, late: 4, cooldown: 6 },
  { id: 'CieloRojo', kind: 'night', min: 16, early: 3, late: 3, cooldown: 7 },
];

// Números de cada evento (server/events/*). Los rangos son [mínimo, máximo].
export const EVENT = {
  Lluvia: { looseMult: 2 },
  Pago: { sellBonus: 0.5 },
  Habitacion: { timeScale: 1.5, loot: [3, 5] },
  Alcantarilla: { beaconErr: 10 },
  Cartero: { reward: [60, 120] },
  Oculista: { testTime: 20, beaconErr: 8 },
  Visitante: { sonSlow: 0.1 },
  Estatica: { extraGlints: 3 },
  LugarVerde: { hits: 6 },
  EcoPerdido: { markRange: 100 },
  Nido: {
    breathEvery: 20,
    wakeAfter: 90,
    loot: 6,
  },
  Robo: { parts: ['Puerta', 'Luces'] as RefugePartId[] },
  Madruga: {
    earlier: 45,
    dusk: 15,
    bonusMult: 1.5,
  },
  SeBusca: {
    posters: 6,
    each: 15,
    allBonus: 60,
  },
  Televisores: {
    count: 4,
    watch: 40,
    zoneTime: 60,
    zoneRadius: 45,
  },
  MesaTres: { plateValue: 80 },
  Llamada: { breach: 30 },
  Batida: {
    count: 6,
    gifts: [2, 3],
    donateBase: 100,
    donatePerNight: 10,
  },
  Piscina: { damage: 5, lostChance: 0.5 },
  Vigilia: { candles: 5, bonusMult: 1.5 },
  DiaSinFin: {
    lengthMult: 2,
    burn: 2,
    bonusMult: 1.5,
    sellMult: 1.25,
  },
  Cuerpo: { moneyShare: 0.1, moneyCap: 500 },
  // Modo difícil: eventos exclusivos (server/hard/deck/cards/*)
  HuellasFrescas: { maxMarks: 20 },
  EsconditeNuevo: { margin: 40 },
  CajaBengalas: { count: 3, hits: 1 },
  LluviaRuidosa: { sellMult: 1.2, noiseScale: 0.5 },
  CazaMediodia: { duration: 60, reward: 150 },
  MapaBorrado: {},
  Ofrenda: { cost: 100 },
  SilencioTotal: { stepNoiseMult: 1.5, breathDistMult: 2, dawnMult: 1.3 },
  VendedorNocturno: { duration: 60, candlePrice: 15, bandagePrice: 25 },
  NidoCrias: { dawnMult: 1.5 },
  NocheLarga: { extraSeconds: 60, dawnMult: 1.5 },
  CieloRojo: { sonSpeedMult: 1.1, sellTomorrow: 1.5 },
};

// ---------------------------------------------------------------------------------------------
// Medidor oculto Verdad / Víctima (6.3)
// ---------------------------------------------------------------------------------------------
export const VERDAD_METER_MIN = -100;
export const VERDAD_METER_MAX = 100;
export const VERDAD_THRESHOLD = 30;
export const VICTIM_SON_SLOW = 0.05;
export const VICTIM_DONATION_BONUS = 0.2;
export const TRUTH_BURN_MULT = 1.5;
export const TRUTH_BEACON_ERR_MULT = 0.7; // 30 % menos de error

// ---------------------------------------------------------------------------------------------
// Economía, mejoras y refugio (sección 8)
// ---------------------------------------------------------------------------------------------
export const BASE_WALKSPEED = 16;

export type UpgradeId = 'Shovel' | 'Lamp' | 'Detector' | 'Speed' | 'Health' | 'Bag' | 'Companion';

export interface UpgradeDefinition {
  name: string;
  desc: string;
  costs: number[]; // costs[n - 1] = precio del nivel n
}

export const UPGRADES: Record<UpgradeId, UpgradeDefinition> = {
  Shovel: {
    name: 'Pala',
    desc: 'Cavas 15% más rápido por nivel. Nivel 4: más raros.',
    costs: [120, 300, 650, 1200],
  },
  Lamp: {
    name: 'Lámpara',
    desc: 'Luz de noche: 20, 35 y 50 studs. Nivel 3 resalta objetos.',
    costs: [100, 280, 600],
  },
  Detector: {
    name: 'Detector',
    desc: 'Pita a 15, 25 y 40 studs. Desde el nivel 2 distingue rareza.',
    costs: [150, 400, 850],
  },
  Speed: {
    name: 'Velocidad',
    desc: '+1.5 de velocidad por nivel.',
    costs: [100, 250, 500, 900],
  },
  Health: {
    name: 'Salud',
    desc: 'Vida: 125, 150 y 175. El hijo quita 50.',
    costs: [120, 300, 650],
  },
  Bag: {
    name: 'Mochila',
    desc: 'Espacios: 9, 13 y 18.',
    costs: [80, 220, 500],
  },
  Companion: {
    name: 'Olfato de Eco',
    desc: 'F llega más lejos y descansa menos. Nivel 3: marca objetos perdidos.',
    costs: [150, 350, 700],
  },
};
export const UPGRADE_ORDER: UpgradeId[] = [
  'Shovel',
  'Lamp',
  'Detector',
  'Speed',
  'Health',
  'Bag',
  'Companion',
];
// Tablas por nivel (índice = nivel efectivo; [0] = sin la mejora)
export const SHOVEL_SPEEDUP = 0.15;
export const LAMP_RANGE = [0, 20, 35, 50];
export const DETECTOR_RANGE = [0, 15, 25, 40];
export const DETECTOR_MULT = [1.0, 1.1, 1.2, 1.25]; // M_det de la piedad
export const SPEED_PER_LEVEL = 1.5;
export const HEALTH_BY_LEVEL = [100, 125, 150, 175];
export const BAG_BY_LEVEL = [6, 9, 13, 18];
export const SNIFF_RANGE = [30, 50, 75, 100];
export const SNIFF_COOLDOWN = [90, 70, 50, 35];
export const SNIFF_MARKS_LOST_LEVEL = 3;

export type HardUpgradeId = 'MetalDoor' | 'WindowBoards' | 'StrongFence' | 'Generator';

export type RefugePartId =
  | 'Puerta'
  | 'Cerca'
  | 'Luces'
  | 'Paredes'
  | 'Alarma'
  | 'Refuerzo'
  | 'Torre'
  | HardUpgradeId;

export interface RefugePartDefinition {
  name: string;
  cost: number;
  basic?: boolean; // cuenta para P(entra)
  fromNight?: number;
  desc: string;
}

// Refugio por partes (compartido por el servidor). basic = cuenta para P(entra).
export const REFUGE_PARTS: Record<RefugePartId, RefugePartDefinition> = {
  Puerta: {
    name: 'Puerta',
    cost: 80,
    basic: true,
    desc: 'La primera meta chiquita.',
  },
  Cerca: {
    name: 'Cerca',
    cost: 120,
    basic: true,
    desc: 'Los postes rotos se vuelven un anillo.',
  },
  Luces: {
    name: 'Luces fluorescentes',
    cost: 250,
    basic: true,
    desc: 'El hijo no se acerca a menos de 10 studs.',
  },
  Paredes: {
    name: 'Paredes amarillas',
    cost: 450,
    basic: true,
    desc: 'Con las 4 partes, el refugio está completo.',
  },
  Alarma: {
    name: 'Alarma',
    cost: 300,
    desc: 'Suena 5 s antes de que el hijo entre o rompa algo.',
  },
  Refuerzo: {
    name: 'Refuerzo',
    cost: 600,
    fromNight: 8,
    desc: 'Bloquea el intento de romper una parte.',
  },
  Torre: {
    name: 'Torre',
    cost: 300,
    desc: 'Estructura elevada para vigilar y resguardarse del hijo.',
  },
  MetalDoor: {
    name: 'Puerta de metal',
    cost: 400,
    desc: 'Refuerza la entrada. Reduce la probabilidad de irrupción (-15 %).',
  },
  WindowBoards: {
    name: 'Tablones de ventana',
    cost: 300,
    desc: 'Tapa las aberturas. Reduce la probabilidad de irrupción (-10 %).',
  },
  StrongFence: {
    name: 'Cerca reforzada',
    cost: 350,
    desc: 'Doble estacado. Reduce la probabilidad de irrupción (-10 %).',
  },
  Generator: {
    name: 'Generador',
    cost: 500,
    desc: 'Energía autónoma. Evita apagones y reduce la probabilidad de irrupción (-15 %).',
  },
};
export const REFUGE_PART_ORDER: RefugePartId[] = [
  'Puerta',
  'Cerca',
  'Luces',
  'Paredes',
  'Alarma',
  'Refuerzo',
];

export const HARD_PART_ORDER: RefugePartId[] = ['MetalDoor', 'WindowBoards', 'StrongFence', 'Generator'];

export const ALL_PART_ORDER: RefugePartId[] = [...REFUGE_PART_ORDER, ...HARD_PART_ORDER, 'Torre'];
export const SON_ENTER_PER_MISSING_PART = 0.25;
export const SON_ENTER_PER_EXTRA_OUTSIDE = 0.05; // por cada jugador extra que esté afuera
export const REPAIR_COST = 0.3; // reparar una parte rota o robada cuesta 30 % de su precio
export const LIGHTS_KEEP_OUT = 10;
export const ALARM_WARNING = 5;
export const BREACH_DURATION = 25; // segundos que el hijo caza dentro del refugio
export const REFUGE_POT_STEPS = [25, 100]; // donaciones al bote de la mesa

export type ConsumableId = 'Vela' | 'Venda' | 'Radio' | 'LataTiro' | 'Piedra' | 'Bengala' | 'Cepo';

export interface ConsumableDefinition {
  name: string;
  cost: number;
  desc: string;
}

// Consumibles baratos: siempre hay algo que comprar.
export const CONSUMABLES: Record<ConsumableId, ConsumableDefinition> = {
  Vela: {
    name: 'Vela',
    cost: 20,
    desc: '30 s de luz donde la dejes. Sirve para la Vigilia.',
  },
  Venda: {
    name: 'Venda',
    cost: 15,
    desc: 'Cura 25 de vida.',
  },
  Radio: {
    name: 'Radio',
    cost: 60,
    desc: 'Distracción acústica (15 s, 50 studs). Atrae al hijo.',
  },
  LataTiro: {
    name: 'Lata',
    cost: 5,
    desc: 'Lanzable de distracción (30 studs).',
  },
  Piedra: {
    name: 'Piedra',
    cost: 0,
    desc: 'Piedra arrojadiza de distracción.',
  },
  Bengala: {
    name: 'Bengala',
    cost: 40,
    desc: 'Luz roja 10 s (12 studs). Aleja al hijo y lo aturde 1.5 s si impacta.',
  },
  Cepo: {
    name: 'Cepo',
    cost: 80,
    desc: 'Trampa de suelo. Inmoviliza al hijo 3 s.',
  },
};
export const CONSUMABLE_ORDER: ConsumableId[] = ['Vela', 'Venda'];
export const CANDLE_TIME = 30;
export const BANDAGE_HEAL = 25;

// ---------------------------------------------------------------------------------------------
// Muerte (sección 9)
// ---------------------------------------------------------------------------------------------
export const CRACK_REPAIR_COST = 0.4; // del costo del último nivel
export const GAMEOVER_LOBBY_DELAY = 16; // segundos entre el fin de la partida y volver al lobby
export const CRACK_SELF_HEAL_NIGHTS = 2;
export const GRIETAS_MAX = 3;
export const GRIETA_HEAL_NIGHTS = 3;
export const SPIRAL_SELL_BONUS = 0.5;
export const BUNDLE_RESCUE_BONUS = 0.25;
export const DAY_RESPAWN_HEALTH = 0.5;
export const DEATH_SCREEN_TIME = 4;

// ---------------------------------------------------------------------------------------------
// Visitante y finales (sección 10)
// ---------------------------------------------------------------------------------------------
export const VISITOR_BELIEVE_TO_UNLOCK = 3;
export const VISITOR_REQUESTS_NEEDED = 5;
export const FINAL3_RED_WEIGHT = 3; // la Noche Roja pesa ×3 cuando el Final 3 está cargado
export const VOTE_TIME = 10;

// ---------------------------------------------------------------------------------------------
// Acompañante (Eco)
// ---------------------------------------------------------------------------------------------
export const COMPANION_FETCH_RANGE = 120; // R: Eco trae el objeto suelto más cercano
export const COMPANION_FETCH_COOLDOWN = 45;

// ---------------------------------------------------------------------------------------------
// Minas (desde el día 2, medio visibles)
// ---------------------------------------------------------------------------------------------
export const MINES_FROM_DAY = 2;
export const MINES_BASE = 6;
export const MINES_PER_DAY = 2;
export const MINES_MAX = 28;
export const MINE_RADIUS = 3;
export const MINE_DAMAGE_FRACTION = 0.3;

// ---------------------------------------------------------------------------------------------
// Cielo y ambiente
// ---------------------------------------------------------------------------------------------
// Luna: desde la noche del día 2, mirarla fijamente acaba con Eco.
export const MOON_FROM_DAY = 2;
export const MOON_STARE_TIME = 3;
export const MOON_DIRECTION = new Vector3(0.35, 0.6, -0.72).Unit;
export const MOON_DISTANCE = 900;
export const MOON_RADIUS = 70;
export const MOON_SEED = 317;

// Una nube con ojos; los campos van en español porque así los pide client/NubeConOjos.
export interface CloudDefinition {
  Posicion: Vector3;
  Giro: number; // grados
  Escala: number;
  Semilla: number; // misma semilla = misma forma
}

// Nubes con ojos (NubeConOjos). Seis fijas sobre el mapa; Semilla fija = misma forma.
const HALF_MAP = MAP_SIZE / 2;
export const CLOUD_SEED = 317;
export const CLOUDS: CloudDefinition[] = [
  {
    Posicion: new Vector3(0, 150, -HALF_MAP * 0.35),
    Giro: 20,
    Escala: 1.5,
    Semilla: 317,
  },
  {
    Posicion: new Vector3(HALF_MAP * 0.4, 165, HALF_MAP * 0.15),
    Giro: 120,
    Escala: 1.1,
    Semilla: 2026,
  },
  {
    Posicion: new Vector3(-HALF_MAP * 0.45, 175, HALF_MAP * 0.2),
    Giro: -60,
    Escala: 0.95,
    Semilla: 88,
  },
  {
    Posicion: new Vector3(HALF_MAP * 0.1, 190, HALF_MAP * 0.6),
    Giro: 200,
    Escala: 1.25,
    Semilla: 4111,
  },
  {
    Posicion: new Vector3(-HALF_MAP * 0.6, 160, -HALF_MAP * 0.5),
    Giro: 75,
    Escala: 1.0,
    Semilla: 512,
  },
  {
    Posicion: new Vector3(HALF_MAP * 0.65, 185, -HALF_MAP * 0.55),
    Giro: -140,
    Escala: 1.3,
    Semilla: 1999,
  },
];

export const RUNNER_INTERVAL = 50; // corredor deformado de día (solo cliente)
export const RUNNER_CHANCE = 0.35;
export const HALLUCINATION_CHANCE = 0.25;
export const HALLUCINATION_INTERVAL = 40;
export const DAWN_EYE_CHANCE = 0.35;

// ---------------------------------------------------------------------------------------------
// NPCs y lugares fijos
// ---------------------------------------------------------------------------------------------
export const NPC_CARTERO_POS = new Vector3(-300, 0, 150); // Y se recalcula con groundAt
export const NPC_OCULISTA_POS = new Vector3(270, 0, -230);
export const NEST_POS = new Vector3(320, 0, 310);
export const OTHERS_COUNT = 3;

// Lo que pide un NPC: su nombre, el coleccionable que da a cambio (common/shared/Catalog) y el
// fragmento de historia que suelta.
export interface QuestItem {
  name: string;
  reward: string;
  fragment: string;
}

export const QUEST_ITEMS: Record<'Cartero' | 'Oculista', QuestItem> = {
  Cartero: {
    name: 'La Estampilla del Pasillo',
    reward: 'carta_amor',
    fragment: 'carta',
  },
  Oculista: {
    name: 'El ojo que se cayó',
    reward: 'ojo_luna',
    fragment: 'ojo',
  },
};

// Alcantarilla: laberinto oscuro con agua roja (evento del mazo).
export const SEWER_ORIGIN = new Vector3(-3000, -300, -3000);
export const SEWER_CELLS = 9;
export const SEWER_CELL_SIZE = 14;
export const SEWER_CHASER_SPEED = 15;
export const SEWER_CHASE_DELAY = 3;

export const MAX_MARKERS = 30;

// ---------------------------------------------------------------------------------------------
// Modo difícil (docs/modo-dificil.md, anexo). Las claves que no están aquí usan el valor del modo
// normal. Todos son valores de arranque para afinar en playtests. Los textos (HardMode.Texts)
// viven en game/shared/story/hard, no aquí.
// Desviación: los multiplicadores de récord de los modificadores duros (MOD_NO_LAMP, MOD_NO_ECO,
// MOD_NO_BREATHERS) NO están aquí: su única fuente es `recordMultiplier` de common/shared/Catalog,
// porque common no puede leer el Config del juego.
// ---------------------------------------------------------------------------------------------
type Range = [min: number, max: number];

export const HardMode = {
  // Ciclo (segundos)
  HARD_DAY1_LENGTH: 300,
  HARD_CYCLE_LENGTH: 540,
  NIGHT_SHARE_START: 0.6, // la noche ocupa del 60 % al 75 % del ciclo
  NIGHT_SHARE_STEP: 0.03,
  NIGHT_SHARE_MAX: 0.75,
  HARD_DUSK_WARNING: 30,
  HARD_DAWN_SUMMARY: 8,

  // Hijo
  HARD_SON_SPEED_BASE: 15,
  HARD_SON_SPEED_STEP: 0.4,
  HARD_SON_SPEED_MAX: 25,
  HARD_SON_DETECT_BASE: 50,
  HARD_SON_DETECT_STEP: 2,
  HARD_SON_DETECT_MAX: 100,
  HARD_SON_DAMAGE: 50,
  HARD_SON_HITBOX_HEIGHT: 1.8,
  HUNT_HIT_RETREAT: 6,
  STUCK_RESPAWN_TIME: 3,
  CHARGE_WINDUP: 0.6,
  CHARGE_DURATION: 1.2,
  CHARGE_SPEED_MULT: 2,
  CHARGE_STUN: 2.5,
  CHARGE_COOLDOWN: 8,
  CHARGE_CONE: 15,

  // Fases de caza (segundos; los rangos son [mínimo, máximo])
  STALK_TIME: [15, 30] as Range,
  STALK_DISTANCE: [30, 50] as Range,
  CHASE_LOSE_TIME: 4,
  TRACK_LOST_TIME: 4,
  SEARCH_TIME: [25, 35] as Range,
  BREATHER_TIME: [12, 20] as Range,

  // Mapa de calor
  HEAT_CELL_SIZE: 8,
  HEAT_DECAY: 0.15,
  HEAT_MIN_NIGHT: 3,
  HEAT_MAX_ACTIVE_BASE: 2,
  HEAT_MAX_ACTIVE_EVERY: 6,
  HEAT_MAX_ACTIVE: 5,
  HEAT_EXPIRE_NIGHTS: 3,
  HEAT_ROUTE_SECONDS: 60,
  HEAT_HIDE_REPEAT: 2,
  HEAT_HIDE_BREAK: 3,
  HEAT_RETURN_WINDOW_H: 1,
  HEAT_DIG_HITS: 30,
  HEAT_HIGH_REPEAT: 2,
  HEAT_DECOY_REPEAT: 3,
  HEAT_CAMP_SHARE: 0.7,
  DOOR_WAIT_MAX: 30,
  HIGH_WAIT_TIME: 20,
  DECOY_FATIGUE_CHANCE: 0.5,

  // Sonido (radio en studs)
  NOISE_DIG: 40,
  NOISE_TRADE: 35,
  NOISE_FLARE: 60,
  NOISE_RUN: 25,
  NOISE_WALK: 10,
  NOISE_DOOR: 20,
  NOISE_CROUCH: 3,
  NOISE_THROWABLE: 30,
  HIDE_STILL_TIME: 2,
  HIDE_MIN_DIST: 8,
  BREATH_HEAR_DIST: 40,
  LAMP_FLICKER_DIST: 20,

  // Herramientas
  ECO_BARK_COOLDOWN: 60,
  DECOY_LURE_TIME: 8,
  RADIO_COST: 60,
  RADIO_CHARGES: 3,
  RADIO_TIME: 15,
  RADIO_RANGE: 50,
  CAN_COST: 5,
  THROWABLES_MAX: 5,
  FLARE_COST: 40,
  FLARE_TIME: 10,
  FLARE_RADIUS: 12,
  FLARE_STUN: 1.5,
  FLARES_MAX: 3,
  TRAP_COST: 80,
  TRAP_STUN: 3,
  TRAPS_MAX: 2,
  LADDER_COST: 300,
  HIGH_HOLD_TIME: 40,
  HIGH_FALL_TIME: 60,

  // Fase 1
  HARD_PITY_MULT: 1.5,

  // Fase 2: refugio ([costo, reducción de la probabilidad de irrupción] por mejora)
  SHELTER_BREACH_BASE: 0.8,
  SHELTER_BREACH_MIN: 0.3,
  BREACH_WINDOW: [0.3, 0.8] as Range,
  CAMP_BREACH_BONUS: 0.15,
  SHELTER_UPGRADES: {
    MetalDoor: [400, 0.15],
    WindowBoards: [300, 0.1],
    StrongFence: [350, 0.1],
    Generator: [500, 0.15],
  } as Record<HardUpgradeId, [cost: number, reduction: number]>,

  // Fase 2: economía y lámpara
  BANDAGE_COST: 25,
  BANDAGE_HEAL: 35,
  BANDAGE_TIME: 3,
  CANDLE_COST: 20,
  CANDLE_BURN_TIME: 90,
  CANDLE_RADIUS: 15,
  LAMP_STATE_ODDS: { stable: 0.5, failing: 0.35, dead: 0.15 },
  LAMP_STATE_ODDS_LATE: { stable: 0.4, failing: 0.35, dead: 0.25 },
  LAMP_LATE_FROM: 20,
  LAMP_FLICKER_WARN: 2,
  LAMP_OFF_STABLE: [90, 120] as const,
  LAMP_OFF_STABLE_LEN: 5,
  LAMP_OFF_FAIL: [40, 60] as const,
  LAMP_OFF_FAIL_LEN: [10, 15] as const,

  // Captura
  GRIETAS_MAX: 3,
  GRIETA_HEAL_NIGHTS_HARD: 4,
  CRACK_REPAIR_COST: 0.4,
  HARD_DAWN_HEALTH: 0.5, // §7: al amanecer se despierta con el 50 % de la salud (no está en el anexo)
  CRACK_SELF_HEAL_NIGHTS: 3,

  // Escalada
  SELL_DROP_FROM: 13,
  SELL_DROP_STEP: 0.05,
  SELL_DROP_MAX: 0.4,
  FALSE_DAWN_CHANCE: 0.2,
  MIMIC_CHANCE: 0.25,
  PACK_FROM: 9,
  PACK_SPEED_MULT: 0.8,
  PACK_DAMAGE: 25,
  BOSS_NIGHTS: [10, 15, 20] as number[],
  BOSS_EVERY_LATE: 5,
  BLACKOUT_FROM: 14,
  BLACKOUT_EVERY: 3,
  GENERATOR_HITS: 3,
  PACT_MONEY: 300,
  CANDLES_PER_DAY_LATE: 3,

  // Reintento y anti-campeo
  AFK_TIME: 90,
  HIDE_MAX_TIME: 45,
  HIDE_CHECK_TIME: 60,
  COLD_ZONE_TIME: 10,
  COLD_ZONE_DAMAGE: 5,

  // (no está en el anexo) Las rebanadas siguientes agregan aquí sus claves extra, con su porqué.
  // Ver docs/modo-dificil-decisiones.md.

  // Ciclo y condiciones (rules-cycle)
  HARD_CONDITIONS_FROM_NIGHT: 4, // §8: Noches 4–5 «Condiciones apiladas»: siempre hay 1 condición
  HARD_DOUBLE_FROM: 5, // §8: desde la Noche 5, 30 % de doble
  HARD_DOUBLE_CHANCE: 0.3,
  HARD_GAMEOVER_LOBBY_DELAY: 45, // el modo normal espera 16 s; aquí hay tiempo de leer «cómo te encontró»

  // Fases y reintento (phases-sol-death-retry)
  ATTEMPT_SEED_STEP: 7919, // cada «Otra vez» suma esto a la semilla: otra baraja de eventos
  SOL_DEATH_LINE_PAUSE: 1.6, // segundos entre las líneas de «Sol murió»
  SOL_DEATH_CONTINUE_AFTER: 6, // desde cuándo se puede seguir (métrica de abandono: debe ser < 10 %)
  SOL_DEATH_CLOSE_AFTER: 14, // la pantalla se cierra sola
  SOL_DEATH_DIM: 0.55, // cuánto se oscurece la pantalla (0 = nada, 1 = negro total)
  SURVIVAL_LOCKED_UPGRADES: ['Shovel', 'Detector', 'Bag'] as string[], // §7: la tienda de la Fase 2 no los vende

  // Ruido y postura (noise-presence-posture)
  SPRINT_SPEED_MULT: 1.35, // correr (LeftShift / ButtonL3): más rápido y más ruido
  CROUCH_SPEED_MULT: 0.5, // agacharse (LeftControl / ButtonR3): la mitad de rápido, casi sin ruido
  FIRST_NIGHT_NOISE_MULT: 0.5, // Noche 1: todo el ruido llega a la mitad de su radio
  NOISE_EMIT_INTERVAL: 1, // segundos entre un ruido de pasos y el siguiente del mismo jugador
  NOISE_LOUD_WINDOW: 30, // §12: «el que hizo más ruido en los últimos 30 s» (prioridad en coop)
  STILL_SPEED: 0.5, // studs/s por debajo de los cuales se cuenta como quieto (igual que Eco)
  RUN_SPEED_FRACTION: 1.175, // la velocidad medida cuenta como correr por encima de esto × caminar (punto medio entre 1 y SPRINT_SPEED_MULT)
  CROUCH_SPEED_FRACTION: 0.75, // y como agachado por debajo de esto × caminar (si además declara agacharse)
  DOOR_HYSTERESIS: 2, // studs de margen a cada lado del borde del refugio: pisar la línea no hace sonar la puerta sin parar

  // Caza (hunt-core)
  HUNT_TICK: 0.25, // segundos entre un pensamiento del hijo y el siguiente
  PATH_INTERVAL_CHASE: 0.5, // §14: la ruta se recalcula cada 0.5 s en persecución…
  PATH_INTERVAL_OTHER: 2, // …y cada 2 s en las demás fases
  NOISE_POLL: 0.2, // §14: mínimo entre dos revisiones de la cola de ruido; con HUNT_TICK 0.25 son 4 por segundo y no se pierde ruido (Noise.since cubre el intervalo)
  HUNT_FIRST_SPAWN: 5, // solo la Noche 1: ya no espera 40 s (siempre está cazando), aparece a los 5 s
  SPAWN_MIN_PLAYER_DIST: 40, // §13: nunca aparece a menos de esto de un jugador
  SPAWN_BACK_SAFE_DIST: 90, // …ni a la espalda de uno (dentro de esta distancia) si no lo ve
  SPAWN_RETRY: 1, // sin punto válido reintenta cada segundo (no hay punto de respaldo)
  STALK_TRIGGER_DIST: 30, // §3: el acecho pasa a persecución si te ve a menos de esto
  NEAR_SENSE_DIST: 15, // te nota sin verte a menos de esto, salvo que te escondas (HIDE_MIN_DIST)
  SEARCH_ARRIVE_DIST: 6, // llegó a un punto de búsqueda
  TRAIL_INTERVAL: 2, // §14: un punto del hijo cada 2 s (rastro de la noche para el mazo)
  // (no está en el anexo) Constantes de la caza que antes vivían sueltas en el código.
  HIT_DISTANCE: 4, // alcance del golpe del hijo, en studs
  HIT_HEIGHT: 6, // más alto que esto (una torre) no alcanza a golpear
  STALK_SLACK: 5, // dentro de ±5 studs de su distancia de acecho se queda quieto
  RETREAT_DISTANCE: 40, // a qué distancia camina de la presa tras un golpe
  WANDER_MIN: 60, // radio mínimo (desde el refugio) de sus paseos al azar
  WANDER_MAP_FRACTION: 0.45, // radio máximo de sus paseos: esta fracción de MAP_SIZE
  NOISE_MEMORY: 20, // segundos: un ruido más viejo que esto ya no es una pista de búsqueda
  SPAWN_ATTEMPTS: 12, // intentos de encontrar un punto de aparición válido por llamada
  SPAWN_BEHIND_DOT: -0.2, // producto punto de su mirada con la dirección al punto: menos que esto es «a su espalda»

  // Embestida, cuatro patas y señales (charge-quadruped-signals; no está en el anexo)
  HARD_SON_HIP: 0.3, // HipHeight en cuatro patas: la caja de 1.8 de alto queda casi pegada al suelo
  CHARGE_MIN_DIST: 8, // §3: no embiste a menos de esto (ya lo tendría encima) ni…
  CHARGE_MAX_DIST: 35, // …a más de esto (la línea de 1.2 s no llegaría)
  CHARGE_MIN_NIGHT: 2, // decisión 9: la Noche 1 no embiste
  CHARGE_TICK: 0.05, // segundos entre dos revisiones de la embestida (a 30 studs/s, 1.5 studs)
  CHARGE_WALL_RAY: 4, // studs que mira al frente para ver si chocó con algo
  CHARGE_RUN_AHEAD: 60, // a qué distancia (en línea recta) apunta su MoveTo durante la embestida
  SIGNAL_MIN_TIME: 1, // §5: ningún ataque sin que la presa lleve esto dentro de BREATH_HEAR_DIST
  BREATH_VOLUME: 0.7, // volumen de su respiración (posicional, se oye hasta BREATH_HEAR_DIST)
  BREATH_VOLUME_STALK: 1.2, // …y más fuerte mientras acecha
  GRASS_RATE: 25, // partículas por segundo del pasto que mueve al andar
  GRASS_RATE_WINDUP: 90, // …y mientras se agacha antes de embestir (el pasto se aplana)

  // Mapa de calor y aprendizaje (heatmap-learning; no está en el anexo)
  HEAT_LATE_FROM: 21,
  HEAT_LATE_THRESHOLD_MULT: 0.75,
  HEAT_LATE_EXPIRE_NIGHTS: 4,
  HEAT_NOTICE_DURATION: 3,
  HEAT_TOP_CELLS: 5, // celdas que devuelve HeatMap.top5 (consultas del hijo)
  HEAT_POSITION_HISTORY: 20, // segundos de posiciones por jugador (ruta para el minimapa)

  // Escondites e inteligencia del hijo (hideouts-intel; no está en el anexo)
  CAMP_BREAK_DELAY_MIN: 20, // segundos de noche antes de romper una parte si aprendió que te encierras
  CAMP_BREAK_DELAY_MAX: 40,
  HIDE_CHECK_TICK: 0.5, // cada cuánto se revisa quién lleva demasiado tiempo escondido
  DOOR_WAIT_OFFSET: 2.5, // studs por fuera de REFUGE_RADIUS donde espera en la puerta

  // Escalada y condiciones (escalation-conditions; no está en el anexo)
  FOG_FROM: 6,
  FOG_CHANCE: 0.5,
  FOG_PLAYER_SIGHT: 30,
  FOG_SON_HEAR_MULT: 1.5,
  SCENT_FROM: 7,
  SCENT_BAG_FRACTION: 0.5,
  SCENT_FOLLOW_TIME: 20,
  SCENT_SAMPLE_INTERVAL: 2,
  FALSE_DAWN_NIGHTS: [11, 12] as const,
  FALSE_DAWN_AT: 0.85,
  FALSE_DAWN_LENGTH: 25,

  // Jefes, manada y variantes (pack-bosses-variants; no está en el anexo)
  BOSS_REWARD: { 10: 200 } as Record<number, number>,
  BOSS_SCALE_ELDER: 2,
  ELDER_HITBOX_HEIGHT: 3.6,
  ELDER_CHARGES: 3,
  PACK_SCALE: 0.6,
  PACK_LIGHT_FEAR_DIST: 15,
  TRACKER_HEAR_MULT: 1.5,
  STALKER_SIGHT: 20,
  STALKER_BREATH_MULT: 2,
  CHARGER_COOLDOWN: 4,
  CHARGER_STUN: 3,
  PATIENT_SEARCH: 60,
  MIMIC_INTERVAL: [20, 40] as const,
  MIMIC_FROM: 15,
  MIMIC_LATE_FROM: 16,
  FAKE_DOOR_DIST: 40,
  FAKE_ECO_MIN_DIST: 60,
  FAKE_ECO_TRIGGER_DIST: 8,

  // Notas, captura, fantasma y zonas frías (capture-notes; no está en el anexo salvo donde se dice)
  NOTE_REPEAT_NIGHTS: 5, // §10: una línea de Sol no se repite en estas noches
  CAPTURE_CARD_SECONDS: 12, // la tarjeta de «cómo te encontró» (el documento no da segundos)
  CAPTURE_NOISE_WINDOW: 6, // segundos hacia atrás para el ruido que lo trajo
  CAPTURE_MIMIC_WINDOW: 8, // un sonido del imitador más viejo que esto ya no explica la captura
  GHOST_SAMPLE_SECONDS: 2, // §14: una muestra de la ruta cada 2 s
  GHOST_QUANT_STUDS: 4, // la ruta guardada se cuantiza a este paso
  GHOST_MAX_BYTES: 60000, // tope del JSON del fantasma en el DataStore
  COLD_CELL_SIZE: 16, // decisión 18: la zona fría se mira por celda, al entrar
  COLD_AGENT_RADIUS: 1.2, // el mismo agente que el hijo (no trepa)
  COLD_AGENT_HEIGHT: 1.8,
  AFK_MOVE_STUDS: 1, // por debajo de esto, fuera del refugio, no cuenta como moverse
};

// ---------------------------------------------------------------------------------------------
// Sonidos: están en 6 atlas (assets/audio). Sus IDs van en common/shared/Sounds y se tocan por
// nombre con common/shared/Sfx (docs/direccion-arte.md, sección 7).
// ---------------------------------------------------------------------------------------------

export function isInRefuge(position: Vector3): boolean {
  const flat = new Vector3(position.X, 0, position.Z).sub(REFUGE_CENTER);
  return flat.Magnitude <= REFUGE_RADIUS;
}

const DAY_HOURS = 24;

// Distancia entre dos horas del reloj (0–24), dando la vuelta a medianoche: 23 y 1 distan 2.
export function clockGap(a: number, b: number): number {
  const diff = math.abs(a - b);
  return diff > DAY_HOURS / 2 ? DAY_HOURS - diff : diff;
}

export function getLostItem(id: string): LostItem | undefined {
  return LOST_ITEMS.find((item) => item.id === id);
}

// Objeto vendible por id (ITEMS), con su id incluido. undefined si no existe.
export function getItem(id: string):
  | (ItemDefinition & {
      id: string;
    })
  | undefined {
  const definition = ITEMS[id] as ItemDefinition | undefined;
  return definition !== undefined
    ? {
        id,
        name: definition.name,
        sellMult: definition.sellMult,
      }
    : undefined;
}

// Tira un objeto de la rareza dada con su valor base.
export function rollItem(tier: ItemTier): BagItem {
  const pool = ITEMS_BY_TIER[tier];
  const [minValue, maxValue] = ITEM_TIERS[tier];
  const id = pool[math.random(0, pool.size() - 1)];
  return {
    id,
    name: ITEMS[id].name,
    value: math.random(minValue, maxValue),
    tier,
  };
}

export function consumableDef(id: ConsumableId, mode: GameMode = 'normal'): ConsumableDefinition {
  if (mode === 'hard') {
    if (id === 'Vela') {
      return {
        name: 'Vela',
        cost: HardMode.CANDLE_COST,
        desc: '90 s de luz (15 studs) en mano o en suelo. No hace ruido.',
      };
    }
    if (id === 'Venda') {
      return {
        name: 'Venda',
        cost: HardMode.BANDAGE_COST,
        desc: 'Cura 35 de vida en 3 s. Te deja inmóvil mientras te curas.',
      };
    }
    if (id === 'Radio') {
      return {
        name: 'Radio',
        cost: HardMode.RADIO_COST,
        desc: 'Distracción acústica (15 s, 50 studs). Atrae al hijo.',
      };
    }
    if (id === 'LataTiro') {
      return {
        name: 'Lata',
        cost: HardMode.CAN_COST,
        desc: 'Lanzable de distracción (30 studs).',
      };
    }
    if (id === 'Piedra') {
      return {
        name: 'Piedra',
        cost: 0,
        desc: 'Piedra arrojadiza de distracción.',
      };
    }
    if (id === 'Bengala') {
      return {
        name: 'Bengala',
        cost: HardMode.FLARE_COST,
        desc: 'Luz roja 10 s (12 studs). Aleja al hijo y lo aturde 1.5 s si impacta.',
      };
    }
    if (id === 'Cepo') {
      return {
        name: 'Cepo',
        cost: HardMode.TRAP_COST,
        desc: 'Trampa de suelo. Inmoviliza al hijo 3 s.',
      };
    }
  }
  return CONSUMABLES[id];
}

export const HARD_CONSUMABLE_ORDER: ConsumableId[] = [
  'Vela',
  'Venda',
  'Radio',
  'LataTiro',
  'Piedra',
  'Bengala',
  'Cepo',
];

export function consumableOrder(mode: GameMode = 'normal'): ConsumableId[] {
  return mode === 'hard' ? HARD_CONSUMABLE_ORDER : CONSUMABLE_ORDER;
}

export function toolOrder(mode: GameMode = 'normal'): string[] {
  return ['Pala', ...consumableOrder(mode)];
}

// Capítulo 1. Valores de la rama de exploración (c2ae6e7), independientes del reloj de supervivencia.
// Capítulo 1, anexo de docs/vigilia-decisiones.md.
export const VIGIL = {
  tags: 3,
  beamRadius: 4,
  west: -260,
  distance: 92,
  halfWidth: 9,
  walk: 3,
  warning: 1.25,
  watch: 2,
  tolerance: 1.1,
  stepTime: 1.05,
  melodySize: 4,
  lead: 0.52, // (no está en el anexo) plazo de entrega de la primera nota
  pace: 28, // (no está en el anexo) máximo sostenido al cruzar la senda
  slack: 4, // (no está en el anexo) corrección entre paquetes de movimiento
};

// Capítulo 1, anexo de luz de día de docs/vigilia-decisiones.md.
export const DREAM_DAYLIGHT = {
  sun: 1.65,
  diffuse: 0.22,
  sunSize: 11,
  exposure: { Field: -0.5, Pool: -0.28, Beach: -0.36 },
  low: -0.25,
  high: 0.18,
  bloomSize: 14,
  bloomThreshold: 1.9,
};

export type DreamFilm = 'print' | 'soft' | 'tape' | 'off';

export const DREAM = {
  film: 'print' as DreamFilm, // (no está en el anexo) aspecto inicial del capítulo
  mapId: undefined as number | undefined, // 0..191 para repetir un plano
  variant: undefined as 0 | 1 | undefined, // 0 o 1 para fijar las pistas
  spacing: 1100,
  landing: 6.5,
  trigger: 1.95,
  tick: 0.06,
  stillTime: 1.25,
  stillRadius: 0.56,
  reentry: 0.72,
  rescue: -20,
  streamTimeout: 6,
  fade: 0.23,
  doorTime: 1.4,
  threadTime: 5.6, // (no está en el anexo) duración de la silueta de la puerta cosida
  shutterAt: 2.8, // (no está en el anexo) instante de la foto al atravesar la puerta
  respawn: 2,
  actionCooldown: 0.35,
  syncCooldown: 1,
  exitCooldown: 4,
  printLanding: 4.1, // (no está en el anexo) detrás del control de la cámara del negativo
  printReach: 5.5, // (no está en el anexo) distancia a la copia personal del Campo
  arrivalAngle: 0.36, // (no está en el anexo) arco de bienvenida, radianes por persona
  arrivalGap: 2.22, // (no está en el anexo) separación al compartir una entrada
  arrivalRow: 2.6, // (no está en el anexo) distancia entre filas de llegada
  fieldSpawn: 7.75, // (no está en el anexo) la nota de Sol queda al alcance al despertar
  houseVoiceRange: 60, // (no está en el anexo) deja leer a Eco antes de alcanzar el pomo
  total: LOST_ITEMS.size(),
};

// Cinco minutos más, guía de construcción 0.1. Las distancias siguen la curva del modelo.
export const ROAD = {
  // Marcadores de Despertar.blend en segundos (no está en el anexo).
  alarm: 4,
  press: 7.2,
  sleep: 9.2,
  cut: 11.1,
  control: 17,
  blink: 1.2,
  // La_parada.blend, en fotogramas salvo la espera y el alcance (no está en el anexo).
  stop: {
    fps: 24,
    wait: 2.5,
    reach: 7,
    horn: 60,
    hit: 72,
    ground: 104,
    push: 184,
    knee: 228,
    foot: 255,
    stand: 302,
    end: 336,
  },
  // Fotogramas de El_ultimo_intento.blend y zona frente a la manija (no está en el anexo).
  car: {
    fps: 24,
    seated: 68,
    search: 105,
    wait: 209,
    keys: 242,
    hover: 255,
    grip: 261,
    // Duraciones a 24 Hz solo si las llaves aparecen tras la búsqueda.
    noticeFrames: 48,
    reachFrames: 32,
    lights: 323,
    dark: 337,
    wheel: 347,
    crank: 367,
    failed: 405,
    outside: 490,
    end: 552,
    reach: 3.1,
    halfDoor: 2.03,
  },
  walk: 10,
  run: 26,
  // Apoyos por segundo a la velocidad de marcha y de carrera (no está en el anexo).
  walkCadence: 2.2,
  runCadence: 3.8,
  // En 600 studs se pierden unos 23 de ventaja aun corriendo en línea recta.
  pursuit: 27,
  lead: 61,
  groundSpeed: 10,
  // Carrera personal de Cinco minutos más. Ajustes iniciales (no está en el anexo).
  wreck: 2010,
  barricade: 2170,
  blinkFrom: 2025,
  breakStart: 2090,
  breakEnd: 2120,
  stumble: 2220,
  pushes: 5,
  helpedPushes: 3,
  pushInterval: 0.075,
  recoveryLead: 48,
  recoveryTime: 0.85,
  lateNotice: 1.35,
  barrierTrigger: 2116,
  barrierHeight: 9,
  surgeAt: 6,
  surgeEnd: 10,
  surgeSpeed: 28,
  calmSeconds: 3,
  revealDistance: 23,
  calmSpeed: 20,
  lastRush: 31,
  daySeconds: 5,
  lane: 7,
  approach: 82,
  settled: 43,
  warning: 3,
  // Toma 34 y apoyos de Ascenso.blend en studs y segundos (no está en el anexo).
  reveal: 4.2,
  climb: 3.6,
  rung: 1.2,
  fracture: 210,
  section: 30,
  slip: 0.8,
  grips: 8,
  hold: 6,
  gripInterval: 0.12,
  pull: 1.35,
  crest: 5,
  // Cambio de mapa a mitad de escalera y plano final (no está en el anexo).
  handoff: 225,
  doubt: 5.4,
  overlook: 18,
  // Metros alrededor de las últimas pisadas.
  rimRadius: 3,
  drop: 0.65,
  height: 450,
  landing: 150,
  reminder: 120,
  // Corte de la carretera a la altura del guardarraíl del desvío.
  exitDistance: 794,
  exitX: -27,
  chase: 1800,
  wall: 2400,
  gaps: [
    [1490, 1522],
    [1660, 1704],
  ],
  // Márgenes de interacción y de red (no están en el anexo).
  radius: 9,
  fall: -10,
  grace: 0.12,
  retryWarning: 1.5,
  extraLead: 45,
  tick: 0.05,
};
