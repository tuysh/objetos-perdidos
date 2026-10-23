// Lo que esconde el campo cada día (docs/diseno-loop.md, sección 8):
//   · Spots ocultos: COMMON_SPOTS_PER_DAY, con su rareza ya decidida (el detector de nivel 2 la
//     distingue y Eco los olfatea). Nunca salen vacíos.
//   · Puntos brillantes: GLINTS_PER_DAY, se ven de lejos; siempre dan algo y tiran la piedad "de brillo".
// Salen de la semilla del día: el mismo mapa en todos los servidores. Los eventos agregan brillos después.
import * as Config from 'game/shared/Config';
import {
  flatDistance,
  glintFolder,
  groundPoint,
  randomFieldPoint,
} from './Field';

export type FoundTier = 'common' | 'uncommon' | 'rare';

interface Spot {
  position: Vector3; // en Y = 0: se comparan en el plano
  consumed: boolean;
}

export interface HiddenSpot extends Spot {
  tier: FoundTier;
}

export interface Glint extends Spot {
  part: Part;
}

// La rareza de un spot oculto: la tabla del hoyo sin "nada".
function hiddenSpotTier(rng: Random): FoundTier {
  const odds = Config.DIG_TABLE;
  const roll = rng.NextNumber() * (odds.common + odds.uncommon + odds.rare);
  if (roll < odds.common) {
    return 'common';
  }
  return roll < odds.common + odds.uncommon ? 'uncommon' : 'rare';
}

function nearestUnconsumed<T extends Spot>(
  spots: T[],
  position: Vector3,
  within: number,
): T | undefined {
  let best: T | undefined;
  let bestDistance = within;
  for (const spot of spots) {
    if (spot.consumed) {
      continue;
    }
    const distance = flatDistance(spot.position, position);
    if (distance <= bestDistance) {
      best = spot;
      bestDistance = distance;
    }
  }
  return best;
}

// El destello de partículas y la lucecita de un punto brillante.
function makeGlintPart(position: Vector3): Part {
  const part = new Instance('Part');
  part.Name = 'Glint';
  part.Anchored = true;
  part.CanCollide = false;
  part.CanQuery = false;
  part.Transparency = 1;
  part.Size = new Vector3(2, 0.2, 2);
  part.Position = groundPoint(position.X, position.Z).add(
    new Vector3(0, 0.5, 0),
  );
  const sparkle = new Instance('ParticleEmitter');
  sparkle.Color = new ColorSequence(
    Color3.fromRGB(255, 240, 160),
    Color3.fromRGB(255, 180, 220),
  );
  sparkle.LightEmission = 1;
  sparkle.Size = new NumberSequence(0.7, 0);
  sparkle.Lifetime = new NumberRange(0.8, 1.4);
  sparkle.Rate = 10;
  sparkle.Speed = new NumberRange(1, 3);
  sparkle.SpreadAngle = new Vector2(25, 25);
  sparkle.Parent = part;
  const light = new Instance('PointLight');
  light.Color = Color3.fromRGB(255, 230, 170);
  light.Range = 8;
  light.Brightness = 1;
  light.Parent = part;
  part.Parent = glintFolder;
  return part;
}

export class DaySpots {
  readonly hidden: HiddenSpot[] = [];
  readonly glints: Glint[] = [];

  // Los del día nuevo. Las partes de ayer ya se borraron al vaciar glintFolder (Digging, al amanecer).
  regenerate(rng: Random) {
    this.hidden.clear();
    this.glints.clear();
    for (let i = 0; i < Config.COMMON_SPOTS_PER_DAY; i++) {
      const position = randomFieldPoint(rng);
      this.hidden.push({
        position,
        tier: hiddenSpotTier(rng),
        consumed: false,
      });
    }
    for (let i = 0; i < Config.GLINTS_PER_DAY; i++) {
      this.addGlint(randomFieldPoint(rng));
    }
  }

  addGlint(position: Vector3) {
    this.glints.push({
      position,
      part: makeGlintPart(position),
      consumed: false,
    });
  }

  consumeGlint(glint: Glint) {
    glint.consumed = true;
    glint.part.Destroy();
  }

  nearestHidden(position: Vector3, within: number): HiddenSpot | undefined {
    return nearestUnconsumed(this.hidden, position, within);
  }

  nearestGlint(position: Vector3, within: number): Glint | undefined {
    return nearestUnconsumed(this.glints, position, within);
  }
}
