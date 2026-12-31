// Una orden por jugador cada 60 s. Solo al completarla se crea el señuelo (modo difícil, §6).
import { Players } from '@rbxts/services';
import { Companion } from 'game/server/creatures/Companion';
import { DayNight } from 'game/server/cycle/DayNight';
import { livingRoot } from 'game/server/economy/digging/Field';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { HardStory } from 'game/shared/story/hard/HardStory';
import { Learning } from '../heat/Learning';
import { Noise } from '../Noise';
import { Lures } from './Lures';

const H = Config.HardMode;
const HALF_MAP = Config.MAP_SIZE / 2;

function available(player: Player) {
  if (!Run.isHard() || Run.hasMod('SinEco') || DayNight.getPhase() !== 'Night') return undefined;
  if (player.Parent !== Players || !livingRoot(player)) return undefined;
  const eco = Companion.getEco(player);
  return eco?.canBark() ? eco : undefined;
}

class EcoBarkSystem {
  private readonly lastBark = new Map<Player, { at: number }>();

  start() {
    Companion.barkHandler = (player, target) => this.bark(player, target);
    Run.restarted.connect(() => this.lastBark.clear());
    Players.PlayerRemoving.Connect((player) => this.lastBark.delete(player));
  }

  private bark(player: Player, target: Vector3) {
    // La comparación positiva también descarta NaN e infinitos.
    if (!(math.abs(target.X) <= HALF_MAP && math.abs(target.Y) <= HALF_MAP && math.abs(target.Z) <= HALF_MAP))
      return;
    const eco = available(player);
    if (!eco) return;

    const now = os.clock();
    const last = this.lastBark.get(player);
    if (last && now - last.at < H.ECO_BARK_COOLDOWN) {
      const seconds = math.ceil(H.ECO_BARK_COOLDOWN - (now - last.at));
      Remotes.Notify.fireClient(player, HardStory.barkRest(seconds));
      return;
    }

    const order = { at: now };
    const actor = player.Character;
    const night = DayNight.getDay();
    this.lastBark.set(player, order);
    eco.commandBark(target, () => {
      if (this.lastBark.get(player) !== order || DayNight.getDay() !== night) return;
      if (player.Character !== actor || available(player) !== eco) return;
      Noise.emit(target, 50, 'bark', player, 'bark');
      Lures.add({
        position: target,
        kind: 'bark',
        until: os.clock() + H.DECOY_LURE_TIME,
        radius: 50,
        owner: player,
      });
      Learning.noteDecoy('bark');
    });
  }
}

export const EcoBark = new EcoBarkSystem();
