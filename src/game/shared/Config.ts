// Constantes y definiciones del juego. Fuente única de números de diseño.
// Los valores salen del anexo de docs/diseno-loop.md (son de arranque: se afinan en playtests).
// Los textos (nombres de eventos, notas, diálogos) viven en game/shared/story, no aquí.
// Se usa como espacio de nombres: import * as Config from "game/shared/Config" y Config.MAP_SIZE.
// Las listas empiezan en 0 (en Luau empezaban en 1): LAMP_RANGE[nivel], costs[nivel - 1].

// Sin guardado de la partida: cada partida empieza de cero (a propósito). Lo único que persiste
// (logros, coleccionables, fragmentos, récords) está en common/shared/Catalog y common/server/Collection.

// Valor de una tabla por noche: cada fila es [hasta la noche, valor]; después de la última, `after`.
function byNight<T>(
  night: number,
  rows: [
    upToNight: number,
    value: T,
  ][],
  after: T,
): T {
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
export const DAY_CLOCK: [
  from: number,
  to: number,
] = [
  7,
  21,
];
export const NIGHT_CLOCK: [
  from: number,
  to: number,
] = [
  21,
  30,
]; // 30 = 6:00 del día siguiente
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
export const ITEM_TIERS: Record<
  ItemTier,
  [
    min: number,
    max: number,
  ]
> = {
  loose: [
    5,
    10,
  ],
  common: [
    8,
    15,
  ],
  uncommon: [
    25,
    40,
  ],
  rare: [
    70,
    100,
  ],
};

export interface ItemDefinition {
  name: string;
  sellMult?: number; // se vende por esto (×1 si falta)
}

// Objetos que se pueden vender. Su rareza (y con ella su precio) la decide ITEMS_BY_TIER o quien
// lo crea: los huesos los suelta el Nido como "uncommon" y el plato tiene precio fijo.
export const ITEMS: Record<string, ItemDefinition> = {
  Lata: {
    name: 'Lata oxidada',
  },
  Boton: {
    name: 'Botón de abrigo',
  },
  Moneda: {
    name: 'Moneda antigua',
  },
  Cuchara: {
    name: 'Cuchara de plata',
  },
  Canica: {
    name: 'Canica de vidrio',
  },
  Reliquia: {
    name: 'Reliquia rara',
  },
  Llavero: {
    name: 'Llavero sin llaves',
  },
  Gema: {
    name: 'Gema brillante',
  },
  Corona: {
    name: 'Corona de juguete',
  },
  Huesos: {
    name: 'Ropa y huesos',
    sellMult: 2,
  }, // del Nido: se venden ×2
  Plato: {
    name: 'El tercer plato',
  }, // Mesa para tres: vale EVENT.MesaTres.plateValue
};
export const ITEMS_BY_TIER: Record<ItemTier, string[]> = {
  loose: [
    'Lata',
    'Boton',
  ],
  common: [
    'Moneda',
    'Cuchara',
    'Canica',
  ],
  uncommon: [
    'Reliquia',
    'Llavero',
  ],
  rare: [
    'Gema',
    'Corona',
  ],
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
      [
        1,
        40,
      ],
      [
        2,
        45,
      ],
      [
        3,
        50,
      ],
      [
        5,
        55,
      ],
      [
        7,
        60,
      ],
      [
        9,
        65,
      ],
      [
        12,
        70,
      ],
      [
        15,
        75,
      ],
      [
        19,
        85,
      ],
    ],
    90,
  );
  const interest = byNight(
    night,
    [
      [
        5,
        15,
      ],
      [
        12,
        20,
      ],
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
  const [interval, err] = byNight<
    [
      number,
      number,
    ]
  >(
    night,
    [
      [
        1,
        [
          35,
          10,
        ],
      ],
      [
        2,
        [
          40,
          12,
        ],
      ],
      [
        3,
        [
          40,
          14,
        ],
      ],
      [
        5,
        [
          45,
          16,
        ],
      ],
      [
        7,
        [
          45,
          18,
        ],
      ],
      [
        9,
        [
          50,
          20,
        ],
      ],
      [
        12,
        [
          55,
          24,
        ],
      ],
      [
        15,
        [
          60,
          28,
        ],
      ],
      [
        19,
        [
          65,
          32,
        ],
      ],
    ],
    [
      70,
      35,
    ],
  );
  return {
    interval,
    err,
  };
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
      [
        7,
        0,
      ],
      [
        9,
        0.2,
      ],
      [
        12,
        0.35,
      ],
      [
        15,
        0.5,
      ],
      [
        19,
        0.75,
      ],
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
  Roja: {
    bonus: 0.4,
  },
  Ciega: {
    bonus: 0.3,
  }, // los destellos duran el doble
  Muchos: {
    bonus: 0.5,
    fromNight: 4,
  },
  Silenciosa: {
    bonus: 0.3,
  }, // los destellos suenan
  Ecos: {
    bonus: 0.3,
  }, // un destello falso por cada dos reales
};
export const CONDITION_ORDER: ConditionId[] = [
  'Roja',
  'Ciega',
  'Muchos',
  'Silenciosa',
  'Ecos',
];
export const CONDITIONS_EXCLUSIVE: [
  ConditionId,
  ConditionId,
][] = [
  [
    'Ciega',
    'Silenciosa',
  ],
]; // nunca juntas: se vuelve injugable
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

// Números de cada evento (server/events/*). Los rangos son [mínimo, máximo].
export const EVENT = {
  Lluvia: {
    looseMult: 2,
  },
  Pago: {
    sellBonus: 0.5,
  },
  Habitacion: {
    timeScale: 1.5,
    loot: [
      3,
      5,
    ],
  },
  Alcantarilla: {
    beaconErr: 10,
  },
  Cartero: {
    reward: [
      60,
      120,
    ],
  },
  Oculista: {
    testTime: 20,
    beaconErr: 8,
  },
  Visitante: {
    sonSlow: 0.1,
  },
  Estatica: {
    extraGlints: 3,
  },
  LugarVerde: {
    hits: 6,
  },
  EcoPerdido: {
    markRange: 100,
  },
  Nido: {
    breathEvery: 20,
    wakeAfter: 90,
    loot: 6,
  },
  Robo: {
    parts: [
      'Puerta',
      'Luces',
    ] as RefugePartId[],
  },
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
  MesaTres: {
    plateValue: 80,
  },
  Llamada: {
    breach: 30,
  },
  Batida: {
    count: 6,
    gifts: [
      2,
      3,
    ],
    donateBase: 100,
    donatePerNight: 10,
  },
  Piscina: {
    damage: 5,
    lostChance: 0.5,
  },
  Vigilia: {
    candles: 5,
    bonusMult: 1.5,
  },
  DiaSinFin: {
    lengthMult: 2,
    burn: 2,
    bonusMult: 1.5,
    sellMult: 1.25,
  },
  Cuerpo: {
    moneyShare: 0.1,
    moneyCap: 500,
  },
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

export type UpgradeId =
  | 'Shovel'
  | 'Lamp'
  | 'Detector'
  | 'Speed'
  | 'Health'
  | 'Bag'
  | 'Companion';

export interface UpgradeDefinition {
  name: string;
  desc: string;
  costs: number[]; // costs[n - 1] = precio del nivel n
}

export const UPGRADES: Record<UpgradeId, UpgradeDefinition> = {
  Shovel: {
    name: 'Pala',
    desc: 'Cavas 15% más rápido por nivel. Nivel 4: más raros.',
    costs: [
      120,
      300,
      650,
      1200,
    ],
  },
  Lamp: {
    name: 'Lámpara',
    desc: 'Luz de noche: 20, 35 y 50 studs. Nivel 3 resalta objetos.',
    costs: [
      100,
      280,
      600,
    ],
  },
  Detector: {
    name: 'Detector',
    desc: 'Pita a 15, 25 y 40 studs. Desde el nivel 2 distingue rareza.',
    costs: [
      150,
      400,
      850,
    ],
  },
  Speed: {
    name: 'Velocidad',
    desc: '+1.5 de velocidad por nivel.',
    costs: [
      100,
      250,
      500,
      900,
    ],
  },
  Health: {
    name: 'Salud',
    desc: 'Vida: 125, 150 y 175. El hijo quita 50.',
    costs: [
      120,
      300,
      650,
    ],
  },
  Bag: {
    name: 'Mochila',
    desc: 'Espacios: 9, 13 y 18.',
    costs: [
      80,
      220,
      500,
    ],
  },
  Companion: {
    name: 'Olfato de Eco',
    desc: 'F llega más lejos y descansa menos. Nivel 3: marca objetos perdidos.',
    costs: [
      150,
      350,
      700,
    ],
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
export const LAMP_RANGE = [
  0,
  20,
  35,
  50,
];
export const DETECTOR_RANGE = [
  0,
  15,
  25,
  40,
];
export const DETECTOR_MULT = [
  1.0,
  1.1,
  1.2,
  1.25,
]; // M_det de la piedad
export const SPEED_PER_LEVEL = 1.5;
export const HEALTH_BY_LEVEL = [
  100,
  125,
  150,
  175,
];
export const BAG_BY_LEVEL = [
  6,
  9,
  13,
  18,
];
export const SNIFF_RANGE = [
  30,
  50,
  75,
  100,
];
export const SNIFF_COOLDOWN = [
  90,
  70,
  50,
  35,
];
export const SNIFF_MARKS_LOST_LEVEL = 3;

export type RefugePartId =
  | 'Puerta'
  | 'Cerca'
  | 'Luces'
  | 'Paredes'
  | 'Alarma'
  | 'Refuerzo';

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
};
export const REFUGE_PART_ORDER: RefugePartId[] = [
  'Puerta',
  'Cerca',
  'Luces',
  'Paredes',
  'Alarma',
  'Refuerzo',
];
export const SON_ENTER_PER_MISSING_PART = 0.25;
export const SON_ENTER_PER_EXTRA_OUTSIDE = 0.05; // por cada jugador extra que esté afuera
export const REPAIR_COST = 0.3; // reparar una parte rota o robada cuesta 30 % de su precio
export const LIGHTS_KEEP_OUT = 10;
export const ALARM_WARNING = 5;
export const BREACH_DURATION = 25; // segundos que el hijo caza dentro del refugio
export const REFUGE_POT_STEPS = [
  25,
  100,
]; // donaciones al bote de la mesa

export type ConsumableId = 'Vela' | 'Venda';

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
};
export const CONSUMABLE_ORDER: ConsumableId[] = [
  'Vela',
  'Venda',
];
export const CANDLE_TIME = 30;
export const BANDAGE_HEAL = 25;

// ---------------------------------------------------------------------------------------------
// Muerte (sección 9)
// ---------------------------------------------------------------------------------------------
export const CRACK_REPAIR_COST = 0.4; // del costo del último nivel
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
// Sonidos: están en 6 atlas (assets/audio). Sus IDs van en common/shared/Sounds y se tocan por
// nombre con common/shared/Sfx (docs/direccion-arte.md, sección 7).
// ---------------------------------------------------------------------------------------------

export function isInRefuge(position: Vector3): boolean {
  const flat = new Vector3(position.X, 0, position.Z).sub(REFUGE_CENTER);
  return flat.Magnitude <= REFUGE_RADIUS;
}

export function getLostItem(id: string): LostItem | undefined {
  return LOST_ITEMS.find((item) => {
    return item.id === id;
  });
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
