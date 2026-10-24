// 90 s sin acción fuera del refugio: esa partida no entra a las tablas (docs/modo-dificil.md, sección 12).
import { Players, RunService } from '@rbxts/services';
import { Digging } from 'game/server/economy/Digging';
import { livingRoot } from 'game/server/economy/digging/Field';
import { Shop } from 'game/server/economy/Shop';
import { Dialogue } from 'game/server/npcs/Dialogue';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { HardStory } from 'game/shared/story/hard/HardStory';
import { Noise } from '../Noise';
import { Presence } from '../Presence';

const H = Config.HardMode;
const TICK = 1;

class AfkWatchSystem {
  private started = false;
  private readonly told = new Set<Player>();
  private readonly lastPos = new Map<Player, Vector3>();

  start() {
    if (this.started) {
      return;
    }
    this.started = true;
    Digging.dug.connect((player) => Presence.noteAction(player));
    Shop.bought.connect((player) => Presence.noteAction(player));
    Shop.sold.connect((player) => Presence.noteAction(player));
    Dialogue.acted.connect((player) => Presence.noteAction(player));
    Noise.fired.connect((event) => {
      if (event.source) {
        Presence.noteAction(event.source);
      }
    });
    Players.PlayerRemoving.Connect((player) => {
      this.told.delete(player);
      this.lastPos.delete(player);
    });
    Run.restarted.connect(() => {
      this.told.clear();
      this.lastPos.clear();
    });
    task.spawn(() => this.loop());
    if (RunService.IsStudio()) {
      const globals = _G as unknown as { hardAfk?: () => void };
      globals.hardAfk = () => {
        for (const player of Players.GetPlayers()) {
          print(`[Afk] ${player.Name} quieto ${math.floor(Presence.actionAge(player))} s`);
        }
      };
    }
  }

  private loop() {
    while (true) {
      task.wait(TICK);
      if (!Run.isHard()) {
        continue;
      }
      for (const player of Players.GetPlayers()) {
        this.watch(player);
      }
    }
  }

  private watch(player: Player) {
    const root = livingRoot(player);
    if (!root) {
      return;
    }
    const position = root.Position;
    const previous = this.lastPos.get(player);
    this.lastPos.set(player, position);
    if (Config.isInRefuge(position)) {
      Presence.noteAction(player);
      return;
    }
    if (previous !== undefined) {
      const moved = new Vector3(position.X - previous.X, 0, position.Z - previous.Z).Magnitude;
      if (moved > H.AFK_MOVE_STUDS) {
        Presence.noteAction(player);
      }
    }
    if (this.told.has(player) || !Run.isValid(player)) {
      return;
    }
    if (Presence.actionAge(player) < H.AFK_TIME) {
      return;
    }
    this.told.add(player);
    Run.markInvalid(player);
    Remotes.Notify.fireClient(player, HardStory.afk);
  }
}

export const AfkWatch = new AfkWatchSystem();
