// Remotes de la colección (lo que se guarda entre partidas). Existen en los dos places.

import type { SkinSlot } from './Catalog';
import { ClientToServer, ServerToClient } from './Net';

export type AwardKind = 'achievement' | 'collectible' | 'fragment' | 'skin';

// Lo que el cliente sabe de su colección (Collection.snapshot en el servidor).
export interface CollectionSnapshot {
  saveState?: 'temporary' | 'delayed'; // sin valor si no se ha detectado un problema
  achievements: Record<string, true>;
  collectibles: Record<string, true>;
  fragments: Record<string, true>;
  skins: Record<string, true>;
  requests: Record<string, true>;
  counters: Record<string, number>;
  records: {
    best?: number;
    bestScore?: number;
    week?: string;
    weekBest?: number;
  };
  hardRecords?: {
    best?: number;
    bestScore?: number;
    week?: string;
    weekBest?: number;
  };
  equipped: Partial<Record<SkinSlot, string>>;
}

const FOLDER = 'CollectionRemotes';

export const CollectionRemotes = {
  // Algo recién conseguido (el cliente muestra el aviso)
  Award: new ServerToClient<[kind: AwardKind, id: string]>(FOLDER, 'Award'),
  // Toda la colección, cada vez que cambia
  Snapshot: new ServerToClient<[snapshot: CollectionSnapshot]>(FOLDER, 'Snapshot'),
  // Un logro que solo ve el cliente (el servidor lo valida con Catalog.CLIENT_ACHIEVEMENTS)
  ClientAchievement: new ClientToServer<[id: string]>(FOLDER, 'ClientAchievement'),
  // Ponerse un cosmético desbloqueado ("" = quitárselo)
  Equip: new ClientToServer<[slot: SkinSlot, id: string]>(FOLDER, 'Equip'),
};
