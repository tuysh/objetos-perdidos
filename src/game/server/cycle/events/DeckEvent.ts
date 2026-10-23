// Lo que es una carta del mazo (docs/diseno-loop.md, sección 6). Cada carta es un archivo
// events/<Id>.ts que exporta `<Id>Event`; el registro (./registry) las junta y cycle/Deck las roba.
// Los números de cada carta están en Config.EVENT[id] y sus textos en story/EventCopy.

export interface EventContext {
  id: string; // el de Config.CARDS
  kind: 'day' | 'night';
  night: number; // número de día/noche en que se robó
  rng: Random; // azar propio de la carta con la semilla del día (Run.rng)
}

export interface DeckEvent {
  // Empieza: la de día al amanecer, la de noche al anochecer.
  start(context: EventContext): void;
  // Termina: la de día al anochecer (o con el siguiente amanecer), la de noche al amanecer.
  stop?(context: EventContext): void;
  // Solo las de día: empieza el atardecer.
  dusk?(context: EventContext): void;
  // ¿Puede salir hoy? (sin esto, siempre)
  eligible?(context: Omit<EventContext, 'rng'>): boolean;
}
