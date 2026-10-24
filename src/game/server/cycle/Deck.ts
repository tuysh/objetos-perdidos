// Mazo de eventos (docs/diseno-loop.md, sección 6): lo que hace que ninguna partida sea igual.
//   · Una carta de día al amanecer (desde el Día 2). Al atardecer, desde la Noche 3, 50 % de robar
//     además una carta de noche (se anuncia al atardecer y empieza al anochecer).
//   · Peso = lerp(early, late, clamp((N − 4) / 8, 0, 1)). Noche mínima y enfriamiento en días.
//   · Bolsa sin repetidos (por tipo): una carta no vuelve a salir hasta que se roben todas las elegibles.
//   · Si ayer salió una fuerte (min >= DECK_STRONG_MIN), hoy las fuertes pesan la mitad.
//   · Con DECK_PITY_DAYS+ días secos, las cartas que dan objetos pesan el doble.
//   · Azar con la semilla del día (Run.rng): todos los servidores roban lo mismo ese día.
// La carta del día se roba con Nights.dawnSettled (no con dayStarted): el amanecer ya cobró el
// bono con las banderas de la noche, así que aquí se pueden borrar.
// Las cartas están en ./events (una por archivo, registradas en events/registry). Las métricas
// escuchan `drawn`. En Studio: _G.forceEvent("Nido") en la consola del servidor.
import { Players, RunService } from '@rbxts/services';
import { Collection } from 'common/server/Collection';
import { Signal } from 'common/shared/Signal';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { DayNight } from './DayNight';
import type { DeckEvent, EventContext } from './events/DeckEvent';
import { DECK_EVENTS } from './events/registry';
import { Nights } from './Nights';

export interface DeckCatalog {
  cards: Config.Card[];
  events: Record<string, DeckEvent>;
  noConsecutiveStrong?: boolean;
  excludeInSurvival?: (card: Config.Card) => boolean;
}

type CardKind = Config.Card['kind'];

// ¿El Final 3 está cargado? (alguien presente ya cumplió las peticiones del visitante)
function final3Loaded(): boolean {
  if (!Run.rules().storyOn) {
    return false; // el modo difícil no tiene Final 3
  }
  return Players.GetPlayers().some(
    (player) => Collection.count(player, 'requests') >= Config.VISITOR_REQUESTS_NEEDED,
  );
}

function makeContext(id: string, kind: CardKind, night: number): EventContext {
  return {
    id,
    kind,
    night,
    rng: Run.rng(`event_${id}`, night),
  };
}

// Corre un paso de la carta. Si falla, queda el aviso en Output y el juego sigue.
class EventDeck {
  // Se robó una carta (métricas)
  readonly drawn = new Signal<[id: string, kind: CardKind, night: number]>();
  readonly flagsCleared = new Signal();

  private catalog: DeckCatalog = { cards: Config.CARDS, events: DECK_EVENTS, noConsecutiveStrong: false };
  private lastDrawnWasStrong = false;
  private readonly bags: Record<CardKind, Set<string>> = { day: new Set(), night: new Set() }; // las que quedan
  private readonly lastDrawnDay = new Map<string, number>(); // id → día en que salió por última vez
  private readonly usedThisRun = new Set<string>(); // cartas oncePerRun que ya salieron
  private yesterdayStrong = false;
  private readonly active = new Map<CardKind, EventContext>();
  private pendingNight?: EventContext; // robada al atardecer, empieza al anochecer

  start(catalog?: DeckCatalog) {
    if (catalog) {
      this.catalog = catalog;
    }
    this.refill('day');
    this.refill('night');
    Nights.dawnSettled.connect(() => this.onDawn());
    DayNight.duskStarted.connect(() => this.onDusk());
    DayNight.nightStarted.connect(() => this.onNight());
    DayNight.endlessDayEnded.connect(() => this.stop('day'));
    Run.restarted.connect(() => {
      this.stop('night');
      this.stop('day');
      this.refill('day');
      this.refill('night');
      this.lastDrawnDay.clear();
      this.usedThisRun.clear();
      this.yesterdayStrong = false;
      this.lastDrawnWasStrong = false;
    });
    if (RunService.IsStudio()) {
      (
        _G as unknown as {
          forceEvent?: (id: string) => void;
        }
      ).forceEvent = (id) => this.force(id);
    }
  }

  // Para pruebas en Studio: empieza una carta ya (reemplaza a la activa de su tipo).
  force(id: string) {
    const card = this.catalog.cards.find((candidate) => candidate.id === id);
    if (!card) {
      return;
    }
    this.stop(card.kind);
    this.begin(makeContext(id, card.kind, DayNight.getDay()));
  }

  // Fases del día --------------------------------------------------------------------------

  private onDawn() {
    this.stop('night');
    this.stop('day');
    Run.clearDayFlags();
    Run.clearNightFlags();
    this.flagsCleared.fire();
    this.pendingNight = undefined;
    const day = DayNight.getDay();
    if (day < Config.DECK_DAY_FROM) {
      this.yesterdayStrong = false;
      this.lastDrawnWasStrong = false;
      return;
    }
    const card = this.draw('day', day);
    if (card) {
      Remotes.EventCard.fireAll({ id: card.id, kind: 'day' });
      this.begin(makeContext(card.id, 'day', day));
    }
  }

  private onDusk() {
    const night = DayNight.getDay();
    const dayCard = this.active.get('day');
    if (dayCard) {
      this.runStep(dayCard, 'dusk');
    }
    if (night < Config.DECK_NIGHT_CARD_FROM) {
      return;
    }
    if (Run.rng('nightcard', night).NextNumber() >= Config.DECK_NIGHT_CARD_CHANCE) {
      return;
    }
    const card = this.draw('night', night);
    if (card) {
      this.pendingNight = makeContext(card.id, 'night', night);
      Remotes.EventCard.fireAll({ id: card.id, kind: 'night' });
    }
  }

  private onNight() {
    this.stop('day');
    const nightCard = this.pendingNight;
    this.pendingNight = undefined;
    if (nightCard) {
      this.begin(nightCard);
    }
  }

  private begin(context: EventContext) {
    this.active.set(context.kind, context);
    Run.setEvent(context.kind, context.id);
    this.runStep(context, 'start');
  }

  private stop(kind: CardKind) {
    const context = this.active.get(kind);
    if (context) {
      this.active.delete(kind);
      this.runStep(context, 'stop');
    }
    Run.setEvent(kind);
  }

  private runStep(context: EventContext, step: 'start' | 'stop' | 'dusk') {
    const event = this.catalog.events[context.id];
    if (!event) {
      warn(`[Deck] Evento no registrado para carta: ${context.id}`);
      return;
    }
    const [ok, problem] = pcall(() => {
      if (step === 'start') {
        event.start(context);
      } else if (step === 'stop') {
        event.stop?.(context);
      } else {
        event.dusk?.(context);
      }
    });
    if (!ok) {
      warn(`[Deck] ${context.id}.${step} falló: ${problem}`);
    }
  }

  // Robar --------------------------------------------------------------------------------

  private weightOf(card: Config.Card, night: number): number {
    const t = math.clamp((night - Config.DECK_LERP_FROM) / Config.DECK_LERP_SPAN, 0, 1);
    let weight = card.early + (card.late - card.early) * t;
    if (this.yesterdayStrong && card.min >= Config.DECK_STRONG_MIN) {
      weight *= 0.5;
    }
    if (card.objects && Run.pityDays() >= Config.DECK_PITY_DAYS) {
      weight *= 2;
    }
    // Final 3 cargado: el visitante aparece más (como la Noche Roja)
    if (card.id === 'Visitante' && final3Loaded()) {
      weight *= Config.FINAL3_RED_WEIGHT;
    }
    return weight;
  }

  private isEligible(card: Config.Card, night: number): boolean {
    if (card.min > night) {
      return false;
    }
    if (card.oncePerRun && this.usedThisRun.has(card.id)) {
      return false;
    }
    const lastDay = this.lastDrawnDay.get(card.id);
    if (lastDay !== undefined && night - lastDay <= card.cooldown) {
      return false;
    }
    if (this.catalog.noConsecutiveStrong && this.lastDrawnWasStrong && card.min >= Config.DECK_STRONG_MIN) {
      return false;
    }
    if (Run.isSurvival() && this.catalog.excludeInSurvival?.(card)) {
      return false;
    }
    const event = this.catalog.events[card.id];
    if (!event) {
      return false;
    }
    if (
      event.eligible &&
      !event.eligible({
        id: card.id,
        kind: card.kind,
        night,
      })
    ) {
      return false;
    }
    return this.weightOf(card, night) > 0;
  }

  private refill(kind: CardKind) {
    const bag = this.bags[kind];
    bag.clear();
    for (const card of this.catalog.cards) {
      if (card.kind === kind) {
        bag.add(card.id);
      }
    }
  }

  // Roba una carta del tipo dado para la noche `night` (siempre la de hoy). undefined si ninguna es elegible.
  private draw(kind: CardKind, night: number): Config.Card | undefined {
    const candidates = this.catalog.cards.filter(
      (card) => card.kind === kind && this.isEligible(card, night),
    );
    if (candidates.size() === 0) {
      return undefined;
    }
    const bag = this.bags[kind];
    let pool = candidates.filter((card) => bag.has(card.id));
    if (pool.size() === 0) {
      this.refill(kind); // se rebaraja (el enfriamiento se respeta igual)
      pool = candidates;
    }

    let total = 0;
    for (const card of pool) {
      total += this.weightOf(card, night);
    }
    let roll = Run.rng(`deck_${kind}`, night).NextNumber() * total;
    let pick = pool[pool.size() - 1];
    for (const card of pool) {
      roll -= this.weightOf(card, night);
      if (roll <= 0) {
        pick = card;
        break;
      }
    }

    bag.delete(pick.id);
    this.lastDrawnDay.set(pick.id, night);
    if (pick.oncePerRun) {
      this.usedThisRun.add(pick.id);
    }
    if (kind === 'day') {
      this.yesterdayStrong = pick.min >= Config.DECK_STRONG_MIN;
    }
    if (this.catalog.noConsecutiveStrong) {
      this.lastDrawnWasStrong = pick.min >= Config.DECK_STRONG_MIN;
    }
    this.drawn.fire(pick.id, kind, night);
    return pick;
  }
}

export const Deck = new EventDeck();
