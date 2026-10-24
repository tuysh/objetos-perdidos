// Título del modo difícil junto al nombre ("Insomnio", "Presa difícil", "Noche eterna"). El servidor
// lo escribe en un atributo del Player (common/server/Titles.ts) y el cliente lo lee para la
// etiqueta de nombre. Está en common porque lo usan los dos places; el resto de atributos del
// Player son del juego (game/shared/WorldState.ts).

const TITLE_ATTRIBUTE = 'Title';

export function readTitle(player: Player): string | undefined {
  const value = player.GetAttribute(TITLE_ATTRIBUTE);
  return typeIs(value, 'string') && value !== '' ? value : undefined;
}

export function writeTitle(player: Player, title: string | undefined) {
  player.SetAttribute(TITLE_ATTRIBUTE, title);
}

export function onTitleChanged(player: Player, callback: (title: string | undefined) => void) {
  return player.GetAttributeChangedSignal(TITLE_ATTRIBUTE).Connect(() => callback(readTitle(player)));
}
