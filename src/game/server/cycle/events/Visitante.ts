// Visitante de la manta (docs/diseno-loop.md, 6.1, carta de noche): algo toca la puerta del refugio
// y el grupo vota si abre. Adentro solloza junto a la mesa. Al amanecer ya no está.
// Creerle, sus peticiones y el Final 3 están en npcs/Visitor.

import { DayNight } from 'game/server/cycle/DayNight';
import { Visitor } from 'game/server/npcs/Visitor';
import { Vote } from 'game/server/run/Vote';
import * as Config from 'game/shared/Config';
import { EventCopy } from 'game/shared/story/EventCopy';
import type { DeckEvent } from './DeckEvent';

const DOOR_OFFSET = new Vector3(11, 0, 9); // la puerta del refugio, desde su centro (desempate del voto)

export const VisitanteEvent: DeckEvent = {
  start() {
    const vote = EventCopy.votes.visitorKnock;
    Vote.ask(
      vote.question,
      vote.options,
      Config.REFUGE_CENTER.add(DOOR_OFFSET),
      'yes',
      (choice) => {
        // Si el voto terminó ya de día, nadie entra
        if (choice === 'yes' && DayNight.getPhase() === 'Night') {
          Visitor.spawn();
        }
      },
    );
  },
  stop() {
    Visitor.despawn();
  },
};
