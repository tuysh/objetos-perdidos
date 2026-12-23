// RemoteEvents del lobby. Los de la colección viven en common/shared/CollectionRemotes.
import type { Destination } from 'common/shared/GameMode';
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
  mode: Destination; // el del primero que entró al cuarto
}

// Una fila de las tablas del modo difícil (value = noches, o puntaje en la tabla `score`).
export interface HardTableRow {
  name: string;
  value: number;
  title?: string; // título del modo difícil, si quien aparece está conectado
}

export const Remotes = {
  QueueState: new ServerToClient<[state: QueueState]>(FOLDER, 'QueueState'),
  Notice: new ServerToClient<[text: string]>(FOLDER, 'Notice'), // aviso breve en pantalla
  OpenMods: new ServerToClient(FOLDER, 'OpenMods'), // abrir el panel de modificadores (atril del pasillo)
  SetMods: new ClientToServer<[ids: string[]]>(FOLDER, 'SetMods'), // modificadores elegidos (solo los desbloqueados)
  Mods: new ServerToClient<[ids: string[]]>(FOLDER, 'Mods'), // lo que quedó elegido
  SetMode: new ClientToServer<[mode: Destination]>(FOLDER, 'SetMode'), // recorrido elegido
  Mode: new ServerToClient<[mode: Destination]>(FOLDER, 'Mode'), // el modo que quedó elegido
  OpenHardBoard: new ServerToClient(FOLDER, 'OpenHardBoard'), // abrir las tablas del modo difícil
  AskHardTable: new ClientToServer<[kind: string]>(FOLDER, 'AskHardTable'), // 'today' | 'week' | 'all' | 'friends' | 'score'
  HardTable: new ServerToClient<[kind: string, rows: HardTableRow[]]>(FOLDER, 'HardTable'), // la tabla pedida
};
