// RemoteEvents del lobby. Los de la colección viven en common/shared/CollectionRemotes.
import { ClientToServer, ServerToClient } from 'common/shared/Net';

const FOLDER = 'Remotes';

// Estado de la cola para un jugador:
//   inQueue = viajará en el próximo grupo
//   waiting = está en el cuarto pero el grupo ya está lleno
export interface QueueState {
  inQueue: boolean;
  waiting: boolean;
  count: number;
  max: number;
  secondsLeft?: number;
}

export const Remotes = {
  QueueState: new ServerToClient<
    [
      state: QueueState,
    ]
  >(FOLDER, 'QueueState'),
  Notice: new ServerToClient<
    [
      text: string,
    ]
  >(FOLDER, 'Notice'), // aviso breve en pantalla
  OpenMods: new ServerToClient(FOLDER, 'OpenMods'), // abrir el panel de modificadores (atril del pasillo)
  SetMods: new ClientToServer<
    [
      ids: string[],
    ]
  >(FOLDER, 'SetMods'), // modificadores elegidos (solo los desbloqueados)
  Mods: new ServerToClient<
    [
      ids: string[],
    ]
  >(FOLDER, 'Mods'), // lo que quedó elegido
};
