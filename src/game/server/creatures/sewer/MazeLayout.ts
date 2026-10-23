// La forma del laberinto de la alcantarilla: una cuadrícula de Config.SEWER_CELLS × SEWER_CELLS
// celdas numeradas desde (1, 1). Cada celda guarda si tiene paso hacia el este y hacia el sur
// (el oeste y el norte son el este y el sur de sus vecinas).
import * as Config from 'game/shared/Config';

export const CELLS = Config.SEWER_CELLS;
export const CELL_SIZE = Config.SEWER_CELL_SIZE;
export const ORIGIN = Config.SEWER_ORIGIN;

export interface CellOpenings {
  east: boolean;
  south: boolean;
}

export function cellKey(i: number, j: number): number {
  return i - 1 + (j - 1) * CELLS;
}

export function cellCenter(i: number, j: number): Vector3 {
  return ORIGIN.add(new Vector3((i - 0.5) * CELL_SIZE, 0, (j - 0.5) * CELL_SIZE));
}

// Recorrido en profundidad con pila: desde (1, 1) avanza a una vecina sin visitar al azar
// abriendo la pared entre las dos; si no hay, retrocede. Sale un laberinto sin ciclos.
export function carveMaze(): CellOpenings[] {
  const cells: CellOpenings[] = [];
  for (let k = 0; k < CELLS * CELLS; k++) {
    cells.push({ east: false, south: false });
  }
  const visited = new Set<number>([cellKey(1, 1)]);
  const stack: [number, number][] = [[1, 1]];
  const directions: [number, number][] = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (stack.size() > 0) {
    const [i, j] = stack[stack.size() - 1];
    const unvisited: [number, number, number, number][] = [];
    for (const [di, dj] of directions) {
      const ni = i + di;
      const nj = j + dj;
      const isInside = ni >= 1 && ni <= CELLS && nj >= 1 && nj <= CELLS;
      if (isInside && !visited.has(cellKey(ni, nj))) {
        unvisited.push([ni, nj, di, dj]);
      }
    }
    if (unvisited.size() === 0) {
      stack.pop();
      continue;
    }

    const [ni, nj, di, dj] = unvisited[math.random(0, unvisited.size() - 1)];
    if (di === 1) {
      cells[cellKey(i, j)].east = true;
    } else if (di === -1) {
      cells[cellKey(ni, nj)].east = true;
    } else if (dj === 1) {
      cells[cellKey(i, j)].south = true;
    } else {
      cells[cellKey(ni, nj)].south = true;
    }
    visited.add(cellKey(ni, nj));
    stack.push([ni, nj]);
  }
  return cells;
}

function openNeighbors(cells: CellOpenings[], i: number, j: number): [number, number][] {
  const neighbors: [number, number][] = [];
  if (cells[cellKey(i, j)].east) {
    neighbors.push([i + 1, j]);
  }
  if (cells[cellKey(i, j)].south) {
    neighbors.push([i, j + 1]);
  }
  if (i > 1 && cells[cellKey(i - 1, j)].east) {
    neighbors.push([i - 1, j]);
  }
  if (j > 1 && cells[cellKey(i, j - 1)].south) {
    neighbors.push([i, j - 1]);
  }
  return neighbors;
}

// La celda más lejana (en pasos) desde (1, 1), con una búsqueda en anchura: ahí va el premio.
export function farthestCell(cells: CellOpenings[]): [number, number] {
  const steps = new Map<number, number>([[cellKey(1, 1), 0]]);
  const queue: [number, number][] = [[1, 1]];
  let readIndex = 0;
  let farthest: [number, number] = [1, 1];
  let farthestSteps = 0;

  while (readIndex < queue.size()) {
    const current = queue[readIndex];
    readIndex += 1;
    const currentSteps = steps.get(cellKey(current[0], current[1])) ?? 0;
    if (currentSteps > farthestSteps) {
      farthest = current;
      farthestSteps = currentSteps;
    }
    for (const neighbor of openNeighbors(cells, current[0], current[1])) {
      const key = cellKey(neighbor[0], neighbor[1]);
      if (!steps.has(key)) {
        steps.set(key, currentSteps + 1);
        queue.push(neighbor);
      }
    }
  }
  return farthest;
}
