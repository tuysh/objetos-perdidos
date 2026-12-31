// Tablas de récord del modo difícil (docs/modo-dificil.md, secciones 11 y 13). El juego las
// escribe (game/server/hard/HardRecords) y el lobby las lee (lobby/server/Boards), por eso viven
// en common. Nunca se mezclan con las tablas normales: todas tienen su propio OrderedDataStore.
//   hoy       el diario difícil (Records, modo 'hard')
//   semana    noches de esta semana
//   historico noches, para siempre (también sirve a la tabla de amigos)
//   amigos    el histórico, solo de tus amigos de Roblox
//   puntaje   noches × modificadores, para partidas con modificadores
import { DataStoreService, Players, RunService } from '@rbxts/services';
import { weekKey } from 'common/shared/Daily';
import { Records } from './Records';

export type HardTableKind = 'today' | 'week' | 'all' | 'friends' | 'score';

// Los tipos que acepta el lobby (lo manda el cliente: se valida con esta lista).
export const HARD_TABLE_KINDS: HardTableKind[] = ['today', 'week', 'all', 'friends', 'score'];

export interface HardRow {
  name: string;
  value: number; // noches, o puntaje en la tabla `score`
  userId: number;
}

const GLOBAL_STORE = 'ObjetosPerdidos_Hard_Global_v1';
const WEEK_STORE_PREFIX = 'ObjetosPerdidos_Hard_Semana_';
const SCORE_STORE = 'ObjetosPerdidos_Hard_Puntaje_v1';
const SCORE_SCALE = 100; // el puntaje se guarda como entero (centésimas): un OrderedDataStore no admite decimales
const CACHE_SECONDS = 60;
const FRIENDS_CACHE_SECONDS = 120;
const MAX_FRIENDS = 25; // una lectura de DataStore por amigo: se limita para no gastar el presupuesto
// Las pruebas en Studio no escriben en las tablas reales. Ponlo en true para probarlas con la API
// de DataStore habilitada en Studio.
const WRITE_IN_STUDIO = false;

interface Cached {
  at: number;
  count: number;
  rows: HardRow[];
}

function orderedStore(name: string): OrderedDataStore | undefined {
  const [ok, store] = pcall(() => DataStoreService.GetOrderedDataStore(name));
  return ok ? store : undefined;
}

// Sube el valor solo si es mejor que el que ya había. Se redondea (no se trunca): 16.9 * 100 da 1689.99…
function submitMax(store: OrderedDataStore | undefined, userId: number, value: number) {
  if (store === undefined || value <= 0) {
    return;
  }
  const [ok, err] = pcall(() =>
    store.UpdateAsync(tostring(userId), (old) => math.max(tonumber(old) ?? 0, math.round(value))),
  );
  if (!ok) {
    warn('[HardTables] no se pudo subir un récord:', err);
  }
}

class HardTablesService {
  private readonly cache = new Map<string, Cached>();

  // Una partida dura validada: sube noches (semana e histórico), puntaje y el diario difícil.
  // Cada UpdateAsync corre en el hilo que llama: el que llame debe estar en su propio hilo.
  submit(player: Player, nights: number, score: number) {
    if (RunService.IsStudio() && !WRITE_IN_STUDIO) {
      return;
    }
    const userId = player.UserId;
    // UpdateAsync puede cruzar la medianoche. Las cuatro tablas corresponden al mismo amanecer.
    const at = os.time();
    submitMax(orderedStore(GLOBAL_STORE), userId, nights);
    submitMax(orderedStore(WEEK_STORE_PREFIX + weekKey(at)), userId, nights);
    submitMax(orderedStore(SCORE_STORE), userId, score * SCORE_SCALE);
    Records.submit(player, nights, 'hard', at);
  }

  // Las mejores filas de una tabla (con una caché corta). `friends` va aparte: friendsTop.
  top(kind: HardTableKind, count: number): HardRow[] {
    if (kind === 'friends') {
      return [];
    }
    if (kind === 'today') {
      return Records.top(count, 'hard').map((row) => ({
        name: row.name,
        value: row.nights,
        userId: row.userId,
      }));
    }
    const key = this.storeName(kind);
    const cached = this.cache.get(key);
    if (cached !== undefined && cached.count >= count && os.clock() - cached.at < CACHE_SECONDS) {
      return cached.rows.filter((_, index) => index < count);
    }
    const rows = this.readTop(key, count, kind === 'score' ? SCORE_SCALE : 1);
    if (rows === undefined) {
      return []; // la lectura falló: no se guarda en la caché, el próximo pedido vuelve a intentar
    }
    this.cache.set(key, { at: os.clock(), count, rows });
    return rows;
  }

  private storeName(kind: HardTableKind): string {
    if (kind === 'week') {
      return WEEK_STORE_PREFIX + weekKey();
    }
    if (kind === 'score') {
      return SCORE_STORE;
    }
    return GLOBAL_STORE;
  }

  // El histórico de tus amigos de Roblox (y tú), con una caché de 2 minutos por jugador.
  friendsTop(player: Player, count: number): HardRow[] {
    const key = `friends_${player.UserId}`;
    const cached = this.cache.get(key);
    if (cached !== undefined && cached.count >= count && os.clock() - cached.at < FRIENDS_CACHE_SECONDS) {
      return cached.rows.filter((_, index) => index < count);
    }
    const rows = this.readFriends(player, count);
    if (rows === undefined) {
      return []; // alguna lectura falló: no se guarda en la caché
    }
    this.cache.set(key, { at: os.clock(), count, rows });
    return rows;
  }

  // undefined si el DataStore falló (para no guardar en la caché una tabla vacía por un error pasajero).
  private readTop(storeName: string, count: number, scale: number): HardRow[] | undefined {
    const store = orderedStore(storeName);
    if (store === undefined) {
      return undefined;
    }
    const [ok, pages] = pcall(() => store.GetSortedAsync(false, count));
    if (!ok) {
      return undefined;
    }
    const rows: HardRow[] = [];
    for (const entry of pages.GetCurrentPage()) {
      const userId = tonumber(entry.key) ?? 0;
      rows.push({ name: Records.nameOf(userId), value: (entry.value as number) / scale, userId });
    }
    return rows;
  }

  // undefined si falló la lista de amigos o alguna lectura. Las lecturas van en paralelo (un hilo por
  // amigo) para que la tabla no espere 25 consultas en serie.
  private readFriends(player: Player, count: number): HardRow[] | undefined {
    const store = orderedStore(GLOBAL_STORE);
    const ids = this.friendIds(player.UserId);
    if (store === undefined || ids === undefined) {
      return undefined;
    }
    ids.push(player.UserId);
    const values: HardRow[] = [];
    let pending = ids.size();
    let failed = false;
    for (const userId of ids) {
      task.spawn(() => {
        const [ok, value] = pcall(() => store.GetAsync(tostring(userId)));
        if (!ok) {
          failed = true;
        } else if (typeIs(value, 'number') && value > 0) {
          values.push({ name: '', value, userId });
        }
        pending -= 1;
      });
    }
    while (pending > 0) {
      task.wait();
    }
    if (failed) {
      return undefined;
    }
    values.sort((a, b) => a.value > b.value);
    const rows: HardRow[] = [];
    for (const row of values) {
      if (rows.size() >= count) {
        break;
      }
      rows.push({ name: Records.nameOf(row.userId), value: row.value, userId: row.userId });
    }
    return rows;
  }

  // Ids de los amigos de Roblox (hasta MAX_FRIENDS).
  private friendIds(userId: number): number[] | undefined {
    const ids: number[] = [];
    const [ok, pages] = pcall(() => Players.GetFriendsAsync(userId as unknown as User)); // el tipo de @rbxts pide un User; un número sirve
    if (!ok) {
      return undefined;
    }
    while (ids.size() < MAX_FRIENDS) {
      for (const friend of pages.GetCurrentPage()) {
        if (ids.size() < MAX_FRIENDS) {
          ids.push(friend.Id);
        }
      }
      if (pages.IsFinished) {
        break;
      }
      const [advanced] = pcall(() => pages.AdvanceToNextPageAsync());
      if (!advanced) {
        break;
      }
    }
    return ids;
  }
}

export const HardTables = new HardTablesService();
