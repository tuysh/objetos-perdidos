// Catálogo del mazo de eventos para el modo difícil (docs/modo-dificil.md, sección 9).
// Combina las 7 cartas del juego base que no dependen de la historia con las 12 exclusivas.
import type { DeckCatalog } from 'game/server/cycle/Deck';
import type { DeckEvent } from 'game/server/cycle/events/DeckEvent';
import { DECK_EVENTS } from 'game/server/cycle/events/registry';
import * as Config from 'game/shared/Config';
import { CajaBengalas } from './cards/CajaBengalas';
import { CazaMediodia } from './cards/CazaMediodia';
import { CieloRojo } from './cards/CieloRojo';
import { EsconditeNuevo } from './cards/EsconditeNuevo';
import { HuellasFrescas } from './cards/HuellasFrescas';
import { LluviaRuidosa } from './cards/LluviaRuidosa';
import { MapaBorrado } from './cards/MapaBorrado';
import { NidoCrias } from './cards/NidoCrias';
import { NocheLarga } from './cards/NocheLarga';
import { Ofrenda } from './cards/Ofrenda';
import { SilencioTotal } from './cards/SilencioTotal';
import { VendedorNocturno } from './cards/VendedorNocturno';

const baseSet = new Set<string>(Config.HARD_BASE_CARD_IDS);
const baseCards = Config.CARDS.filter((card) => baseSet.has(card.id));

const hardEvents: Record<string, DeckEvent> = {
  // 7 cartas del juego base (sin historia)
  Tranquilo: DECK_EVENTS.Tranquilo,
  Lluvia: DECK_EVENTS.Lluvia,
  Pago: DECK_EVENTS.Pago,
  Estatica: DECK_EVENTS.Estatica,
  LugarVerde: DECK_EVENTS.LugarVerde,
  Robo: DECK_EVENTS.Robo,
  Pala: DECK_EVENTS.Pala,
  // 12 cartas exclusivas del modo difícil
  HuellasFrescas,
  EsconditeNuevo,
  CajaBengalas,
  LluviaRuidosa,
  CazaMediodia,
  MapaBorrado,
  Ofrenda,
  SilencioTotal,
  VendedorNocturno,
  NidoCrias,
  NocheLarga,
  CieloRojo,
};

export const HardCatalog: DeckCatalog = {
  cards: [...baseCards, ...Config.HARD_CARDS],
  events: hardEvents,
  noConsecutiveStrong: true,
  excludeInSurvival: (card) => card.objects === true,
};
