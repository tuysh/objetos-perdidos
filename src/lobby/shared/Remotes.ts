// El billete solo pide el destino y los modificadores. El servidor decide el viaje.
import type { Destination } from 'common/shared/GameMode';
import { ClientToServer, ServerToClient } from 'common/shared/Net';

const FOLDER = 'Remotes';

export interface HardTableRow {
  name: string;
  value: number;
  title?: string;
}

export const Remotes = {
  OpenTicket: new ServerToClient(FOLDER, 'OpenTicket'),
  Depart: new ClientToServer<[mode: Destination, mods: string[]]>(FOLDER, 'Depart'),
  Notice: new ServerToClient<[text: string]>(FOLDER, 'Notice'),
  OpenHardBoard: new ServerToClient(FOLDER, 'OpenHardBoard'),
  AskHardTable: new ClientToServer<[kind: string]>(FOLDER, 'AskHardTable'),
  HardTable: new ServerToClient<[kind: string, rows: HardTableRow[]]>(FOLDER, 'HardTable'),
};
