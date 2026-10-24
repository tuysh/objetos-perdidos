// Comando de ladrido para Eco en el modo difícil (tools/):
// De noche, el jugador puede ordenar a Eco correr hacia una posición y ladrar (cooldown 60 s).
// El ladrido emite ruido 50 y registra un señuelo de 8 s para distraer al cazador.
// Registra Learning.noteDecoy('bark') (3 usos en una noche activan 'Ya no cree en el ladrido').
import { Companion } from 'game/server/creatures/Companion';
import { DayNight } from 'game/server/cycle/DayNight';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { Learning } from '../heat/Learning';
import { Noise } from '../Noise';
import { Lures } from './Lures';

const H = Config.HardMode;
const HALF_MAP = Config.MAP_SIZE / 2;

class EcoBarkSystem {
  private lastBark = new Map<Player, number>();

  start() {
    Companion.barkHandler = (player, target) => this.bark(player, target);
    Run.restarted.connect(() => this.lastBark.clear());
  }

  bark(player: Player, target: Vector3) {
    if (!Run.isHard()) {
      return;
    }
    // Solo de noche
    if (DayNight.getPhase() !== 'Night') {
      return;
    }
    // Coordenadas finitas y dentro del mapa
    if (
      target.X !== target.X ||
      target.Y !== target.Y ||
      target.Z !== target.Z ||
      math.abs(target.X) > HALF_MAP ||
      math.abs(target.Z) > HALF_MAP
    ) {
      return;
    }

    // Cooldown de 60 s
    const now = os.clock();
    const last = this.lastBark.get(player) ?? 0;
    if (now - last < H.ECO_BARK_COOLDOWN) {
      const waitTime = math.ceil(H.ECO_BARK_COOLDOWN - (now - last));
      Remotes.Notify.fireClient(player, `Eco descansa (${waitTime} s).`);
      return;
    }

    const eco = Companion.getEco(player);
    if (!eco || eco.isDead() || !eco.hasBody()) {
      return;
    }

    this.lastBark.set(player, now);

    // Eco corre hacia la posición a 18 studs/s y ladra al llegar o a los 3 s
    eco.commandBark(target, () => {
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
