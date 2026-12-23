// Modo de la partida (docs/modo-dificil.md). Se elige en el lobby, viaja en el TeleportData y el
// servidor del juego lo fija una sola vez: no cambia mientras el servidor vive.
// Está en common porque el lobby lo manda y el juego lo recibe.

export type GameMode = 'normal' | 'hard';

export const GAME_MODES: GameMode[] = ['normal', 'hard'];

// Modo que usa Studio cuando no hay TeleportData ni el atributo "StudioMode" en workspace.
// Para probar el modo difícil sin lobby: en la barra de comandos (modo edición)
//   workspace:SetAttribute("StudioMode", "hard")
// y se queda guardado en el place. Esta constante es solo el valor de respaldo.
export const STUDIO_MODE: GameMode = 'normal';

// Cualquier cosa que no sea un modo conocido cuenta como normal (lo manda el cliente).
export function parseMode(value: unknown): GameMode {
  if (typeIs(value, 'string') && (GAME_MODES as string[]).includes(value)) {
    return value as GameMode;
  }
  return 'normal';
}

// La exploración usa su propio álbum y su propio final. GameMode solo rige la supervivencia.
export type Destination = 'dream' | GameMode;
export const DEFAULT_DESTINATION: Destination = 'dream';
export const DESTINATIONS: Destination[] = ['dream', ...GAME_MODES];

export type Trip = { mode: 'dream'; beds: number } | { mode: GameMode; mods: string[] };

export function isDestination(value: unknown): value is Destination {
  return typeIs(value, 'string') && (DESTINATIONS as string[]).includes(value);
}

export function tripFor(mode: Destination, beds: number, mods: string[]): Trip {
  if (mode === 'dream') {
    return { mode, beds: beds === 2 || beds === 4 || beds === 6 ? beds : 1 };
  }
  return { mode, mods };
}

// Los viajes antiguos de supervivencia siguen siendo válidos. Solo el vestíbulo o Studio
// pueden elegir el capítulo. El servidor de la partida filtra los modificadores por catálogo.
export function readTrip(data: unknown, studio?: unknown): Trip {
  if (!typeIs(data, 'table')) {
    return tripFor(isDestination(studio) ? studio : 'normal', 1, []);
  }
  const { mode, beds, mods } = data as { mode?: unknown; beds?: unknown; mods?: unknown };
  const chosen = mode === 'dream' ? mode : parseMode(mode);
  const ids: string[] = [];
  if (chosen !== 'dream' && typeIs(mods, 'table')) {
    for (const [, id] of pairs(mods as Record<string, unknown>)) {
      if (typeIs(id, 'string') && !ids.includes(id)) {
        ids.push(id);
      }
    }
  }
  return tripFor(chosen, typeIs(beds, 'number') ? beds : 1, ids);
}
