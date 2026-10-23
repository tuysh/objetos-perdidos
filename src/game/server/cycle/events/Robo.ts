// Robo del hijo (docs/diseno-loop.md, 6.1): al atardecer falta una parte del refugio (Puerta o
// Luces). Está tirada en el campo, marcada con un destello. Traerla antes de la noche es gratis;
// si no, se repara pagando REPAIR_COST de su precio (economy/Shop). El robo en sí está en world/World.

import { TerrainGen } from 'game/server/world/TerrainGen';
import { World } from 'game/server/world/World';
import * as Config from 'game/shared/Config';
import { Remotes } from 'game/shared/Remotes';
import { EventCopy } from 'game/shared/story/EventCopy';
import type { DeckEvent } from './DeckEvent';

const MIN_DISTANCE = 90; // studs desde el centro del refugio hasta donde queda tirada
const MAX_DISTANCE = 160;

let stolenPartId: Config.RefugePartId | undefined;

function stealablePartIds(): Config.RefugePartId[] {
  return Config.EVENT.Robo.parts.filter((partId) => {
    return World.has(partId);
  });
}

export const RoboEvent: DeckEvent = {
  eligible() {
    return stealablePartIds().size() > 0;
  },
  start() {}, // de día no pasa nada: el robo es al atardecer
  dusk(context) {
    const options = stealablePartIds();
    if (options.size() === 0) {
      return;
    }
    const partId = options[context.rng.NextInteger(0, options.size() - 1)];
    const angle = context.rng.NextNumber() * math.pi * 2;
    const distance = context.rng.NextInteger(MIN_DISTANCE, MAX_DISTANCE);
    const x = Config.REFUGE_CENTER.X + math.cos(angle) * distance;
    const z = Config.REFUGE_CENTER.Z + math.sin(angle) * distance;
    if (World.steal(partId, new Vector3(x, TerrainGen.groundAt(x, z), z))) {
      stolenPartId = partId;
      Remotes.Notify.fireAll(
        EventCopy.lines.roboGone(Config.REFUGE_PARTS[partId].name),
      );
    }
  },
  stop() {
    if (
      stolenPartId !== undefined &&
      World.partState(stolenPartId) === 'stolen'
    ) {
      Remotes.Notify.fireAll(
        EventCopy.lines.roboKept(Config.REFUGE_PARTS[stolenPartId].name),
      );
    }
    stolenPartId = undefined;
  },
};
