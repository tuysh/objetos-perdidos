// Llamada de las 3:17 (docs/diseno-loop.md, 6.2, carta de noche): a las 3:17 suena el teléfono del
// refugio. Una operadora: «911, ¿cuál es su emergencia?». El grupo vota:
//   quedarse en la línea sin hablar → un destello perfecto para todos, pero el hijo irrumpe en el
//     refugio EVENT.Llamada.breach s · Verdad +15
//   colgar → nada · Víctima +10 (y cumple la petición "HangUp" del visitante)
// Fragmento "la_llamada" en cualquier caso.
import { Players } from '@rbxts/services';
import * as Sfx from 'common/shared/Sfx';
import type { Connection } from 'common/shared/Signal';
import { Creature } from 'game/server/creatures/Creature';
import { DayNight } from 'game/server/cycle/DayNight';
import { Digging } from 'game/server/economy/Digging';
import { Visitor } from 'game/server/npcs/Visitor';
import { Run } from 'game/server/run/Run';
import { Vote } from 'game/server/run/Vote';
import { World } from 'game/server/world/World';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { EventCopy } from 'game/shared/story/EventCopy';
import type { DeckEvent } from './DeckEvent';

const TRUTH_STAY = 15;
const VICTIM_HANG_UP = 10;

class PhoneCallCard implements DeckEvent {
  private callConnection?: Connection;
  private ringing?: Sound;

  start() {
    this.callConnection = DayNight.callTime.connect(() => {
      this.stopListening();
      this.ring();
    });
  }

  stop() {
    this.stopListening();
    this.stopRinging();
  }

  private ring() {
    const phone = World.phone();
    if (phone) {
      this.ringing = Sfx.loop('phone.ring', phone, {
        volume: 1.4,
        minDistance: 10,
        maxDistance: 160,
      });
    }
    Remotes.Notify.fireAll(EventCopy.lines.phoneRing);
    const vote = EventCopy.votes.phone;
    Vote.ask(vote.question, vote.options, phone?.Position, 'hang', (choice) => {
      return this.answer(choice);
    });
  }

  private answer(choice: string) {
    this.stopRinging();
    Run.fragment('la_llamada');
    if (choice === 'stay') {
      Remotes.Notify.fireAll(EventCopy.lines.phoneStay);
      Run.addMeter(TRUTH_STAY);
      for (const player of Players.GetPlayers()) {
        Digging.flash(player, {
          perfect: true,
        });
      }
      Remotes.Notify.fireAll(EventCopy.lines.phoneComing);
      Creature.breach(Config.EVENT.Llamada.breach);
    } else {
      Remotes.Notify.fireAll(EventCopy.lines.phoneHang);
      Run.addMeter(-VICTIM_HANG_UP);
      for (const player of Players.GetPlayers()) {
        Visitor.fulfill(player, 'HangUp');
      }
    }
  }

  private stopListening() {
    this.callConnection?.disconnect();
    this.callConnection = undefined;
  }

  private stopRinging() {
    this.ringing?.Destroy();
    this.ringing = undefined;
  }
}

export const LlamadaEvent = new PhoneCallCard();
