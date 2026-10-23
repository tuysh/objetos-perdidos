// Textos del mazo de eventos (docs/diseno-loop.md, sección 6). Los muestra client/EventCardUi
// (la tarjeta del amanecer o del atardecer) y los avisos de server/events/*.
// Los de historia se anuncian como rumor, nunca con su explicación (regla de Paco).
// Sol es una cosa: nunca "él" ni "ella".

export interface EventCard {
  name: string;
  rumor: string;
}

// [id] = { name, rumor } · el id es el de Config.CARDS
const cards: Record<string, EventCard> = {
  Tranquilo: {
    name: 'Día tranquilo',
    rumor: 'Hoy no pasa nada. Eco tiene ganas de hablar.',
  },
  Lluvia: {
    name: 'Lluvia de cosas',
    rumor: 'Anoche llovieron cosas. Están tiradas por todo el campo.',
  },
  Pago: {
    name: 'Día de pago',
    rumor: 'Hoy todo se vende más caro. No preguntes por qué.',
  },
  Habitacion: {
    name: 'Una puerta amarilla',
    rumor: 'Uno de los marcos del campo huele a alfombra húmeda.',
  },
  Alcantarilla: {
    name: 'Huele a óxido',
    rumor: 'Hay una tapa oxidada en algún lugar del campo.',
  },
  Cartero: {
    name: 'Correo',
    rumor: 'El Cartero está en su puesto. Trae un encargo.',
  },
  Oculista: {
    name: 'Revisión',
    rumor: 'La Oculista abrió su consulta. No parpadea.',
  },
  Visitante: {
    name: 'Alguien con frío',
    rumor: 'Esta noche alguien va a tocar la puerta del refugio.',
  },
  Pasillo: {
    name: '204',
    rumor: 'Una de las puertas del campo da a un pasillo.',
  },
  Estatica: {
    name: 'Estática',
    rumor: 'El detector no se oye hoy. Las pantallas tampoco.',
  },
  LugarVerde: {
    name: 'Pasto más verde',
    rumor: 'Hay un parche de pasto demasiado verde.',
  },
  EcoPerdido: {
    name: '¿Dónde está Eco?',
    rumor: 'Eco no estaba al amanecer. Se le oye a lo lejos.',
  },
  Nido: {
    name: 'El nido',
    rumor: 'El pasto negro se abrió. Algo respira debajo.',
  },
  Robo: {
    name: 'Faltan cosas',
    rumor: 'Al atardecer algo va a faltar en el refugio.',
  },
  Madruga: {
    name: 'El hijo madruga',
    rumor: 'Hoy oscurece antes.',
  },
  SeBusca: {
    name: 'SE BUSCA',
    rumor: 'Alguien pegó carteles en los postes.',
  },
  Televisores: {
    name: 'Noticias',
    rumor: 'Los televisores del campo están encendidos.',
  },
  MesaTres: {
    name: 'Alguien puso la mesa',
    rumor: 'La mesa del refugio amaneció puesta para tres.',
  },
  Llamada: {
    name: '3:17',
    rumor: 'Esta noche va a sonar el teléfono.',
  },
  Batida: {
    name: 'La batida',
    rumor: 'Los Otros caminan en fila. Buscan algo.',
  },
  Piscina: {
    name: 'La piscina',
    rumor: 'La piscina vacía amaneció llena.',
  },
  Vigilia: {
    name: 'Vigilia',
    rumor: 'Alguien dejó velas alrededor del refugio.',
  },
  Pala: {
    name: 'La pala del cobertizo',
    rumor: 'Tu pala no es tu pala hoy.',
  },
  DiaSinFin: {
    name: 'El día que no termina',
    rumor: 'Hoy no va a oscurecer. Busca la sombra.',
  },
  Cuerpo: {
    name: 'Ropa en el pasto',
    rumor: 'Hay ropa en el campo. Es de tu talla.',
  },
};

export const EventCopy = {
  cards,

  // Avisos de cada evento (server/events/*).
  lines: {
    tranquilo: 'Eco está de buen humor.',
    habitacionEnter: 'Adentro el tiempo de afuera corre más rápido.',
    pasilloStamp: 'Tienes la Estampilla del Pasillo. El Cartero la querría.',
    pasilloRun: 'Algo corre detrás de esa puerta.',
    estatica: 'El detector solo hace ruido.',
    verdeBreath: 'Bajo la tierra se oye una respiración.',
    verdeDig: 'Esto se cava despacio. Seis golpes.',
    ecoGone: 'Eco no está. A lo lejos alguien repite lo que hiciste.',
    ecoFound: 'Encontraste a Eco. Te estaba esperando, dice.',
    roboGone: (partName: string) => {
      return `Falta ${partName} en el refugio. Hay un destello en el campo.`;
    },
    roboKept: (partName: string) => {
      return `${partName} sigue tirada en el campo. Ahora hay que repararla.`;
    },
    madruga: 'Oscurece antes. El aviso fue corto.',
    poster: (money: number) => {
      return `Arrancaste un cartel (+$${money}).`;
    },
    posterAll: (bonus: number) => {
      return `Ya no queda ningún cartel (+$${bonus}).`;
    },
    tvWatch: 'No te muevas. Las noticias van a terminar.',
    tvMap: 'El noticiero mostró un mapa borroso. Hay una zona marcada.',
    plateTaken: 'Te llevaste el tercer plato.',
    plateLeft: 'Dejaste el plato. A mediodía, Eco trajo algo.',
    phoneRing: 'Suena el teléfono del refugio.',
    phoneStay:
      '«911, ¿cuál es su emergencia?» Nadie habla. Al fondo, una nana.',
    phoneHang: 'Colgaron. El teléfono queda tibio.',
    phoneComing: 'Algo viene al refugio.',
    poolDive: 'Bajo el agua oscura algo brilla.',
    poolPrize: 'Lo que brillaba en el fondo ya es tuyo.',
    candleOut: 'Una vela se apagó.',
    candleLit: 'Encendiste la vela.',
    candlesAll: 'Las cinco velas están encendidas.',
    shovelSwap: 'Tu pala ahora es la pala del cobertizo. Cava en un golpe.',
    burnStart: 'La luz quema. Ve de sombra en sombra.',
    burning: 'Te quemas. Busca sombra.',
    bodyFound: 'La ropa se desinfla despacio. En el bolsillo hay algo.',
    bodyNoGift: 'nada',
    // gift = nombre de la mejora (o bodyNoGift)
    bodyGift: (money: number, gift: string) => {
      return `En la bolsa había $${money} y algo que te hizo más fuerte: ${gift}.`;
    },
  },

  // Prompts de los objetos de evento (server/cycle/events/*).
  prompts: {
    posterTear: 'Arrancar',
    plateTake: 'Quitar el tercer plato',
    poolShine: 'Sacar lo que brilla',
    candleLight: 'Encender',
    candleObject: 'Vela',
    bodyTouch: 'Tocar',
  },

  // Votos de los eventos: { pregunta, opciones }
  votes: {
    visitorKnock: {
      question: 'Algo toca la puerta del refugio. ¿Lo dejan entrar?',
      options: [
        {
          id: 'yes',
          label: 'Abrir',
        },
        {
          id: 'no',
          label: 'No abrir',
        },
      ],
    },
    phone: {
      question: 'Suena el teléfono. ¿Contestan?',
      options: [
        {
          id: 'stay',
          label: 'Quedarse en la línea',
        },
        {
          id: 'hang',
          label: 'Colgar',
        },
      ],
    },
  },

  // Cartel SE BUSCA (SurfaceGui)
  poster: {
    title: 'SE BUSCA',
    body: 'Visto por última vez: en casa.\nInformes al 204.',
  },
  tvNews: [
    'ÚLTIMA HORA',
    'SIGUE LA BÚSQUEDA',
    'DOS PADRES PIDEN AYUDA',
    'EL CAMPO, ZONA CERO',
  ],
};
