// Rastro de olor del modo difícil (docs/modo-dificil.md, sección 8, Noche 7+).
// Si un jugador lleva la bolsa a más de la mitad (50 %) fuera del refugio durante la noche,
// va dejando puntos de rastro cada 2 s que duran 20 s.
// El hijo los usa como pista prioritaria de acecho y búsqueda. Vender limpia el rastro.
import { Players } from '@rbxts/services';
import { flat } from 'game/server/creatures/PreyKit';
import { DayNight } from 'game/server/cycle/DayNight';
import { Shop } from 'game/server/economy/Shop';
import { PlayerData } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { Escalation } from './Escalation';
import { Variants } from './Variants';

const H = Config.HardMode;

interface ScentPoint {
  player: Player;
  position: Vector3;
  timestamp: number;
}

class ScentSystem {
  private started = false;
  private points: ScentPoint[] = [];

  start() {
    if (this.started) {
      return;
    }
    this.started = true;

    Shop.sold.connect((player) => this.clear(player));
    Players.PlayerRemoving.Connect((player) => this.clear(player));
    DayNight.dayStarted.connect(() => this.reset());
    Run.restarted.connect(() => this.reset());

    task.spawn(() => this.sampleLoop());
  }

  // Elimina todo rastro dejado por un jugador (al vender o desconectarse).
  clear(player: Player) {
    this.points = this.points.filter((point) => point.player !== player);
  }

  // Devuelve el punto de rastro más fresco que esté a su alcance de detección (maxDistance).
  nearest(from: Vector3, maxDistance: number): Vector3 | undefined {
    const now = os.clock();
    let newestPoint: ScentPoint | undefined;

    for (const point of this.points) {
      if (now - point.timestamp <= H.SCENT_FOLLOW_TIME) {
        const distance = flat(point.position).sub(flat(from)).Magnitude;
        if (distance <= maxDistance) {
          if (!newestPoint || point.timestamp > newestPoint.timestamp) {
            newestPoint = point;
          }
        }
      }
    }

    return newestPoint ? newestPoint.position : undefined;
  }

  private reset() {
    this.points = [];
  }

  private sampleLoop() {
    while (true) {
      task.wait(H.SCENT_SAMPLE_INTERVAL);
      if (Run.mode() !== 'hard') {
        continue;
      }
      if (DayNight.getPhase() !== 'Night') {
        continue;
      }
      const night = DayNight.getDay();
      if (!Escalation.active('scent', night)) {
        continue;
      }

      const now = os.clock();
      // Purga puntos viejos
      this.points = this.points.filter((point) => now - point.timestamp <= H.SCENT_FOLLOW_TIME);

      for (const player of Players.GetPlayers()) {
        const character = player.Character;
        const root = character?.FindFirstChild('HumanoidRootPart') as BasePart | undefined;
        const humanoid = character?.FindFirstChildOfClass('Humanoid');
        if (!character || !root || !humanoid || humanoid.Health <= 0) {
          continue;
        }
        if (Config.isInRefuge(root.Position)) {
          continue;
        }

        const profile = PlayerData.get(player);
        if (!profile) {
          continue;
        }

        const isTracker = Variants.activeVariant() === 'tracker';
        const bagCap = PlayerData.bagCap(player);
        const leavesScent = isTracker
          ? profile.bag.size() >= 1
          : profile.bag.size() > bagCap * H.SCENT_BAG_FRACTION;
        if (leavesScent) {
          this.points.push({
            player,
            position: root.Position,
            timestamp: now,
          });
        }
      }
    }
  }
}

export const Scent = new ScentSystem();
