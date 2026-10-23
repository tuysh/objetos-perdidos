// Visión de la luna roja y la carta que deja el Cartero.
// Las muestra client/VisionUi. El servidor solo avisa (Remotes.Vision / Remotes.Letter).
// La carta usa RichText (<s> tachado).

export const Visions = {
  wake: 'Despertar', // el botón al final de la visión

  moon: [
    'Sol y la Luna tuvieron un bebé.',
    'El bebé no tenía cara. Tenía todo lo demás.',
    'Sol, que tiene muchas, le dio una de las suyas. Sol no la echó de menos. Sol la echa de menos.',
    'La Luna lloró. Lloró tanto que el bebé aprendió a caminar sobre las lágrimas. Solo de noche.',
    'Ya no es un bebé. Sigue siendo un bebé.',
    'Se lleva las cosas. Las cosas de Sol, las de todos. Para que Sol no deje nunca de buscar.',
    'Sol no deja de buscar. Eso es lo único que Sol sabe hacer bien.',
    'Nadie ha visto su cara. Todos han visto su cara.',
    'Ahora también te está buscando a ti.',
    '¿Lo vas a cuidar?',
  ],

  letterTitle: 'Carta de amor a Sol',

  letter:
    'Mi querido Sol:\n\n' +
    'Te escribo porque hoy me atreví a mirarte de frente. <s>Eres demasiado grande.</s> Eres lo más hermoso que he visto.\n\n' +
    'Guardaré esto en un sobre, y el sobre en un bolsillo, y el bolsillo en un lugar al que nadie llega. <s>Nunca lo enviaré.</s> Lo enviaré mañana.\n\n' +
    'Dicen que la Luna llora por las noches. Yo creo que llora por ti. <s>Yo creo que llora por mí.</s>\n\n' +
    'Si algún día tienen un bebé, prométeme que le darán un nombre antes que una cara. <s>Prométeme que sabrás cuál es.</s>\n\n' +
    'Te esperaré cuando vuelvas a tener cara. Mientras tanto, <s>no me busques</s> búscame.\n\n' +
    'Tuyo, de quien ya no recuerdas.\n\n' +
    'P.D.: el bebé está en la puerta. Tiene mi letra.',
};
