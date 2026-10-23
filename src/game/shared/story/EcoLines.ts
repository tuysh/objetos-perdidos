// Lo que dice Eco. Lo habla server/Companion (globo sobre la cabeza, no el cuadro de diálogo).
//
// Formato (lo interpreta Companion, aquí es texto plano):
//   %n     se cambia por el DisplayName de quien acompaña.
//   a|b    Eco dice "a" y, unos segundos después, "b" (suele contradecirse).
//          La barra es parte del formato: no la uses dentro de una frase normal.
//
// deform[etapa - 1] son frases tras salir de la alcantarilla (5 etapas, docs/diseno-loop.md 16.3).
// La etapa 1 es deform[0]. Companion.deform dice siempre la primera frase de la etapa nueva.

export const EcoLines = {
  ambient: [
    '%n, ¿por qué caminas así?',
    '%n. %n. Solo quería decirlo.',
    '¿Quién te puso %n? No te queda.',
    'Si oyes tu nombre, no contestes, %n.',
    'Sol no tiene cara. Sol tiene muchas.',
    'Sol lo quiere de vuelta. Todo. También a ti.',
    'Sol no duerme. Sol espera.',
    'Lo de Sol huele a leche tibia.',
    'Sonríe. Sol está mirando.',
    'Esa casa es tuya. ¿No te acuerdas?',
    'En la casa de la colina hay una luz. Nadie la prendió.',
    'No vayas a la casa. Ya estás en la casa.',
    'Antes había más gente aquí. Se fueron caminando hacia la casa.',
    'Hay una puerta en la colina. No tiene pared.',
    'Me gusta estar contigo.|Nunca dije eso.',
    'Ya encontramos todo.|No. No encontramos nada.',
    'Estoy detrás de ti.|Perdón. Estoy delante.',
    'Juguemos a que no estoy.|Perdiste.',
    'Cierra los ojos y cuenta hasta diez.|No me moví. Te lo juro.',
    '...',
    '...',
    '. . .',
    'Hoy es martes. Siempre es martes.',
    'El cielo está demasiado bonito. No debería.',
    'Ese árbol estaba más lejos ayer.',
    'La hierba está tibia. Como si alguien acabara de levantarse.',
    'Me acuerdo de este sitio. Nunca estuve aquí.',
    'Las 3:17. Otra vez las 3:17.',
    'Cuento tus pasos. Ibas por el 4.000. Otra vez el 1.',
    '¿Por qué parpadeas tan seguido?',
    'Tu sombra se movió primero.',
    'No me mires mientras camino.',
    'Aquí el eco llega antes que la voz. Yo soy el eco.',
    'Tengo tu voz guardada. Por si acaso.',
    'Si te quedas quieto, el lugar te encuentra.',
    'No es el viento.',
    'Sol me salvó. Por eso estoy aquí. Por eso tú estás aquí.',
    'Antes no tenía forma. Sol me prestó esta.',
    'Le debo todo a Sol. Tú también, pero aún no lo sabes.',
    'Sol me sacó del agua roja. No le digas que te lo conté.',
    'Cuando Sol me salvó, dejó de salvar a otro.',
    'Sol me salvó y yo no pedí que lo hiciera.',
    'Estaba debajo de todo. Sol metió la mano y me sacó. Estaba tibia.',
    'Por Sol camino. Por Sol hablo. Por Sol te sigo.',
    'Sol salvó a uno. Los demás seguimos esperando.',
    'Si Sol llora, es porque me salvó a mí y no al otro.',
  ],

  moon: [
    'No mires la Luna. Yo no quiero irme.',
    'La Luna sabe mi nombre. No se lo digas.',
    'Si miras arriba esta noche, me apago.',
    'La Luna no es la Luna. Es un ojo de lado.',
  ],

  // Una fila por etapa de deformidad (1 a 5). La primera frase de cada fila es la de Paco.
  deform: [
    [
      'Volviste.',
      'Me estiré para verte mejor, %n.',
      'Sol me salvó así. Con el cuello largo.',
    ],
    [
      '¿Así se ve mejor?',
      'Ladeado se ve más el cielo.',
      'No me enderezes, %n.',
    ],
    [
      'Huelo a piscina.',
      'Estoy mojado por dentro.',
      'El agua quieta me conoce.',
    ],
    [
      'Para cargar más cosas.',
      'Tengo más brazos. No sé de quién son.',
      'Sol me dio la forma. Yo le puse los brazos.',
    ],
    [
      '¿Por qué me miras así? Así me hiciste.',
      'La otra cabeza no habla. Escucha.',
      'Cada vez que subes, yo bajo un poco.',
    ],
  ],

  stare: [
    '¿Por qué te detuviste?',
    '...',
    '%n.',
    'Sigo aquí.',
    'Te estoy viendo pensar.',
  ],
  send: [
    'Voy. No me sigas.',
    'Hay algo tirado allá. Lo traigo.',
    'Eso es tuyo. Ahora es tuyo.',
  ],
  fetchNone: 'No hay nada que traer. Nada tirado. Nada.',
  fetchBack: 'Te traje esto. Estaba tibio.',
  fetchRest: (secondsLeft: number) => {
    return `Eco está cansado de cargar (${secondsLeft}s)`;
  },
  bring: 'Te traje algo. No preguntes de dónde.',
  sniffLost: 'Aquí. Esto huele a Sol.',
  dusk: [
    'Ya va a oscurecer. Vamos al refugio, %n.',
    'Las luces. Las luces, %n.',
    'No quiero estar afuera cuando llegue.',
  ],
  lost: [
    'Cavaste. Cavaste. Cavaste.',
    'Vendiste. Vendiste.',
    '%n. %n. ¿Dónde estás, %n?',
    'Aquí. Estoy aquí. No, aquí.',
  ],
  found: 'Me encontraste. Yo no estaba perdido.',
  truthStare: 'Te estoy viendo pensar en la verdad.',

  sniffEmpty: 'No huele a nada. Nada huele a nada.',
  sniffStart: '*olfatea* ...por aquí.',
  sniffFound: 'Aquí. Huele a ayer.',
  sniffRest: (secondsLeft: number) => {
    return `Eco necesita descansar la nariz (${secondsLeft}s)`;
  },

  dayTwoNote: 'Sol dejó otra nota. No la leas en voz alta.',
  nightLeave: 'Voy a esperar en el pasillo.',
  moonBroken: 'Algo se rompió en el pasillo.',
  nameTag: 'Eco',

  // Eco repite la última acción del jugador. Las claves son nombres de RemoteEvent.
  actions: {
    Dig: 'Cavaste',
    Sell: 'Vendiste',
    Buy: 'Compraste',
    AddMarker: 'Marcaste',
  } as Record<string, string>,
  jumped: 'Saltaste',

  promptSend: 'Traer',
  promptSniff: 'Olfatear',
};
