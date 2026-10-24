// Cacería al mediodía (docs/modo-dificil.md, sección 9): el hijo sale 60 s a mitad del día.
// Si nadie es atrapado durante la cacería, todos los vivos reciben 150 de dinero.
import { Players } from '@rbxts/services';
import type { Connection } from 'common/shared/Signal';
import { aliveBody } from 'game/server/creatures/PreyKit';
import { DayNight } from 'game/server/cycle/DayNight';
import type { DeckEvent, EventContext } from 'game/server/cycle/events/DeckEvent';
import { HardHunt } from 'game/server/hard/hunt/HardHunt';
import { Death } from 'game/server/run/Death';
import { PlayerData } from 'game/server/run/PlayerData';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { HardEventCopy } from 'game/shared/story/hard/HardEventCopy';

class CazaMediodiaEvent implements DeckEvent {
  private activeThread?: thread;
  private deathConn?: Connection;
  private someoneCaught = false;

  start(_context: EventContext) {
    this.stop();
    this.someoneCaught = false;

    this.activeThread = task.spawn(() => {
      // Espera a que sea el mediodía
      while (DayNight.getPhase() === 'Day' && DayNight.progress() < 0.5) {
        task.wait(1);
      }
      if (DayNight.getPhase() !== 'Day') {
        return;
      }

      Remotes.Notify.fireAll(HardEventCopy.lines.cazaMediodiaStart);
      const duration = Config.EVENT.CazaMediodia.duration;
      HardHunt.daytimeHunt(duration);

      this.deathConn = Death.died.connect(() => {
        this.someoneCaught = true;
      });

      task.wait(duration);
      this.deathConn?.disconnect();
      this.deathConn = undefined;

      if (!this.someoneCaught) {
        const reward = Config.EVENT.CazaMediodia.reward;
        for (const player of Players.GetPlayers()) {
          if (aliveBody(player)) {
            PlayerData.addMoney(player, reward);
          }
        }
        Remotes.Notify.fireAll(HardEventCopy.lines.cazaMediodiaReward(reward));
      } else {
        Remotes.Notify.fireAll(HardEventCopy.lines.cazaMediodiaFail);
      }
    });
  }

  stop() {
    if (this.activeThread) {
      task.cancel(this.activeThread);
      this.activeThread = undefined;
    }
    this.deathConn?.disconnect();
    this.deathConn = undefined;
  }
}

export const CazaMediodia = new CazaMediodiaEvent();
