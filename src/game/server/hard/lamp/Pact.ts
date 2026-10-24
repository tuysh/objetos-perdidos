// El Pacto de la Lámpara (docs/modo-dificil.md, sección 7):
// En las noches 18 y 19, se ofrece al grupo 300 monedas inmediatas a cambio
// de que la lámpara esté completamente muerta durante esa noche.
import { Players } from '@rbxts/services';
import { DayNight } from 'game/server/cycle/DayNight';
import { PlayerData } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import { Vote, type VoteOption } from 'game/server/run/Vote';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { HardStory } from 'game/shared/story/hard/HardStory';
import { Lamp } from './Lamp';

class PactSystem {
  private started = false;
  private accepted = false;
  private askedNight?: number;

  start() {
    if (this.started) {
      return;
    }
    this.started = true;
    DayNight.duskStarted.connect(() => this.onDusk());
    Run.restarted.connect(() => this.reset());
  }

  isAccepted(): boolean {
    return this.accepted;
  }

  private onDusk() {
    if (!Run.isHard() || Run.hasMod('SinLampara') || this.accepted) {
      return;
    }
    const day = DayNight.getDay();
    if ((day === 18 || day === 19) && this.askedNight !== day) {
      this.askedNight = day;
      const options: VoteOption[] = [
        { id: 'accept', label: HardStory.pactAccept },
        { id: 'reject', label: HardStory.pactReject },
      ];
      Vote.ask(HardStory.pactQuestion, options, undefined, 'reject', (choice) => this.onVoteFinished(choice));
    }
  }

  private onVoteFinished(choice: string) {
    if (choice === 'accept') {
      this.accepted = true;
      for (const player of Players.GetPlayers()) {
        PlayerData.addMoney(player, Config.HardMode.PACT_MONEY);
      }
      Lamp.forceDead();
      Remotes.Notify.fireAll(HardStory.pactAcceptedNotice);
    }
  }

  private reset() {
    this.accepted = false;
    this.askedNight = undefined;
  }
}

export const Pact = new PactSystem();
