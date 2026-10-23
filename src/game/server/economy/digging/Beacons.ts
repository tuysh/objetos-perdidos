// Los destellos (docs/diseno-loop.md, secciones 5 y 7): de noche, cada beaconStats(noche).interval
// segundos cada jugador ve una luz hacia el lugar del objeto perdido, girada al azar hasta `err`
// grados alrededor de él. El error baja con las condiciones de la noche, la piedad, la Alcantarilla
// y la Verdad. El Ojo de la Luna da destellos dobles; la Noche de Ecos agrega destellos falsos.
// Los dibuja client/Beacons.
import { Players } from '@rbxts/services';
import { DayNight } from 'game/server/cycle/DayNight';
import { Nights } from 'game/server/cycle/Nights';
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { SystemLines as Lines } from 'game/shared/story/SystemLines';
import { readPlayer } from 'game/shared/WorldState';
import { groundPoint, isNight, livingRoot, randomFieldPoint } from './Field';
import type { LostSpot } from './LostSpot';

const FIRST_FLASH_DELAY = 4; // segundos después de que oscurece
const MAP_EDGE = 5; // un destello nunca cae más afuera del campo que esto

export interface FlashOptions {
  perfect?: boolean; // sin error (la Llamada, el Cartero)
  fake?: boolean; // a cualquier lado (Noche de Ecos)
}

// El lugar real visto desde `from`, girado `errorDegrees` al azar a un lado u otro.
function aimedAt(
  from: Vector3,
  target: Vector3,
  errorDegrees: number,
): Vector3 {
  const offset = new Vector3(target.X - from.X, 0, target.Z - from.Z);
  const angle = math.rad((math.random() * 2 - 1) * errorDegrees);
  const rotated = CFrame.Angles(0, angle, 0).VectorToWorldSpace(offset);
  const half = Config.MAP_SIZE / 2 - MAP_EDGE;
  const x = math.clamp(from.X + rotated.X, -half, half);
  const z = math.clamp(from.Z + rotated.Z, -half, half);
  return groundPoint(x, z);
}

export class Beacons {
  constructor(private readonly lostSpot: LostSpot) {}

  // Error (grados) de los destellos de este jugador ahora.
  errorFor(player: Player): number {
    let degrees = Config.beaconStats(DayNight.getDay()).err;
    degrees -= Config.CONDITION_ERR_REDUCTION * Nights.conditions().size();
    degrees -= Config.PITY_FLASH_ERR_PER_DAY * Run.pityDays();
    degrees -= Run.nightFlags.beaconErrorBonus?.get(player.UserId) ?? 0; // escapó de la Alcantarilla
    if (Run.isTruth()) {
      degrees *= Config.TRUTH_BEACON_ERR_MULT;
    }
    return math.max(0, degrees);
  }

  flash(player: Player, options: FlashOptions = {}) {
    const root = livingRoot(player);
    if (!root) {
      return;
    }
    const target = this.lostSpot.position();
    let position: Vector3;
    if (options.fake) {
      const point = randomFieldPoint();
      position = groundPoint(point.X, point.Z);
    } else if (target) {
      position = aimedAt(
        root.Position,
        target,
        options.perfect ? 0 : this.errorFor(player),
      );
    } else {
      return; // no queda nada por encontrar
    }
    Remotes.Beacon.fireClient(player, position, {
      bright: !options.fake,
      long: Nights.has('Ciega'),
      sound: Nights.has('Silenciosa'),
    });
  }

  // Los destellos de una noche, hasta que amanece. Corre en su propio hilo.
  runNight() {
    const night = DayNight.getDay();
    const stillThisNight = () => {
      return isNight() && DayNight.getDay() === night;
    };
    let realFlashes = 0;
    task.wait(FIRST_FLASH_DELAY);
    while (stillThisNight()) {
      const { interval } = Config.beaconStats(night);
      for (const player of Players.GetPlayers()) {
        this.flash(player);
        if (readPlayer(player, 'OjoLuna') === true) {
          task.delay(interval / 2, () => {
            if (stillThisNight()) {
              this.flash(player);
            }
          });
        }
      }
      realFlashes += 1;
      if (Nights.has('Ecos') && realFlashes % 2 === 0) {
        task.delay(interval / 3, () => {
          for (const player of Players.GetPlayers()) {
            this.flash(player, {
              fake: true,
            });
          }
        });
      }
      Remotes.Notify.fireAll(Lines.beacon);
      task.wait(interval);
    }
  }
}
