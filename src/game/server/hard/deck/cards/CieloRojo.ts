// Cielo rojo (docs/modo-dificil.md, sección 9): el hijo va 10 % más rápido y no hay
// respiros ni pérdida de rastro. Todo el mapa se ilumina. Al día siguiente, venta x1.5.
import type { Connection } from 'common/shared/Signal';
import { Deck } from 'game/server/cycle/Deck';
import type { DeckEvent, EventContext } from 'game/server/cycle/events/DeckEvent';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { HardEventCopy } from 'game/shared/story/hard/HardEventCopy';
import { writeWorld } from 'game/shared/WorldState';

class CieloRojoEvent implements DeckEvent {
  private flagsConn?: Connection;

  constructor() {
    Run.restarted.connect(() => {
      this.flagsConn?.disconnect();
      this.flagsConn = undefined;
    });
  }

  start(_context: EventContext) {
    this.flagsConn?.disconnect();

    Run.nightFlags.noBreathers = true;
    Run.nightFlags.sonFast = Config.EVENT.CieloRojo.sonSpeedMult;
    writeWorld('RedSky', true);

    this.flagsConn = Deck.flagsCleared.connect(() => {
      this.flagsConn?.disconnect();
      this.flagsConn = undefined;
      Run.dayFlags.sellMult = Config.EVENT.CieloRojo.sellTomorrow;
      Remotes.Notify.fireAll(HardEventCopy.lines.cieloRojoReward);
    });

    Remotes.Notify.fireAll(HardEventCopy.lines.cieloRojo);
  }

  stop() {
    writeWorld('RedSky', false);
  }
}

export const CieloRojo = new CieloRojoEvent();
