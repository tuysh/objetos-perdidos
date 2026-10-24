// Las 20 notas de Sol sobre hábitos (docs/modo-dificil.md, sección 10), literales.
// Sol es una cosa: ninguna usa género. El servidor rellena los campos con datos de la partida.

export const SOL_HABIT_NOTES: readonly string[] = [
  'Otra vez en {zona}. Ya cavaste ahí {veces} veces. Ya lo sabe.',
  'Te escondes en {escondite} como si fuera tuyo. Ya no lo es.',
  'Vuelves al refugio a las {hora}. Siempre a las {hora}. Alguien te espera en la puerta.',
  'El camino de {zona} ya está gastado de tanto que lo pisas.',
  '{veces} veces en {escondite}. Busca otro lugar para tener miedo.',
  'Cuando te asustas, corres hacia {zona}. Lo vi. Lo vio.',
  'Subes a {lugar_alto} y esperas. Abajo también se puede esperar.',
  'Eco ladró {veces} veces anoche. Ya no le cree.',
  'Noche {noche}. Sigues aquí. Qué terquedad.',
  'Cavas más cuando llueve. Lo anotó.',
  'Tu bolsa pesa. Huele a todo lo que juntaste.',
  'Siempre prendes la lámpara en {zona}. Ahí te encuentra.',
  'Otra vez la trampa en {zona}. Ya camina alrededor.',
  'Vendes y sales corriendo. La campana de la tienda se oye lejos.',
  'Nunca vas a {zona_fria}. Por eso ahí no hay nada que aprender. Todavía.',
  'Te quedan {velas} velas. Cuéntalas otra vez.',
  'Siempre la misma salida del refugio. Hoy la miró mucho tiempo.',
  'Récord: {record}. Esta noche no lo vas a romper. O sí.',
  'Anoche te quedaste {segundos} segundos sin moverte en {escondite}. Contó cada uno.',
  'Te agachas cuando pasa cerca. Ya aprendió a mirar abajo.',
];

// Índice de línea (1..20) de cada hábito. Varias líneas comparten el calor de su hábito.
export const HABIT_LINES = {
  dig: [1],
  route: [4, 6, 12, 15],
  hide: [2, 5, 19],
  return: [3, 17],
  high: [7, 20],
  decoy: [8],
  general: [9, 18],
} as const;

export function fillHabit(template: string, fields: Record<string, string>): string {
  let text = template;
  for (const [key, value] of pairs(fields)) {
    const [replaced] = text.gsub(`{${key}}`, value);
    text = replaced;
  }
  return text;
}
