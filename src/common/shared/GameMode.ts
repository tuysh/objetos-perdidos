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
