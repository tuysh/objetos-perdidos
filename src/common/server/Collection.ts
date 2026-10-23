// Lo ÚNICO que se guarda entre partidas (DataStore COLLECTION_DATASTORE). Lo usan los dos places:
// el juego otorga y el lobby muestra. Nada de esto da poder de combate.
//
// Perfil guardado (todas las claves son opcionales: los datos viejos solo tienen las dos primeras):
//   achievements, collectibles, fragments, skins, requests   conjuntos { [id]: true }
//   counters  { visitorBelieved, sewerVisits, runsFinished, ... }  números (al unir: el mayor)
//   records   { best, bestScore, week, weekBest }                 noches; bestScore = con modificadores
//   lastRun   { money, at }                                       para «El cuerpo con tu ropa»
//   equipped  { eco, lamp, wallpaper, hat }                       cosméticos puestos
// Al guardar se une con lo que ya había (UpdateAsync): nunca se pierde un logro ni baja un récord.
import { DataStoreService, Players } from '@rbxts/services';
import {
  achievementById,
  CLIENT_ACHIEVEMENTS,
  COLLECTIBLES,
  COLLECTION_DATASTORE,
  collectibleById,
  type SkinSlot,
  skinById,
} from 'common/shared/Catalog';
import {
  type AwardKind,
  CollectionRemotes,
  type CollectionSnapshot,
} from 'common/shared/CollectionRemotes';
import { weekKey } from 'common/shared/Daily';
import { fragmentById } from 'common/shared/Fragments';
import { Signal } from 'common/shared/Signal';

const SAVE_DELAY = 5;
const CLIENT_ACHIEVEMENT_COOLDOWN = 1;
const COLLECTOR_THRESHOLD = 5;

export type CollectionSet =
  | 'achievements'
  | 'collectibles'
  | 'fragments'
  | 'skins'
  | 'requests';

// Cada conjunto guardado, con lo que lo valida y el aviso que se manda al conseguir algo.
const SETS: Record<
  CollectionSet,
  {
    isValid: (id: string) => boolean;
    award?: AwardKind;
  }
> = {
  achievements: {
    isValid: (id) => {
      return achievementById.has(id);
    },
    award: 'achievement',
  },
  collectibles: {
    isValid: (id) => {
      return collectibleById.has(id);
    },
    award: 'collectible',
  },
  fragments: {
    isValid: (id) => {
      return fragmentById.has(id);
    },
    award: 'fragment',
  },
  skins: {
    isValid: (id) => {
      return skinById.has(id);
    },
    award: 'skin',
  },
  requests: {
    isValid: () => {
      return true;
    },
  }, // peticiones del visitante (ids libres, sin aviso)
};
const SET_NAMES: CollectionSet[] = [
  'achievements',
  'collectibles',
  'fragments',
  'skins',
  'requests',
];

interface SavedData {
  achievements: Map<string, true>;
  collectibles: Map<string, true>;
  fragments: Map<string, true>;
  skins: Map<string, true>;
  requests: Map<string, true>;
  counters: Map<string, number>;
  records: {
    best: number;
    bestScore: number;
    week?: string;
    weekBest: number;
  };
  lastRun?: {
    money: number;
    at: number;
  };
  equipped: Map<string, string>;
}

function emptyData(): SavedData {
  return {
    achievements: new Map(),
    collectibles: new Map(),
    fragments: new Map(),
    skins: new Map(),
    requests: new Map(),
    counters: new Map(),
    records: {
      best: 0,
      bestScore: 0,
      weekBest: 0,
    },
    equipped: new Map(),
  };
}

// Lee lo guardado (o lo que sea que haya) y se queda solo con claves conocidas y válidas.
function sanitize(raw: unknown): SavedData {
  const data = emptyData();
  if (!typeIs(raw, 'table')) {
    return data;
  }
  const saved = raw as Record<string, unknown>;
  for (const name of SET_NAMES) {
    const set = saved[name];
    if (!typeIs(set, 'table')) {
      continue;
    }
    for (const [id] of pairs(set as Record<string, unknown>)) {
      if (typeIs(id, 'string') && SETS[name].isValid(id)) {
        data[name].set(id, true);
      }
    }
  }
  if (typeIs(saved.counters, 'table')) {
    for (const [key, value] of pairs(
      saved.counters as Record<string, unknown>,
    )) {
      if (typeIs(key, 'string') && typeIs(value, 'number')) {
        data.counters.set(key, value);
      }
    }
  }
  if (typeIs(saved.records, 'table')) {
    const records = saved.records as Record<string, unknown>;
    if (typeIs(records.best, 'number')) {
      data.records.best = records.best;
    }
    if (typeIs(records.bestScore, 'number')) {
      data.records.bestScore = records.bestScore;
    }
    if (typeIs(records.weekBest, 'number')) {
      data.records.weekBest = records.weekBest;
    }
    if (typeIs(records.week, 'string')) {
      data.records.week = records.week;
    }
  }
  if (typeIs(saved.lastRun, 'table')) {
    const lastRun = saved.lastRun as Record<string, unknown>;
    if (typeIs(lastRun.money, 'number') && typeIs(lastRun.at, 'number')) {
      data.lastRun = {
        money: lastRun.money,
        at: lastRun.at,
      };
    }
  }
  if (typeIs(saved.equipped, 'table')) {
    for (const [slot, id] of pairs(saved.equipped as Record<string, unknown>)) {
      if (typeIs(slot, 'string') && typeIs(id, 'string')) {
        data.equipped.set(slot, id);
      }
    }
  }
  return data;
}

// Une lo guardado con lo de esta sesión: nunca se pierde nada ni baja un récord.
function merge(saved: unknown, mine: SavedData): SavedData {
  const out = sanitize(saved);
  for (const name of SET_NAMES) {
    for (const [id] of mine[name]) {
      out[name].set(id, true);
    }
  }
  for (const [key, value] of mine.counters) {
    out.counters.set(key, math.max(out.counters.get(key) ?? 0, value));
  }
  out.records.best = math.max(out.records.best, mine.records.best);
  out.records.bestScore = math.max(
    out.records.bestScore,
    mine.records.bestScore,
  );
  if (
    mine.records.week !== undefined &&
    mine.records.week > (out.records.week ?? '')
  ) {
    out.records.week = mine.records.week;
    out.records.weekBest = mine.records.weekBest;
  } else if (mine.records.week === out.records.week) {
    out.records.weekBest = math.max(
      out.records.weekBest,
      mine.records.weekBest,
    );
  }
  if (mine.lastRun && (!out.lastRun || mine.lastRun.at >= out.lastRun.at)) {
    out.lastRun = mine.lastRun;
  }
  for (const [slot, id] of mine.equipped) {
    out.equipped.set(slot, id);
  }
  return out;
}

function toPlainTable(data: SavedData): object {
  const plain: Record<string, unknown> = {
    counters: data.counters,
    records: data.records,
    lastRun: data.lastRun,
    equipped: data.equipped,
  };
  for (const name of SET_NAMES) {
    plain[name] = data[name];
  }
  return plain;
}

function setToRecord(set: Map<string, true>): Record<string, true> {
  const record: Record<string, true> = {};
  for (const [id] of set) {
    record[id] = true;
  }
  return record;
}

class PlayerCollection {
  data = emptyData();
  loaded = false;
  canSave = false; // false si no se pudo leer lo guardado: así nunca se pisa con un perfil vacío
  dirty = false;
  saveScheduled = false;
  lastClientAchievement = 0;
  readonly pending: Array<() => void> = []; // cambios que llegaron antes de cargar

  constructor(readonly player: Player) {}
}

class CollectionService {
  // Se cargó la colección de un jugador.
  readonly loaded = new Signal<
    [
      player: Player,
    ]
  >();
  private store?: DataStore;
  private readonly profiles = new Map<Player, PlayerCollection>();
  private savesInProgress = 0;

  start() {
    const [ok, store] = pcall(() => {
      return DataStoreService.GetDataStore(COLLECTION_DATASTORE);
    });
    if (ok) {
      this.store = store;
    } else {
      warn('[Collection] DataStore no disponible: nada se guarda.'); // Studio sin acceso a la API
    }

    const onPlayerAdded = (player: Player) => {
      if (!this.profiles.has(player)) {
        task.spawn(() => {
          return this.load(player);
        });
      }
    };
    Players.PlayerAdded.Connect(onPlayerAdded);
    for (const player of Players.GetPlayers()) {
      onPlayerAdded(player);
    }
    Players.PlayerRemoving.Connect((player) => {
      const profile = this.profiles.get(player);
      this.profiles.delete(player);
      if (profile) {
        this.save(profile);
      }
    });
    game.BindToClose(() => {
      for (const [, profile] of this.profiles) {
        task.spawn(() => {
          return this.save(profile);
        });
      }
      // esperar también los guardados de PlayerRemoving (si no, el servidor se cierra a mitad)
      const deadline = os.clock() + 25;
      while (this.savesInProgress > 0 && os.clock() < deadline) {
        task.wait(0.5);
      }
    });

    CollectionRemotes.ClientAchievement.onServer((player, id) => {
      const profile = this.profiles.get(player);
      if (!profile || !typeIs(id, 'string') || !CLIENT_ACHIEVEMENTS.has(id)) {
        return;
      }
      if (
        os.clock() - profile.lastClientAchievement <
        CLIENT_ACHIEVEMENT_COOLDOWN
      ) {
        return;
      }
      profile.lastClientAchievement = os.clock();
      this.award(player, id);
    });
    CollectionRemotes.Equip.onServer((player, slot, id) => {
      if (typeIs(slot, 'string') && typeIs(id, 'string')) {
        this.equip(player, slot as SkinSlot, id);
      }
    });
  }

  // Lo que se otorga ---------------------------------------------------------------------

  award(player: Player, achievementId: string) {
    if (achievementById.has(achievementId)) {
      this.whenLoaded(player, () => {
        return this.grant(player, 'achievements', achievementId);
      });
    }
  }

  giveCollectible(player: Player, collectibleId: string) {
    if (!collectibleById.has(collectibleId)) {
      return;
    }
    this.whenLoaded(player, () => {
      if (this.grant(player, 'collectibles', collectibleId)) {
        this.checkCollector(player);
      }
    });
  }

  // Con probabilidad `chance`, un coleccionable que el jugador todavía no tiene.
  rollCollectible(player: Player, chance: number) {
    const profile = this.profiles.get(player);
    if (!profile || !profile.loaded || math.random() >= chance) {
      return;
    }
    const missing = COLLECTIBLES.filter((collectible) => {
      return !profile.data.collectibles.has(collectible.id);
    });
    if (missing.size() === 0) {
      return;
    }
    const id = missing[math.random(0, missing.size() - 1)].id;
    if (this.grant(player, 'collectibles', id)) {
      this.checkCollector(player);
    }
  }

  giveFragment(player: Player, fragmentId: string) {
    if (fragmentById.has(fragmentId)) {
      this.whenLoaded(player, () => {
        return this.grant(player, 'fragments', fragmentId);
      });
    }
  }

  giveSkin(player: Player, skinId: string) {
    if (skinById.has(skinId)) {
      this.whenLoaded(player, () => {
        return this.grant(player, 'skins', skinId);
      });
    }
  }

  // Petición del visitante cumplida (cuenta una vez para siempre).
  completeRequest(player: Player, requestId: string) {
    this.whenLoaded(player, () => {
      return this.grant(player, 'requests', requestId);
    });
  }

  addCounter(player: Player, key: string, delta: number) {
    this.whenLoaded(player, (profile) => {
      profile.data.counters.set(
        key,
        (profile.data.counters.get(key) ?? 0) + delta,
      );
      this.markDirty(profile);
    });
  }

  // Récord de noches. `score` = noches × multiplicador de modificadores (tabla aparte).
  submitRecord(player: Player, nights: number, score?: number) {
    this.whenLoaded(player, (profile) => {
      const records = profile.data.records;
      const week = weekKey();
      let changed = false;
      if (nights > records.best) {
        records.best = nights;
        changed = true;
      }
      if (score !== undefined && score > records.bestScore) {
        records.bestScore = score;
        changed = true;
      }
      if (records.week !== week) {
        records.week = week;
        records.weekBest = nights;
        changed = true;
      } else if (nights > records.weekBest) {
        records.weekBest = nights;
        changed = true;
      }
      if (changed) {
        this.markDirty(profile);
      }
    });
  }

  setLastRun(player: Player, money: number) {
    this.whenLoaded(player, (profile) => {
      profile.data.lastRun = {
        money: math.max(0, math.floor(money)),
        at: os.time(),
      };
      this.markDirty(profile);
    });
  }

  // Ponerse un cosmético (debe estar desbloqueado; "" = quitárselo).
  equip(player: Player, slot: SkinSlot, skinId: string) {
    this.whenLoaded(player, (profile) => {
      if (skinId === '') {
        profile.data.equipped.delete(slot);
      } else {
        const skin = skinById.get(skinId);
        if (!skin || skin.slot !== slot || !profile.data.skins.has(skinId)) {
          return;
        }
        profile.data.equipped.set(slot, skinId);
      }
      this.markDirty(profile);
    });
  }

  // Lo que se consulta -------------------------------------------------------------------

  isLoaded(player: Player): boolean {
    return this.profiles.get(player)?.loaded === true;
  }

  has(player: Player, set: CollectionSet, id: string): boolean {
    return this.profiles.get(player)?.data[set].has(id) === true;
  }

  count(player: Player, set: CollectionSet): number {
    return this.profiles.get(player)?.data[set].size() ?? 0;
  }

  counter(player: Player, key: string): number {
    return this.profiles.get(player)?.data.counters.get(key) ?? 0;
  }

  records(player: Player): {
    best: number;
    bestScore: number;
    weekBest: number;
  } {
    const records = this.profiles.get(player)?.data.records;
    if (!records) {
      return {
        best: 0,
        bestScore: 0,
        weekBest: 0,
      };
    }
    return {
      best: records.best,
      bestScore: records.bestScore,
      weekBest: records.week === weekKey() ? records.weekBest : 0,
    };
  }

  lastRun(player: Player):
    | {
        money: number;
        at: number;
      }
    | undefined {
    return this.profiles.get(player)?.data.lastRun;
  }

  equipped(player: Player, slot: SkinSlot): string | undefined {
    return this.profiles.get(player)?.data.equipped.get(slot);
  }

  snapshot(player: Player): CollectionSnapshot | undefined {
    const data = this.profiles.get(player)?.data;
    if (!data) {
      return undefined;
    }
    const counters: Record<string, number> = {};
    for (const [key, value] of data.counters) {
      counters[key] = value;
    }
    const equipped: Partial<Record<SkinSlot, string>> = {};
    for (const [slot, id] of data.equipped) {
      equipped[slot as SkinSlot] = id;
    }
    return {
      achievements: setToRecord(data.achievements),
      collectibles: setToRecord(data.collectibles),
      fragments: setToRecord(data.fragments),
      skins: setToRecord(data.skins),
      requests: setToRecord(data.requests),
      counters,
      records: {
        ...data.records,
      },
      equipped,
    };
  }

  // Por dentro -------------------------------------------------------------------------------

  // Agrega un id a un conjunto. Avisa al cliente si es nuevo. true si era nuevo.
  private grant(player: Player, set: CollectionSet, id: string): boolean {
    const profile = this.profiles.get(player);
    if (!profile || !profile.loaded || profile.data[set].has(id)) {
      return false;
    }
    profile.data[set].set(id, true);
    this.markDirty(profile);
    const award = SETS[set].award;
    if (award) {
      CollectionRemotes.Award.fireClient(player, award, id);
    }
    return true;
  }

  private checkCollector(player: Player) {
    if (this.count(player, 'collectibles') >= COLLECTOR_THRESHOLD) {
      this.grant(player, 'achievements', 'coleccionista');
    }
  }

  // Los cambios que llegan antes de que cargue el perfil quedan en cola y se aplican al cargar.
  private whenLoaded(
    player: Player,
    change: (profile: PlayerCollection) => void,
  ) {
    const profile = this.profiles.get(player);
    if (!profile) {
      return;
    }
    if (profile.loaded) {
      change(profile);
    } else {
      profile.pending.push(() => {
        return change(profile);
      });
    }
  }

  private pushSnapshot(player: Player) {
    const snapshot = this.snapshot(player);
    if (snapshot) {
      CollectionRemotes.Snapshot.fireClient(player, snapshot);
    }
  }

  private markDirty(profile: PlayerCollection) {
    profile.dirty = true;
    this.pushSnapshot(profile.player);
    if (profile.saveScheduled || !profile.canSave) {
      return;
    }
    profile.saveScheduled = true;
    task.delay(SAVE_DELAY, () => {
      return this.save(profile);
    });
  }

  private save(profile: PlayerCollection) {
    profile.saveScheduled = false;
    const store = this.store;
    if (!profile.canSave || !profile.dirty || !store) {
      return;
    }
    profile.dirty = false;
    this.savesInProgress += 1;
    const [ok, err] = pcall(() => {
      return store.UpdateAsync(`u_${profile.player.UserId}`, (saved) => {
        return $tuple(toPlainTable(merge(saved, profile.data)));
      });
    });
    this.savesInProgress -= 1;
    if (!ok) {
      profile.dirty = true;
      warn('[Collection] no se pudo guardar:', err);
    }
  }

  private load(player: Player) {
    const profile = new PlayerCollection(player);
    this.profiles.set(player, profile);
    const store = this.store;
    if (store) {
      for (let attempt = 1; attempt <= 3; attempt++) {
        const [ok, saved] = pcall(() => {
          return store.GetAsync(`u_${player.UserId}`)[0];
        });
        if (ok) {
          profile.data = sanitize(saved);
          profile.canSave = true;
          break;
        }
        if (attempt === 3) {
          warn('[Collection] no se pudo cargar a', player.Name, saved);
        } else {
          task.wait(2 * attempt);
        }
      }
    }
    if (!player.Parent) {
      return;
    }
    profile.loaded = true;
    this.pushSnapshot(player);
    for (const change of profile.pending) {
      change();
    }
    profile.pending.clear();
    this.loaded.fire(player);
  }
}

export const Collection = new CollectionService();
