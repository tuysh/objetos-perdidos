// Objetos tirados en la superficie (docs/diseno-loop.md, sección 8): LOOSE_ITEMS_PER_DAY al
// amanecer, NIGHT_LOOSE_ITEMS más al anochecer, los que agregan los eventos (Lluvia) y los huesos
// del Nido. Se recogen con su prompt o los trae Eco (creatures/Companion). Su precio queda en
// atributos del modelo; el cliente los encuentra por el atributo Loose (Lámpara nivel 3).
import { Collection } from 'common/server/Collection';
import * as Sfx from 'common/shared/Sfx';
import { PlayerData } from 'game/server/run/PlayerData';
import * as ItemsLook from 'game/shared/appearances/Items';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { SystemLines as Lines } from 'game/shared/story/SystemLines';
import {
  flatDistance,
  glintFolder,
  groundPoint,
  withNightPrice,
} from './Field';

const PICK_COLLECTIBLE_CHANCE = 0.05;

// Su modelo low-poly y una caja invisible con el prompt. `itemId` fija el objeto (con el precio de su rareza).
export function makeLoose(
  position: Vector3,
  tier: Config.ItemTier = 'loose',
  itemId?: string,
): Model {
  const item = Config.rollItem(tier);
  const fixed = itemId !== undefined ? Config.getItem(itemId) : undefined;
  if (fixed) {
    item.id = fixed.id;
    item.name = fixed.name;
  }
  const at = groundPoint(position.X, position.Z);
  const model = ItemsLook.build(
    item.id,
    new CFrame(at).mul(CFrame.Angles(0, math.random() * 6, 0)),
    1.6,
  );
  model.Name = 'Loose';
  model.SetAttribute('Loose', true);
  const hitbox = new Instance('Part');
  hitbox.Name = 'Hitbox';
  hitbox.Anchored = true;
  hitbox.CanCollide = false;
  hitbox.Transparency = 1;
  hitbox.Size = new Vector3(2, 2, 2);
  hitbox.Position = at.add(new Vector3(0, 1, 0));
  hitbox.Parent = model;
  model.PrimaryPart = hitbox;
  const sparkle = new Instance('ParticleEmitter'); // un brillito para encontrarlo entre el pasto
  sparkle.Color = new ColorSequence(Color3.fromRGB(255, 236, 246));
  sparkle.LightEmission = 1;
  sparkle.Size = new NumberSequence(0.3, 0);
  sparkle.Lifetime = new NumberRange(0.6, 1);
  sparkle.Rate = 2;
  sparkle.Speed = new NumberRange(0.5, 1);
  sparkle.Parent = hitbox;
  const prompt = new Instance('ProximityPrompt');
  prompt.ActionText = Lines.dig.pick;
  prompt.ObjectText = item.name;
  prompt.HoldDuration = 0.3;
  prompt.MaxActivationDistance = 8;
  prompt.RequiresLineOfSight = false;
  prompt.Parent = hitbox;
  prompt.Triggered.Connect((player) => {
    return pickLoose(player, model);
  });
  model.SetAttribute('ItemId', item.id);
  model.SetAttribute('ItemValue', item.value);
  model.SetAttribute('ItemTier', item.tier);
  model.Parent = glintFolder;
  return model;
}

// Lo recoge el jugador (o Eco por él). true si entró en la bolsa.
export function pickLoose(player: Player, model: Model): boolean {
  if (!model.Parent) {
    return false; // ya lo levantó otro
  }
  const definition = Config.getItem(model.GetAttribute('ItemId') as string);
  if (!definition) {
    return false;
  }
  const tier =
    (model.GetAttribute('ItemTier') as Config.ItemTier | undefined) ?? 'loose';
  const item = withNightPrice({
    id: definition.id,
    name: definition.name,
    value: (model.GetAttribute('ItemValue') as number | undefined) ?? 5,
    tier,
  });
  if (!PlayerData.addToBag(player, item)) {
    Remotes.DigResult.fireClient(player, {
      kind: 'bagfull',
    });
    return false;
  }
  Sfx.at(model.GetPivot().Position, 'item.pick', {
    volume: 0.7,
    maxDistance: 50,
  });
  model.Destroy();
  Remotes.DigResult.fireClient(player, {
    kind: 'common',
    name: item.name,
    value: item.value,
    tier,
  });
  Collection.rollCollectible(player, PICK_COLLECTIBLE_CHANCE);
  return true;
}

// El suelto más cercano a `position` dentro de `range` (para que Eco lo traiga).
export function nearestLoose(
  position: Vector3,
  range: number,
): Model | undefined {
  let best: Model | undefined;
  let bestDistance = range;
  for (const child of glintFolder.GetChildren()) {
    if (
      !child.IsA('Model') ||
      child.GetAttribute('Loose') !== true ||
      !child.PrimaryPart
    ) {
      continue;
    }
    const distance = flatDistance(child.PrimaryPart.Position, position);
    if (distance < bestDistance) {
      best = child;
      bestDistance = distance;
    }
  }
  return best;
}
