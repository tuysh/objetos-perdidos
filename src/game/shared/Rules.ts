// Las reglas del modo (docs/modo-dificil.md): el único sitio donde un número o una regla del ciclo,
// la economía o la historia cambia según el modo. Los sistemas normales no preguntan "¿es difícil?";
// leen `Run.rules()` (servidor) o `rules()` de client/Mode (cliente).
// Cada rebanada del modo difícil agrega aquí sus campos. El modo normal delega en Config sin
// cambiar nada; el difícil lee Config.HardMode.
import type { GameMode } from 'common/shared/GameMode';
import * as Config from 'game/shared/Config';

const H = Config.HardMode;

export interface RuleSet {
  mode: GameMode;
  storyOn: boolean; // fragmentos, Carta, Ojo, Final 3 y la nota de Sol al entregar
  modsNeedUnlock: boolean; // los modificadores piden un logro para desbloquearse (en duro se eligen libres)
  dayLength: (day: number) => number; // el día N (el día 1 es el primero)
  nightLength: (night: number) => number;
  duskWarning: number; // segundos del aviso de atardecer
  dawnSummary: number; // segundos del resumen del amanecer
  sellMult: (night: number) => number; // multiplicador de venta de la noche
  spiralSellBonus: number; // bono de venta de la red contra espirales
  conditionsFromNight: number; // primera noche con condiciones
  doubleChance: (night: number) => number; // probabilidad de una segunda condición
  crackSelfHealNights: number; // noches sin captura para que se cierren las mejoras agrietadas
  grietaHealNights: number; // noches sin captura para cerrar una grieta
  crackRepairCost: number; // fracción del costo del último nivel que cuesta reparar una mejora agrietada
  pityMult: number; // multiplicador de la piedad
  dawnRespawnHealth: number; // fracción de salud con la que se despierta al amanecer
  gameOverLobbyDelay: number; // segundos entre el fin de la partida y volver al lobby
  nightAchievement: (night: number) => string | undefined; // logro por sobrevivir esa noche
  ecoAtNight: boolean; // si Eco se queda de noche
  partOrder: Config.RefugePartId[]; // orden de partes del refugio en la tienda
}

const NORMAL_NIGHT_ACHIEVEMENTS = new Map<number, string>([
  [1, 'primera_noche'],
  [5, 'cinco_noches'],
  [10, 'noche_10'],
  [20, 'noche_20'],
  [30, 'noche_30'],
]);

const HARD_NIGHT_ACHIEVEMENTS = new Map<number, string>([
  [10, 'hard_noche10'],
  [15, 'hard_noche15'],
  [20, 'hard_noche20'],
]);

export const NORMAL_RULES: RuleSet = {
  mode: 'normal',
  storyOn: true,
  modsNeedUnlock: true,
  dayLength: (day) => (day <= 1 ? Config.DAY1_LENGTH : Config.DAY_LENGTH),
  nightLength: Config.nightLength,
  duskWarning: Config.DUSK_WARNING,
  dawnSummary: Config.DAWN_SUMMARY,
  sellMult: Config.sellMult,
  spiralSellBonus: Config.SPIRAL_SELL_BONUS,
  conditionsFromNight: Config.CONDITIONS_FROM_NIGHT,
  doubleChance: Config.doubleChance,
  crackSelfHealNights: Config.CRACK_SELF_HEAL_NIGHTS,
  grietaHealNights: Config.GRIETA_HEAL_NIGHTS,
  crackRepairCost: Config.CRACK_REPAIR_COST,
  pityMult: 1,
  dawnRespawnHealth: 1,
  gameOverLobbyDelay: Config.GAMEOVER_LOBBY_DELAY,
  nightAchievement: (night) => NORMAL_NIGHT_ACHIEVEMENTS.get(night),
  ecoAtNight: false,
  partOrder: Config.REFUGE_PART_ORDER,
};

// Parte del ciclo que ocupa la noche N: 60 % la Noche 1, +3 % por noche, tope 75 %.
function hardNightShare(night: number): number {
  return math.min(H.NIGHT_SHARE_MAX, H.NIGHT_SHARE_START + H.NIGHT_SHARE_STEP * (night - 1));
}

function hardNightLength(night: number): number {
  return math.floor(H.HARD_CYCLE_LENGTH * hardNightShare(night));
}

// Hasta la Noche 12 sube como en el modo normal (el multiplicador queda congelado en el de la 12);
// desde la 13 baja 5 % por noche, con tope de -40 %.
function hardSellMult(night: number): number {
  const base = Config.sellMult(math.min(night, H.SELL_DROP_FROM - 1));
  if (night < H.SELL_DROP_FROM) {
    return base;
  }
  const drop = math.min(H.SELL_DROP_MAX, H.SELL_DROP_STEP * (night - H.SELL_DROP_FROM + 1));
  return base * (1 - drop);
}

export const HARD_RULES: RuleSet = {
  mode: 'hard',
  storyOn: false,
  modsNeedUnlock: false,
  dayLength: (day) => (day <= 1 ? H.HARD_DAY1_LENGTH : H.HARD_CYCLE_LENGTH - hardNightLength(day)),
  nightLength: hardNightLength,
  duskWarning: H.HARD_DUSK_WARNING,
  dawnSummary: H.HARD_DAWN_SUMMARY,
  sellMult: hardSellMult,
  spiralSellBonus: 0, // la red contra espirales dura abarata vendas y velas, no sube la venta
  conditionsFromNight: H.HARD_CONDITIONS_FROM_NIGHT,
  doubleChance: (night) => (night >= H.HARD_DOUBLE_FROM ? H.HARD_DOUBLE_CHANCE : 0),
  crackSelfHealNights: H.CRACK_SELF_HEAL_NIGHTS,
  grietaHealNights: H.GRIETA_HEAL_NIGHTS_HARD,
  crackRepairCost: H.CRACK_REPAIR_COST,
  pityMult: H.HARD_PITY_MULT,
  dawnRespawnHealth: H.HARD_DAWN_HEALTH,
  gameOverLobbyDelay: H.HARD_GAMEOVER_LOBBY_DELAY,
  nightAchievement: (night) => HARD_NIGHT_ACHIEVEMENTS.get(night),
  ecoAtNight: true,
  partOrder: [...Config.REFUGE_PART_ORDER, ...Config.HARD_PART_ORDER, 'Torre'],
};

export function rulesFor(mode: GameMode): RuleSet {
  return mode === 'hard' ? HARD_RULES : NORMAL_RULES;
}
