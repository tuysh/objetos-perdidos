// Tabla diaria de noches sobrevividas (semilla del día: todos juegan el mismo mazo y el mismo mapa
// de hoyos ese día). Un OrderedDataStore por fecha UTC. El récord personal y el semanal viven en
// la colección (Collection.records). El modo difícil tiene su propia tabla diaria (otro prefijo):
// las partidas duras nunca se mezclan con las normales.
import { DataStoreService, Players } from '@rbxts/services';
import { dateKey } from 'common/shared/Daily';
import type { GameMode } from 'common/shared/GameMode';

// El prefijo del modo normal NO se cambia nunca: ahí están las tablas ya guardadas.
const STORE_PREFIX: Record<GameMode, string> = {
  normal: 'ObjetosPerdidos_Diario_',
  hard: 'ObjetosPerdidos_Hard_Diario_',
};
const CACHE_SECONDS = 60;

export interface DailyRow {
  name: string;
  nights: number;
  userId: number;
}

interface DailyCache {
  key: string;
  at: number;
  count: number;
  rows: DailyRow[];
}

class DailyRecords {
  private readonly caches: Record<GameMode, DailyCache> = {
    normal: { key: '', at: 0, count: 0, rows: [] },
    hard: { key: '', at: 0, count: 0, rows: [] },
  };
  private names = new Map<number, string>();

  // El juego lo llama al amanecer: solo sube si es mejor que lo de hoy.
  submit(player: Player, nights: number, mode: GameMode = 'normal', at = os.time()) {
    const store = this.storeFor(mode, dateKey(at));
    if (!store) {
      return;
    }
    const userId = player.UserId;
    task.spawn(() => {
      const [ok, err] = pcall(() =>
        store.UpdateAsync(tostring(userId), (old) => math.max(tonumber(old) ?? 0, math.floor(nights))),
      );
      if (!ok) {
        warn('[Records] no se pudo subir la noche diaria:', err);
      }
    });
  }

  // El lobby lo muestra (con una caché corta).
  top(count: number, mode: GameMode = 'normal'): DailyRow[] {
    const key = dateKey();
    const cache = this.caches[mode];
    if (cache.key === key && cache.count >= count && os.clock() - cache.at < CACHE_SECONDS) {
      return cache.rows.filter((_, index) => index < count);
    }
    const rows: DailyRow[] = [];
    const store = this.storeFor(mode, key);
    if (!store) {
      return rows;
    }
    const [ok, pages] = pcall(() => store.GetSortedAsync(false, count));
    if (!ok) {
      return rows; // Una interrupción no es una tabla vacía. El siguiente pedido puede reintentar.
    }
    for (const entry of pages.GetCurrentPage()) {
      const userId = tonumber(entry.key) ?? 0;
      rows.push({
        name: this.nameOf(userId),
        nights: entry.value as number,
        userId,
      });
    }
    this.caches[mode] = {
      key,
      at: os.clock(),
      count,
      rows,
    };
    return rows;
  }

  private storeFor(mode: GameMode, key: string): OrderedDataStore | undefined {
    const [ok, store] = pcall(() => DataStoreService.GetOrderedDataStore(STORE_PREFIX[mode] + key));
    return ok ? store : undefined;
  }

  // Nombre de un jugador por su id (con caché; "???" si no se pudo pedir).
  nameOf(userId: number): string {
    let name = this.names.get(userId);
    if (name === undefined) {
      const [ok, result] = pcall(() => Players.GetNameFromUserIdAsync(userId as unknown as User)); // el tipo de @rbxts pide un User; un número sirve
      if (!ok) {
        return '???';
      }
      name = result;
      this.names.set(userId, name);
    }
    return name;
  }
}

export const Records = new DailyRecords();
