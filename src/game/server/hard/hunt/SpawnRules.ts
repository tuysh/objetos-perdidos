// Dónde puede aparecer un hijo del modo difícil (docs/modo-dificil.md, sección 13): en el borde
// del mapa, nunca a menos de SPAWN_MIN_PLAYER_DIST de un jugador ni a su espalda sin que lo vea.
// Sin punto válido devuelve undefined: quien llama reintenta (no hay punto de respaldo).
import { Players, Workspace } from '@rbxts/services';
import { edgePosition } from 'game/server/creatures/Edge';
import { aliveBody, flat } from 'game/server/creatures/PreyKit';
import { TerrainGen } from 'game/server/world/TerrainGen';
import * as Config from 'game/shared/Config';

const H = Config.HardMode;
const EYE_HEIGHT = 4;

// ¿Algún jugador vivo lo rechaza? (muy cerca, o a su espalda cercana y fuera de su vista)
function rejectedBy(point: Vector3): boolean {
  for (const player of Players.GetPlayers()) {
    const body = aliveBody(player);
    if (!body) {
      continue;
    }
    const toPoint = flat(point).sub(flat(body.root.Position));
    if (toPoint.Magnitude < H.SPAWN_MIN_PLAYER_DIST) {
      return true;
    }
    if (toPoint.Magnitude >= H.SPAWN_BACK_SAFE_DIST) {
      continue;
    }
    const look = flat(body.root.CFrame.LookVector);
    const behind = look.Magnitude > 0.1 && look.Unit.Dot(toPoint.Unit) < H.SPAWN_BEHIND_DOT;
    if (behind && !canSee(body.character, body.root.Position, point)) {
      return true;
    }
  }
  return false;
}

// Línea de vista desde la cabeza del jugador al punto (solo la tapa el mundo).
function canSee(character: Model, from: Vector3, point: Vector3): boolean {
  const params = new RaycastParams();
  params.FilterType = Enum.RaycastFilterType.Exclude;
  params.FilterDescendantsInstances = [character];
  const eye = from.add(new Vector3(0, EYE_HEIGHT, 0));
  const target = point.add(new Vector3(0, EYE_HEIGHT, 0));
  return Workspace.Raycast(eye, target.sub(eye), params) === undefined;
}

// Un punto del borde, ya sobre el suelo, que ningún jugador rechaza; undefined si no hay.
export function pick(): Vector3 | undefined {
  for (let attempt = 0; attempt < H.SPAWN_ATTEMPTS; attempt++) {
    const edge = edgePosition();
    if (!rejectedBy(edge)) {
      return edge.add(new Vector3(0, TerrainGen.groundAt(edge.X, edge.Z), 0));
    }
  }
  return undefined;
}
