// El detector (mejora "Detector", docs/diseno-loop.md, sección 8): cada medio segundo le dice a cada
// jugador qué tan cerca está de algo escondido (spots ocultos, brillos y el lugar del destello).
// Pita a DETECTOR_RANGE[nivel]; desde el nivel 2 también dice la rareza de lo más cercano. No
// funciona en el refugio ni el día de la Estática. Lo muestra client/Hud.
import { Players } from '@rbxts/services';
import { PlayerData } from 'game/server/run/PlayerData';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { type DetectorReading, Remotes } from 'game/shared/Remotes';
import type { DaySpots } from './DaySpots';
import { flatDistance, livingRoot } from './Field';
import type { LostSpot } from './LostSpot';

type DetectedTier = NonNullable<DetectorReading['tier']>;

const TICK_SECONDS = 0.5;
const TIER_RANK: Record<DetectedTier, number> = {
  common: 1,
  uncommon: 2,
  rare: 3,
  lost: 4,
};
const BETTER_TIER_SLACK = 6; // algo más valioso gana aunque esté hasta 6 studs más lejos

export class Detector {
  private readonly lastIntensity = new Map<Player, number>();

  constructor(
    private readonly spots: DaySpots,
    private readonly lostSpot: LostSpot,
  ) {}

  start() {
    task.spawn(() => {
      while (true) {
        task.wait(TICK_SECONDS);
        for (const player of Players.GetPlayers()) {
          this.tick(player);
        }
      }
    });
  }

  forget(player: Player) {
    this.lastIntensity.delete(player);
  }

  private tick(player: Player) {
    const reading = this.read(player);
    // Se manda mientras marque algo, y una vez más en 0 para que el HUD se apague
    if (reading.intensity > 0 || (this.lastIntensity.get(player) ?? 0) > 0) {
      Remotes.Detector.fireClient(player, reading);
    }
    this.lastIntensity.set(player, reading.intensity);
  }

  private read(player: Player): DetectorReading {
    const root = livingRoot(player);
    const level = PlayerData.level(player, 'Detector');
    if (
      level < 1 ||
      !root ||
      Config.isInRefuge(root.Position) ||
      Run.dayFlags.detectorSilenced
    ) {
      return {
        intensity: 0,
      };
    }
    const range = Config.DETECTOR_RANGE[level];
    let best = range;
    let tier: DetectedTier | undefined;
    const consider = (position: Vector3, candidate: DetectedTier) => {
      const distance = flatDistance(position, root.Position);
      const isBetterTier =
        tier !== undefined && TIER_RANK[candidate] > TIER_RANK[tier];
      if (
        distance < best ||
        (distance < range &&
          isBetterTier &&
          distance < best + BETTER_TIER_SLACK)
      ) {
        best = math.min(best, distance);
        tier = candidate;
      }
    };
    for (const spot of this.spots.hidden) {
      if (!spot.consumed) {
        consider(spot.position, spot.tier);
      }
    }
    for (const glint of this.spots.glints) {
      if (!glint.consumed) {
        consider(glint.position, 'common');
      }
    }
    if (this.lostSpot.current) {
      consider(this.lostSpot.current, 'lost');
    }
    return {
      intensity: math.clamp(1 - best / range, 0, 1),
      tier: level >= 2 ? tier : undefined, // desde el nivel 2 distingue rareza
    };
  }
}
