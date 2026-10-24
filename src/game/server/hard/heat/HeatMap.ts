// Mapa de calor del modo difícil (docs/modo-dificil.md, secciones 4 y 14).
// Rejilla de 96x96 celdas de 8 studs (MAP_SIZE 768) almacenada en buffers Luau u8.
// Hay un solo mapa por servidor, solo en el servidor, que se reinicia con la partida.
import { Run } from 'game/server/run/Run';
import * as Config from 'game/shared/Config';

// `digToday` cuenta los golpes de pala del día (se borra al amanecer): el umbral de «30 golpes en un día»
// se mide ahí; `dig` es la capa con decaimiento que usa el hijo para sus hábitos.
export type HeatBufferLayer = 'dig' | 'digToday' | 'route' | 'routeNightCurrent' | 'routeNightPrevious';

export const GRID_SIZE = 96;
export const CELL_COUNT = 9216; // 96 * 96
export const CELL_SIZE = Config.HardMode.HEAT_CELL_SIZE; // 8
const HALF_MAP = Config.MAP_SIZE / 2; // 384
const TOP_CELLS = Config.HardMode.HEAT_TOP_CELLS;

export interface HeatCell {
  cx: number;
  cz: number;
  value: number;
}

export interface RouteWindow {
  cx: number;
  cz: number;
  sum: number;
}

function createLayerBuffer(): buffer {
  const buf = buffer.create(CELL_COUNT);
  assert(buffer.len(buf) === CELL_COUNT);
  return buf;
}

class HeatMapSystem {
  private started = false;

  private readonly buffers: Record<HeatBufferLayer, buffer> = {
    dig: createLayerBuffer(),
    digToday: createLayerBuffer(),
    route: createLayerBuffer(),
    routeNightCurrent: createLayerBuffer(),
    routeNightPrevious: createLayerBuffer(),
  };

  private readonly hideUsesMap = new Map<string, number>();
  private readonly returnHoursMap = new Map<number, Map<number, number>>(); // userId -> (night -> clockHour)

  private readonly topCache = new Map<HeatBufferLayer, HeatCell[]>();
  private readonly topCacheDirty = new Map<HeatBufferLayer, boolean>();

  start() {
    if (this.started) {
      return;
    }
    this.started = true;
    Run.restarted.connect(() => this.clear());
  }

  // Conversión de coordenadas de mundo a celda [0..95].
  cellOf(worldPos: Vector3): [cx: number, cz: number] {
    const cx = math.clamp(math.floor((worldPos.X + HALF_MAP) / CELL_SIZE), 0, GRID_SIZE - 1);
    const cz = math.clamp(math.floor((worldPos.Z + HALF_MAP) / CELL_SIZE), 0, GRID_SIZE - 1);
    return [cx, cz];
  }

  // Centro de la celda en coordenadas de mundo (Y = 0).
  cellToWorld(cx: number, cz: number): Vector3 {
    const wx = -HALF_MAP + (cx + 0.5) * CELL_SIZE;
    const wz = -HALF_MAP + (cz + 0.5) * CELL_SIZE;
    return new Vector3(wx, 0, wz);
  }

  // --- Capas de buffer ---

  add(layer: HeatBufferLayer, cx: number, cz: number, amount = 1) {
    if (cx < 0 || cx >= GRID_SIZE || cz < 0 || cz >= GRID_SIZE) {
      return;
    }
    const idx = cz * GRID_SIZE + cx;
    const buf = this.buffers[layer];
    const current = buffer.readu8(buf, idx);
    buffer.writeu8(buf, idx, math.min(255, current + amount));
    this.topCacheDirty.set(layer, true);
  }

  // Un golpe de pala: suma a la capa con decaimiento y al contador del día.
  addDig(cx: number, cz: number) {
    this.add('dig', cx, cz, 1);
    this.add('digToday', cx, cz, 1);
  }

  addNightRoute(cx: number, cz: number, amount = 1) {
    this.add('route', cx, cz, amount);
    this.add('routeNightCurrent', cx, cz, amount);
  }

  get(layer: HeatBufferLayer, cx: number, cz: number): number {
    if (cx < 0 || cx >= GRID_SIZE || cz < 0 || cz >= GRID_SIZE) {
      return 0;
    }
    return buffer.readu8(this.buffers[layer], cz * GRID_SIZE + cx);
  }

  // --- Capas asociativas ---

  addHide(hideId: string, _player?: Player) {
    const current = this.hideUsesMap.get(hideId) ?? 0;
    this.hideUsesMap.set(hideId, current + 1);
  }

  hideUses(hideId: string): number {
    return this.hideUsesMap.get(hideId) ?? 0;
  }

  recordReturn(userId: number, night: number, clockHour: number) {
    let playerMap = this.returnHoursMap.get(userId);
    if (!playerMap) {
      playerMap = new Map();
      this.returnHoursMap.set(userId, playerMap);
    }
    playerMap.set(night, clockHour);
  }

  getReturn(userId: number, night: number): number | undefined {
    return this.returnHoursMap.get(userId)?.get(night);
  }

  // --- Consultas de zona ---

  zoneSum(layer: HeatBufferLayer, cx: number, cz: number, radius = 1): number {
    let sum = 0;
    const buf = this.buffers[layer];
    const minX = math.max(0, cx - radius);
    const maxX = math.min(GRID_SIZE - 1, cx + radius);
    const minZ = math.max(0, cz - radius);
    const maxZ = math.min(GRID_SIZE - 1, cz + radius);
    for (let z = minZ; z <= maxZ; z++) {
      const rowOffset = z * GRID_SIZE;
      for (let x = minX; x <= maxX; x++) {
        sum += buffer.readu8(buf, rowOffset + x);
      }
    }
    return sum;
  }

  twoNightRouteWindowSum(cx: number, cz: number): number {
    let sum = 0;
    const curBuf = this.buffers.routeNightCurrent;
    const prevBuf = this.buffers.routeNightPrevious;
    const minX = math.max(0, cx - 1);
    const maxX = math.min(GRID_SIZE - 1, cx + 1);
    const minZ = math.max(0, cz - 1);
    const maxZ = math.min(GRID_SIZE - 1, cz + 1);
    for (let z = minZ; z <= maxZ; z++) {
      const rowOffset = z * GRID_SIZE;
      for (let x = minX; x <= maxX; x++) {
        const idx = rowOffset + x;
        sum += buffer.readu8(curBuf, idx) + buffer.readu8(prevBuf, idx);
      }
    }
    return sum;
  }

  bestRouteWindow(): RouteWindow {
    let bestSum = 0;
    let bestCx = math.floor(GRID_SIZE / 2);
    let bestCz = math.floor(GRID_SIZE / 2);
    for (let z = 1; z < GRID_SIZE - 1; z++) {
      for (let x = 1; x < GRID_SIZE - 1; x++) {
        const sum = this.twoNightRouteWindowSum(x, z);
        if (sum > bestSum) {
          bestSum = sum;
          bestCx = x;
          bestCz = z;
        }
      }
    }
    return { cx: bestCx, cz: bestCz, sum: bestSum };
  }

  // La celda pisada con menos calor (las de 0 no cuentan: ahí no hubo a nadie).
  quietest(layer: HeatBufferLayer): HeatCell | undefined {
    const buf = this.buffers[layer];
    let best = 256;
    let found: HeatCell | undefined;
    for (let idx = 0; idx < CELL_COUNT; idx++) {
      const value = buffer.readu8(buf, idx);
      if (value > 0 && value < best) {
        best = value;
        found = { cx: idx % GRID_SIZE, cz: math.floor(idx / GRID_SIZE), value };
      }
    }
    return found;
  }

  // Top 5 celdas con más calor en la capa.
  top5(layer: HeatBufferLayer): HeatCell[] {
    if (this.topCacheDirty.get(layer) !== false) {
      this.refreshTopCache(layer);
    }
    return this.topCache.get(layer) ?? [];
  }

  refreshTopCache(layer?: HeatBufferLayer) {
    if (layer !== undefined) {
      this.refreshLayerTop(layer);
    } else {
      for (const [key] of pairs(this.buffers)) {
        this.refreshLayerTop(key as HeatBufferLayer);
      }
    }
  }

  private refreshLayerTop(layer: HeatBufferLayer) {
    const buf = this.buffers[layer];
    const top: HeatCell[] = [];
    for (let idx = 0; idx < CELL_COUNT; idx++) {
      const val = buffer.readu8(buf, idx);
      if (val === 0) {
        continue;
      }
      const cz = math.floor(idx / GRID_SIZE);
      const cx = idx % GRID_SIZE;
      if (top.size() < TOP_CELLS) {
        top.push({ cx, cz, value: val });
        top.sort((a, b) => a.value > b.value); // mayor a menor
      } else if (val > top[TOP_CELLS - 1].value) {
        top[TOP_CELLS - 1] = { cx, cz, value: val };
        top.sort((a, b) => a.value > b.value); // mayor a menor
      }
    }
    this.topCache.set(layer, top);
    this.topCacheDirty.set(layer, false);
  }

  // --- Decaimiento y reinicio ---

  decay() {
    const factor = 1 - Config.HardMode.HEAT_DECAY;
    const decayLayers: HeatBufferLayer[] = ['dig', 'route'];
    for (const layer of decayLayers) {
      const buf = this.buffers[layer];
      for (let i = 0; i < CELL_COUNT; i++) {
        const val = buffer.readu8(buf, i);
        if (val > 0) {
          buffer.writeu8(buf, i, math.floor(val * factor));
        }
      }
      this.topCacheDirty.set(layer, true);
    }

    // El contador de golpes del día empieza de cero cada día
    buffer.fill(this.buffers.digToday, 0, 0, CELL_COUNT);
    this.topCacheDirty.set('digToday', true);

    // Los usos de escondite también pierden fuerza (un hábito viejo se olvida).
    // La capa de regreso guarda horas del reloj, no conteos: no decae, se sobrescribe cada noche.
    for (const [hideId, uses] of this.hideUsesMap) {
      this.hideUsesMap.set(hideId, math.floor(uses * factor));
    }

    // Rotación de buffers de noche
    buffer.copy(this.buffers.routeNightPrevious, 0, this.buffers.routeNightCurrent, 0, CELL_COUNT);
    buffer.fill(this.buffers.routeNightCurrent, 0, 0, CELL_COUNT);
    this.topCacheDirty.set('routeNightCurrent', true);
    this.topCacheDirty.set('routeNightPrevious', true);
  }

  clear(layer?: 'dig' | 'route') {
    if (layer !== undefined) {
      const buf = this.buffers[layer];
      buffer.fill(buf, 0, 0, CELL_COUNT);
      this.topCache.set(layer, []);
      this.topCacheDirty.set(layer, false);
      return;
    }

    for (const [_, buf] of pairs(this.buffers)) {
      buffer.fill(buf, 0, 0, CELL_COUNT);
    }
    this.hideUsesMap.clear();
    this.returnHoursMap.clear();
    for (const [key] of pairs(this.buffers)) {
      const l = key as HeatBufferLayer;
      this.topCache.set(l, []);
      this.topCacheDirty.set(l, false);
    }
  }
}

export const HeatMap = new HeatMapSystem();
