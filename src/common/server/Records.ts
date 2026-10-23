// Tabla diaria de noches sobrevividas (semilla del día: todos juegan el mismo mazo y el mismo mapa
// de hoyos ese día). Un OrderedDataStore por fecha UTC. El récord personal y el semanal viven en
// la colección (Collection.records).
import { DataStoreService, Players } from '@rbxts/services';
import { dateKey } from 'common/shared/Daily';

const STORE_PREFIX = 'ObjetosPerdidos_Diario_';
const CACHE_SECONDS = 60;

export interface DailyRow {
  name: string;
  nights: number;
}

class DailyRecords {
  private cache = {
    key: '',
    at: 0,
    rows: [] as DailyRow[],
  };
  private names = new Map<number, string>();

  // El juego lo llama al amanecer: solo sube si es mejor que lo de hoy.
  submit(player: Player, nights: number) {
    const store = this.storeFor(dateKey());
    if (!store) {
      return;
    }
    const userId = player.UserId;
    task.spawn(() => {
      const [ok, err] = pcall(() => {
        return store.UpdateAsync(tostring(userId), (old) => {
          return math.max(tonumber(old) ?? 0, math.floor(nights));
        });
      });
      if (!ok) {
        warn('[Records] no se pudo subir la noche diaria:', err);
      }
    });
  }

  // El lobby lo muestra (con una caché corta).
  top(count: number): DailyRow[] {
    const key = dateKey();
    if (this.cache.key === key && os.clock() - this.cache.at < CACHE_SECONDS) {
      return this.cache.rows;
    }
    const rows: DailyRow[] = [];
    const store = this.storeFor(key);
    if (store) {
      const [ok, pages] = pcall(() => {
        return store.GetSortedAsync(false, count);
      });
      if (ok) {
        for (const entry of pages.GetCurrentPage()) {
          rows.push({
            name: this.nameOf(tonumber(entry.key) ?? 0),
            nights: entry.value as number,
          });
        }
      }
    }
    this.cache = {
      key,
      at: os.clock(),
      rows,
    };
    return rows;
  }

  private storeFor(key: string): OrderedDataStore | undefined {
    const [ok, store] = pcall(() => {
      return DataStoreService.GetOrderedDataStore(STORE_PREFIX + key);
    });
    return ok ? store : undefined;
  }

  private nameOf(userId: number): string {
    let name = this.names.get(userId);
    if (name === undefined) {
      const [ok, result] = pcall(() => {
        return Players.GetNameFromUserIdAsync(userId as unknown as User);
      }); // el tipo de @rbxts pide un User; un número sirve
      name = ok ? result : '???';
      this.names.set(userId, name);
    }
    return name;
  }
}

export const Records = new DailyRecords();
