// Frases sueltas de Sol (chat falso o susurro). Las elige client/SolMessages.
//
// %s se sustituye por el nombre de un objeto que todavía falta (Config.LOST_ITEMS); lo hace
// SolMessages con gsub, por eso aquí es texto plano. En el tramo late el código pasa ese nombre
// a mayúsculas antes de sustituir. Sol es una cosa: estas líneas no llevan género.

export const SolAmbient = {
  early: [
    'Sol te mira trabajar.',
    'Sol está contando. Sol cuenta mal.',
    'Sol guarda sitio para sus cosas.',
  ],

  mid: [
    'Sol está llorando sin sus cosas.',
    '¿Por qué tardas? Sol ya no tiene dónde guardar las lágrimas.',
    'Sol no puede dormir. Sol no sabe dormir. Sol lo intenta.',
    'Sol te vio pasar por donde estaba %s. Sol lo recuerda.',
  ],

  late: [
    'SOL NO PUEDE DORMIR SIN %s',
    'DEVUÉLVELO DEVUÉLVELO DEVUÉLVELO',
    'SOL SOL SOL SOL NO PARES',
    '%s. %s. %s. TE LO PIDE SOL.',
    'LA LUNA LLORA Y SOL NO TIENE %s',
    'SOL YA NO RECUERDA SU CARA. AYÚDALE',
  ],

  // Cuando ya no falta ningún objeto.
  silence:
    'Sol dejó de llorar. Sol guarda silencio. <i>Sol no te perdona que tardaras.</i>',

  // Si no hay nombres que faltan pero el tramo igual pide un hueco.
  fallbackItem: 'SUS COSAS',

  // Al encontrar un objeto (no usa %s).
  onFound: [
    'Sol dejó de llorar un momento.',
    'Sol lo sintió volver. Sol quiere más.',
    'Gracias. <i>Faltan.</i>',
  ],
};
