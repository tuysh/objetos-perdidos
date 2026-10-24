// Ofrenda (docs/modo-dificil.md, sección 9): si se dejan 100 de dinero en la mesa de Sol,
// esa noche el hijo no puede entrar al refugio.
import * as Sfx from 'common/shared/Sfx';
import { cardPrompt } from 'game/server/cycle/events/CardKit';
import type { DeckEvent, EventContext } from 'game/server/cycle/events/DeckEvent';
import { PlayerData } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import { World } from 'game/server/world/World';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { HardEventCopy } from 'game/shared/story/hard/HardEventCopy';

class OfrendaEvent implements DeckEvent {
  private prompt?: ProximityPrompt;
  private promptConn?: RBXScriptConnection;

  start(_context: EventContext) {
    this.cleanup();

    const tablePart = World.solTable?.anchor;
    if (!tablePart) {
      return;
    }

    const prompt = cardPrompt(tablePart, {
      action: HardEventCopy.prompts.ofrenda,
      hold: 0.8,
      distance: 8,
    });
    this.prompt = prompt;
    this.promptConn = prompt.Triggered.Connect((player) => this.offer(player));
  }

  stop() {
    this.cleanup();
  }

  private offer(player: Player) {
    const cost = Config.EVENT.Ofrenda.cost;
    const profile = PlayerData.get(player);
    if (!profile || profile.money < cost) {
      Remotes.Notify.fireClient(player, HardEventCopy.lines.ofrendaFaltaDinero);
      return;
    }

    PlayerData.addMoney(player, -cost);
    Run.nightFlags.noEntry = true;
    if (World.solTable?.anchor) {
      Sfx.at(World.solTable.anchor, 'coin');
    }
    Remotes.Notify.fireAll(HardEventCopy.lines.ofrendaHecha);
    this.cleanup();
  }

  private cleanup() {
    this.promptConn?.Disconnect();
    this.promptConn = undefined;
    if (this.prompt) {
      this.prompt.Destroy();
      this.prompt = undefined;
    }
  }
}

export const Ofrenda = new OfrendaEvent();
