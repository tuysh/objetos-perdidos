// Ayudas para encontrar presas, compartidas por el hijo normal (Son) y el difícil (hard/hunt/HardSon):
// quién está vivo y dónde, y las constantes del refugio que ninguno de los dos cruza sin irrupción.
import { Players } from '@rbxts/services';
import * as Config from 'game/shared/Config';

// Alguien a quien el hijo vio, tal como estaba al verlo.
export interface Prey {
  player: Player;
  character: Model;
  humanoid: Humanoid;
  root: BasePart;
  distance: number;
  seenAt: Vector3; // dónde estaba al verlo por última vez
}

export function flat(vector: Vector3): Vector3 {
  return new Vector3(vector.X, 0, vector.Z);
}

export const REFUGE_CENTER = flat(Config.REFUGE_CENTER);
export const REFUGE_EDGE = Config.REFUGE_RADIUS + 3; // sin irrupción, nunca pasa de aquí hacia el centro

// Fuera del mapa jugable (salas secretas, alcantarilla): ahí el hijo no busca a nadie.
export function outsideMap(position: Vector3): boolean {
  return math.max(math.abs(position.X), math.abs(position.Z)) > Config.MAP_SIZE / 2 + 50;
}

export function aliveBody(player: Player):
  | {
      character: Model;
      humanoid: Humanoid;
      root: BasePart;
    }
  | undefined {
  const character = player.Character;
  const humanoid = character?.FindFirstChildOfClass('Humanoid');
  const root = character?.FindFirstChild('HumanoidRootPart');
  if (!character || !humanoid || !root?.IsA('BasePart') || humanoid.Health <= 0) {
    return undefined;
  }
  return {
    character,
    humanoid,
    root,
  };
}

export function anyoneOutside(): boolean {
  return Players.GetPlayers().some((player) => {
    const body = aliveBody(player);
    return body !== undefined && !Config.isInRefuge(body.root.Position) && !outsideMap(body.root.Position);
  });
}

export function randomDirection(): Vector3 {
  const angle = math.random() * math.pi * 2;
  return new Vector3(math.cos(angle), 0, math.sin(angle));
}
