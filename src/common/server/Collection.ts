// Lo ÚNICO que se guarda entre partidas (DataStore COLLECTION_DATASTORE). Lo usan los dos places:
// el juego otorga y el lobby muestra. Nada de esto da poder de combate.
//
// Perfil guardado (todas las claves son opcionales: los datos viejos solo tienen las dos primeras):
//   achievements, collectibles, fragments, skins, requests   conjuntos { [id]: true }
//   counters  { visitorBelieved, sewerVisits, runsFinished, ... }  números (al unir: el mayor)
//   records   { best, bestScore, week, weekBest }                 noches; bestScore = con modificadores
//   hardRecords  lo mismo para el modo difícil (nunca se mezcla con `records`)
//   hardGhost    ruta cuantizada por noche del fantasma (la mejor partida dura)
//   hardGhostNights  noches de esa ruta (al unir, se queda la más larga)
//   hardGhostOff     el jugador apagó el fantasma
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
  SKIN_SLOTS,
  type SkinSlot,
  skinById,
} from 'common/shared/Catalog';
import { type AwardKind, CollectionRemotes, type CollectionSnapshot } from 'common/shared/CollectionRemotes';
import { weekKey } from 'common/shared/Daily';
import { fragmentById } from 'common/shared/Fragments';
import type { GameMode } from 'common/shared/GameMode';
import { Signal } from 'common/shared/Signal';

const SAVE_DELAY = 5;
const STORE_ATTEMPTS = 3; // El mismo límite de la lectura para las escrituras (no está en el anexo).
const GHOST_MAX_BYTES = 60000; // la ruta del fantasma no pasa de esto
const CLIENT_ACHIEVEMENT_COOLDOWN = 1;
const COLLECTOR_THRESHOLD = 5;

export type CollectionSet = 'achievements' | 'collectibles' | 'fragments' | 'skins' | 'requests';

// Cada conjunto guardado, con lo que lo valida y el aviso que se manda al conseguir algo.
const SETS: Record<
  CollectionSet,
  {
    isValid: (id: string) => boolean;
    award?: AwardKind;
  }
> = {
  achievements: {
    isValid: (id) => achievementById.has(id),
    award: 'achievement',
  },
  collectibles: {
    isValid: (id) => collectibleById.has(id),
    award: 'collectible',
  },
  fragments: {
    isValid: (id) => fragmentById.has(id),
    award: 'fragment',
  },
  skins: {
    isValid: (id) => skinById.has(id),
    award: 'skin',
  },
  requests: {
    isValid: () => true,
  }, // peticiones del visitante (ids libres, sin aviso)
};
const SET_NAMES: CollectionSet[] = ['achievements', 'collectibles', 'fragments', 'skins', 'requests'];

// Los récords de un modo: noches (y puntaje con modificadores), en total y en la semana.
interface SavedRecords {
  best: number;
  bestScore: number;
  week?: string;
  weekBest: number;
}

interface SavedData {
  achievements: Map<string, true>;
  collectibles: Map<string, true>;
  fragments: Map<string, true>;
  skins: Map<string, true>;
  requests: Map<string, true>;
  counters: Map<string, number>;
  records: SavedRecords;
  hardRecords: SavedRecords;
  hardGhost?: string;
  hardGhostNights: number;
  hardGhostOff: boolean;
  lastRun?: {
    money: number;
    at: number;
  };
  equipped: Map<SkinSlot, string>;
}

function emptyRecords(): SavedRecords {
  return {
    best: 0,
    bestScore: 0,
    weekBest: 0,
  };
}

function emptyData(): SavedData {
  return {
    achievements: new Map(),
    collectibles: new Map(),
    fragments: new Map(),
    skins: new Map(),
    requests: new Map(),
    counters: new Map(),
    records: emptyRecords(),
    hardRecords: emptyRecords(),
    hardGhostNights: 0,
    hardGhostOff: false,
    equipped: new Map(),
  };
}

function sanitizeRecords(raw: unknown): SavedRecords {
  const out = emptyRecords();
  if (!typeIs(raw, 'table')) {
    return out;
  }
  const records = raw as Record<string, unknown>;
  if (typeIs(records.best, 'number')) {
    out.best = records.best;
  }
  if (typeIs(records.bestScore, 'number')) {
    out.bestScore = records.bestScore;
  }
  if (typeIs(records.weekBest, 'number')) {
    out.weekBest = records.weekBest;
  }
  if (typeIs(records.week, 'string')) {
    out.week = records.week;
  }
  return out;
}

// Une dos juegos de récords: el mayor de cada cosa, y la semana más nueva.
function mergeRecords(out: SavedRecords, mine: SavedRecords, currentWeek: string) {
  out.best = math.max(out.best, mine.best);
  out.bestScore = math.max(out.bestScore, mine.bestScore);
  // El cálculo anterior a veces daba una semana futura. No debe desplazar el récord vigente.
  if (mine.week === out.week) {
    out.weekBest = math.max(out.weekBest, mine.weekBest);
  } else if (
    mine.week === currentWeek ||
    (mine.week !== undefined && mine.week < currentWeek && mine.week > (out.week ?? ''))
  ) {
    out.week = mine.week;
    out.weekBest = mine.weekBest;
  }
}

// Anota una partida en unos récords. true si algo cambió.
function applyRecord(
  records: SavedRecords,
  nights: number,
  score: number | undefined,
  week: string,
): boolean {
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
  return changed;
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
    for (const [key, value] of pairs(saved.counters as Record<string, unknown>)) {
      if (typeIs(key, 'string') && typeIs(value, 'number')) {
        data.counters.set(key, value);
      }
    }
  }
  data.records = sanitizeRecords(saved.records);
  data.hardRecords = sanitizeRecords(saved.hardRecords);
  if (typeIs(saved.hardGhost, 'string') && saved.hardGhost.size() <= GHOST_MAX_BYTES) {
    data.hardGhost = saved.hardGhost;
  }
  if (typeIs(saved.hardGhostNights, 'number') && saved.hardGhostNights === saved.hardGhostNights) {
    data.hardGhostNights = math.max(0, math.floor(saved.hardGhostNights));
  }
  data.hardGhostOff = saved.hardGhostOff === true;
  if (typeIs(saved.lastRun, 'table')) {
    const lastRun = saved.lastRun as Record<string, unknown>;
    if (typeIs(lastRun.money, 'number') && typeIs(lastRun.at, 'number')) {
      data.lastRun = { money: lastRun.money, at: lastRun.at };
    }
  }
  if (typeIs(saved.equipped, 'table')) {
    for (const slot of SKIN_SLOTS) {
      const id = (saved.equipped as Record<string, unknown>)[slot];
      if (typeIs(id, 'string') && data.skins.has(id) && skinById.get(id)?.slot === slot) {
        data.equipped.set(slot, id);
      }
    }
  }
  return data;
}

// Solo se reemplazan las preferencias que el jugador cambió desde el último guardado.
class Edits {
  readonly slots = new Set<SkinSlot>();
  ghostOff = false;
}

function merge(saved: unknown, mine: SavedData, edits: Edits, currentWeek: string): SavedData {
  const out = sanitize(saved);
  for (const name of SET_NAMES) {
    for (const [id] of mine[name]) {
      out[name].set(id, true);
    }
  }
  for (const [key, value] of mine.counters) {
    out.counters.set(key, math.max(out.counters.get(key) ?? 0, value));
  }
  mergeRecords(out.records, mine.records, currentWeek);
  mergeRecords(out.hardRecords, mine.hardRecords, currentWeek);
  if (
    mine.hardGhost !== undefined &&
    (out.hardGhost === undefined || mine.hardGhostNights > out.hardGhostNights)
  ) {
    out.hardGhost = mine.hardGhost;
    out.hardGhostNights = mine.hardGhostNights;
  }
  if (edits.ghostOff) {
    out.hardGhostOff = mine.hardGhostOff;
  }
  if (mine.lastRun && (!out.lastRun || mine.lastRun.at >= out.lastRun.at)) {
    out.lastRun = mine.lastRun;
  }
  for (const slot of edits.slots) {
    const id = mine.equipped.get(slot);
    if (id === undefined) {
      out.equipped.delete(slot);
    } else {
      out.equipped.set(slot, id);
    }
  }
  return out;
}

function toPlainTable(data: SavedData, previous?: unknown): object {
  // Un servidor antiguo sigue pudiendo escribir v1 sin borrar campos nuevos de otro lugar.
  const plain: Record<string, unknown> = {
    ...(typeIs(previous, 'table') ? (previous as Record<string, unknown>) : {}),
    counters: data.counters,
    records: data.records,
    hardRecords: data.hardRecords,
    hardGhost: data.hardGhost,
    hardGhostNights: data.hardGhostNights,
    hardGhostOff: data.hardGhostOff,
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
  delayed = false; // agotó los intentos de escritura y todavía hay cambios pendientes
  dirty = false;
  saving = false;
  edits = new Edits();
  saveScheduled = false;
  lastClientAchievement = 0;
  readonly pending: Array<() => void> = []; // cambios que llegaron antes de cargar

  constructor(readonly player: Player) {}
}

class CollectionService {
  // Se cargó la colección de un jugador.
  readonly loaded = new Signal<[player: Player]>();
  // Un logro nuevo (Titles lo usa para poner el título junto al nombre).
  readonly achievementGranted = new Signal<[player: Player, id: string]>();
  private store?: DataStore;
  private readonly profiles = new Map<Player, PlayerCollection>();
  private savesInProgress = 0;
  private closing = false;

  start() {
    const [ok, store] = pcall(() => DataStoreService.GetDataStore(COLLECTION_DATASTORE));
    if (ok) {
      this.store = store;
    } else {
      warn('[Collection] DataStore no disponible: nada se guarda.'); // Studio sin acceso a la API
    }

    const onPlayerAdded = (player: Player) => {
      if (!this.profiles.has(player)) {
        task.spawn(() => this.load(player));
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
      this.closing = true;
      for (const [, profile] of this.profiles) {
        task.spawn(() => this.save(profile));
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
      if (os.clock() - profile.lastClientAchievement < CLIENT_ACHIEVEMENT_COOLDOWN) {
        return;
      }
      profile.lastClientAchievement = os.clock();
      this.award(player, id);
    });
    CollectionRemotes.Equip.onServer((player, slot, id) => {
      if (
        this.isLoaded(player) &&
        typeIs(slot, 'string') &&
        SKIN_SLOTS.includes(slot as SkinSlot) &&
        typeIs(id, 'string')
      ) {
        this.equip(player, slot as SkinSlot, id);
      }
    });
  }

  // Lo que se otorga ---------------------------------------------------------------------

  award(player: Player, achievementId: string) {
    if (achievementById.has(achievementId)) {
      this.whenLoaded(player, () => this.grant(player, 'achievements', achievementId));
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
    if (!profile?.loaded || math.random() >= chance) {
      return;
    }
    const missing = COLLECTIBLES.filter((collectible) => !profile.data.collectibles.has(collectible.id));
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
      this.whenLoaded(player, () => this.grant(player, 'fragments', fragmentId));
    }
  }

  giveSkin(player: Player, skinId: string) {
    if (skinById.has(skinId)) {
      this.whenLoaded(player, () => this.grant(player, 'skins', skinId));
    }
  }

  // Petición del visitante cumplida (cuenta una vez para siempre).
  completeRequest(player: Player, requestId: string) {
    this.whenLoaded(player, () => this.grant(player, 'requests', requestId));
  }

  addCounter(player: Player, key: string, delta: number) {
    this.whenLoaded(player, (profile) => {
      profile.data.counters.set(key, (profile.data.counters.get(key) ?? 0) + delta);
      this.markDirty(profile);
    });
  }

  // Récord de noches. `score` = noches × multiplicador de modificadores (tabla aparte).
  // Cada modo tiene sus propios récords: una partida dura nunca toca los normales.
  submitRecord(player: Player, nights: number, score?: number, mode: GameMode = 'normal') {
    const week = weekKey();
    this.whenLoaded(player, (profile) => {
      const records = mode === 'hard' ? profile.data.hardRecords : profile.data.records;
      if (applyRecord(records, nights, score, week)) {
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
      if ((profile.data.equipped.get(slot) ?? '') === skinId) {
        return;
      }
      if (skinId === '') {
        profile.data.equipped.delete(slot);
      } else {
        const skin = skinById.get(skinId);
        if (!skin || skin.slot !== slot || !profile.data.skins.has(skinId)) {
          return;
        }
        profile.data.equipped.set(slot, skinId);
      }
      profile.edits.slots.add(slot);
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

  records(
    player: Player,
    mode: GameMode = 'normal',
  ): {
    best: number;
    bestScore: number;
    week?: string;
    weekBest: number;
  } {
    const records = this.recordsOf(player, mode);
    return {
      best: records.best,
      bestScore: records.bestScore,
      week: records.week,
      weekBest: records.week === weekKey() ? records.weekBest : 0,
    };
  }

  // Los récords del modo (vacíos si el perfil no está cargado).
  private recordsOf(player: Player, mode: GameMode): SavedRecords {
    const data = this.profiles.get(player)?.data;
    if (data === undefined) {
      return emptyRecords();
    }
    if (mode === 'hard') {
      return data.hardRecords;
    }
    return data.records;
  }

  ghost(player: Player): { route?: string; nights: number; off: boolean } {
    const data = this.profiles.get(player)?.data;
    return {
      route: data?.hardGhost,
      nights: data?.hardGhostNights ?? 0,
      off: data?.hardGhostOff === true,
    };
  }

  setGhost(player: Player, route: string, nights: number) {
    this.whenLoaded(player, (profile) => {
      if (
        route.size() > GHOST_MAX_BYTES ||
        nights < profile.data.hardRecords.best ||
        (profile.data.hardGhost !== undefined && nights <= profile.data.hardGhostNights)
      ) {
        return;
      }
      profile.data.hardGhost = route;
      profile.data.hardGhostNights = nights;
      this.markDirty(profile, false);
    });
  }

  setGhostOff(player: Player, off: boolean) {
    this.whenLoaded(player, (profile) => {
      if (profile.data.hardGhostOff === off) {
        return;
      }
      profile.data.hardGhostOff = off;
      profile.edits.ghostOff = true;
      this.markDirty(profile, false);
    });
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
    const profile = this.profiles.get(player);
    if (!profile?.loaded) return undefined;
    const data = profile.data;
    const counters: Record<string, number> = {};
    for (const [key, value] of data.counters) {
      counters[key] = value;
    }
    const equipped: Partial<Record<SkinSlot, string>> = {};
    for (const [slot, id] of data.equipped) {
      equipped[slot] = id;
    }
    return {
      saveState: !profile.canSave ? 'temporary' : profile.delayed ? 'delayed' : undefined,
      achievements: setToRecord(data.achievements),
      collectibles: setToRecord(data.collectibles),
      fragments: setToRecord(data.fragments),
      skins: setToRecord(data.skins),
      requests: setToRecord(data.requests),
      counters,
      records: this.records(player),
      hardRecords: this.records(player, 'hard'),
      equipped,
    };
  }

  // Por dentro -------------------------------------------------------------------------------

  // Agrega un id a un conjunto. Avisa al cliente si es nuevo. true si era nuevo.
  private grant(player: Player, set: CollectionSet, id: string): boolean {
    const profile = this.profiles.get(player);
    if (!profile?.loaded || profile.data[set].has(id)) {
      return false;
    }
    profile.data[set].set(id, true);
    this.markDirty(profile);
    const award = SETS[set].award;
    if (award) {
      CollectionRemotes.Award.fireClient(player, award, id);
    }
    if (set === 'achievements') {
      this.achievementGranted.fire(player, id);
    }
    return true;
  }

  private checkCollector(player: Player) {
    if (this.count(player, 'collectibles') >= COLLECTOR_THRESHOLD) {
      this.grant(player, 'achievements', 'coleccionista');
    }
  }

  // Los cambios que llegan antes de que cargue el perfil quedan en cola y se aplican al cargar.
  private whenLoaded(player: Player, change: (profile: PlayerCollection) => void) {
    const profile = this.profiles.get(player);
    if (!profile) {
      return;
    }
    if (profile.loaded) {
      change(profile);
    } else {
      profile.pending.push(() => change(profile));
    }
  }

  private pushSnapshot(player: Player) {
    const snapshot = this.snapshot(player);
    if (snapshot) {
      CollectionRemotes.Snapshot.fireClient(player, snapshot);
    }
  }

  private markDirty(profile: PlayerCollection, notify = true) {
    profile.dirty = true;
    if (notify) this.pushSnapshot(profile.player);
    this.scheduleSave(profile);
  }

  private scheduleSave(profile: PlayerCollection) {
    if (profile.saving || profile.saveScheduled || !profile.canSave || this.closing) {
      return;
    }
    profile.saveScheduled = true;
    task.delay(SAVE_DELAY, () => {
      profile.saveScheduled = false;
      if (this.profiles.get(profile.player) === profile && !this.closing) {
        this.save(profile);
      }
    });
  }

  private save(profile: PlayerCollection) {
    const store = this.store;
    if (!profile.canSave || profile.saving || !profile.dirty || !store) {
      return;
    }
    profile.saving = true;
    this.savesInProgress += 1;
    let failed = false;
    while (profile.dirty) {
      // UpdateAsync puede repetir la transformación. Mantener sus entradas estables mientras espera.
      const edits = profile.edits;
      profile.edits = new Edits();
      profile.dirty = false;
      const mine = sanitize(toPlainTable(profile.data));
      if (!this.write(store, profile.player.UserId, mine, edits)) {
        for (const slot of edits.slots) {
          profile.edits.slots.add(slot);
        }
        profile.edits.ghostOff = profile.edits.ghostOff || edits.ghostOff;
        profile.dirty = true;
        failed = true;
        break;
      }
      // Al salir no habrá otro temporizador. Vaciar también lo que llegó durante la escritura.
      if (!this.closing && this.profiles.get(profile.player) === profile) {
        break;
      }
    }
    this.savesInProgress -= 1;
    profile.saving = false;
    if (profile.delayed !== failed) {
      profile.delayed = failed;
      if (!this.closing && this.profiles.get(profile.player) === profile) this.pushSnapshot(profile.player);
    }
    // Tras agotar los intentos se conserva la deuda hasta el próximo cambio, salida o cierre.
    if (profile.dirty && !failed && !this.closing && this.profiles.get(profile.player) === profile) {
      this.scheduleSave(profile);
    }
  }

  private write(store: DataStore, userId: number, mine: SavedData, edits: Edits): boolean {
    const week = weekKey();
    for (let attempt = 1; attempt <= STORE_ATTEMPTS; attempt++) {
      const [ok, err] = pcall(() =>
        store.UpdateAsync(`u_${userId}`, (saved) =>
          $tuple(toPlainTable(merge(saved, mine, edits, week), saved)),
        ),
      );
      if (ok) {
        return true;
      }
      if (attempt === STORE_ATTEMPTS) {
        warn('[Collection] no se pudo guardar:', err);
      } else {
        task.wait(2 * attempt);
      }
    }
    return false;
  }

  private load(player: Player) {
    const profile = new PlayerCollection(player);
    this.profiles.set(player, profile);
    const store = this.store;
    if (store) {
      for (let attempt = 1; attempt <= STORE_ATTEMPTS; attempt++) {
        if (this.profiles.get(player) !== profile) {
          return;
        }
        const [ok, saved] = pcall(() => store.GetAsync(`u_${player.UserId}`)[0]);
        if (ok) {
          profile.data = sanitize(saved);
          profile.canSave = true;
          break;
        }
        if (attempt === STORE_ATTEMPTS) {
          warn('[Collection] no se pudo cargar a', player.Name, saved);
        } else {
          task.wait(2 * attempt);
        }
      }
    }
    if (!player.Parent || this.profiles.get(player) !== profile) {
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
