// Textos del lugar: letreros, pasillo, habitación amarilla, borde del mapa, fallos de interfaz.
// Quién los usa: server/Liminal, client/Border, client/Glitches, server/World y
// shared/appearances/Refuge (el campamento).

export const POOL_CLOSED = 'CERRADO DESDE 1996';

export const WorldCopy = {
  // El campamento: carteles de las estaciones y lo que dice cada prompt.
  refuge: {
    shopSign: 'TIENDA',
    shopSignSmall: 'abierto siempre',
    sellSign: 'OBJETOS\nPERDIDOS',
    sellFlag: 'se compran',
    mapHere: 'AQUÍ ESTÁS',
    mapUnknown: '???',

    shopLabel: 'Tienda',
    mapLabel: 'Mapa',
    sellLabel: 'Vender',
    sellAction: 'Vender la bolsa',
    noteAction: 'Leer nota',
    tableLabel: 'Sol',
    deliverAction: 'Entregar a Sol',
    deliverNothing: 'No traes nada de Sol.',
    albumAction: 'Álbum',
    potAction: (amount: number) => `Donar $${amount} al bote`,
    potPoor: 'No te alcanza.',
    potDonated: (playerName: string, amount: number, potTotal: number) =>
      `${playerName} donó $${amount} al bote del refugio (hay $${potTotal}).`,
    lightsOff: 'Apagar las luces',
    lightsOn: 'Encender las luces',
    stolenTake: 'Cargar',
    stolenCarry: 'Llévala al refugio.',
    stolenBack: (playerName: string, partName: string) => `${playerName} devolvió ${partName} al refugio.`,
  },

  // Letreros del campo. server/Liminal elige uno al azar al colocar un poste.
  signs: [
    'NO ESTÁS PERDIDO',
    'VUELVE ANTES DE QUE VUELVA',
    'ESTO YA PASÓ',
    'SOL TE ESPERA',
    'NO HAY NADA DETRÁS DE TI',
    '¿RECUERDAS ESTE LUGAR?',
    'SALIDA',
    POOL_CLOSED,
    'SONRÍE',
    'NO MIRES ARRIBA',
    'YA ESTUVISTE AQUÍ',
    'LA PISCINA SIGUE LLENA',
    'PROHIBIDO RECORDAR',
    'TU ECO TAMBIÉN LO VIO',
    '3:17',
  ],

  // Al cruzar una puerta del campo hacia la habitación (una frase al azar).
  doorEntry: [
    'Este no es el mismo lugar.',
    'Ya habías estado aquí.',
    'Esta puerta estaba cerrada hace un momento.',
    'Alguien dejó la luz encendida.',
    'Huele a verano de hace años.',
    'Eco no quiere entrar.',
  ],

  pocketEnter: 'Esto no estaba en el mapa.',
  pocketNote: 'SOL ESTUVO AQUÍ. O ESTARÁ.',
  pocketLightsOut: 'Las luces de la habitación se apagaron. Ya no estabas ahí.',

  hallEnter: 'El pasillo no termina. O sí.',
  hallGift: 'ALGUIEN DEJÓ ESTO PARA TI',
  hallDoorNumber: '204',
  hallAreYou: '¿ERES TÚ?',
  hallLastDoor: 'La última puerta daba al refugio. Siempre dio al refugio.',
  hallFakeDoors: [
    'Cerrada.',
    'Está cerrada. Siempre estuvo cerrada.',
    'Detrás hay otro pasillo igual.',
    '204. Otra vez.',
    'Nadie contesta. Alguien respira.',
  ],
  exitSign: 'EXIT',
  tvFlash: '¿ME VES?',

  // Acciones de los prompts liminales (puertas del campo, habitación amarilla, pasillo).
  prompts: {
    open: 'Abrir',
    leave: 'Salir',
    take: 'Tomar',
    pick: 'Recoger',
  },

  // client/Border, al acercarse al borde del mapa jugable.
  border: [
    'Todavía no. Primero encuentra las cosas de Sol.',
    'Sol no te deja ir con las manos vacías.',
    'Más allá no hay nada. Bueno, sí hay. Pero no para ti.',
    'Lo de Sol sigue perdido. Tú también.',
    'Sol sabe cuántas te faltan. Sol siempre sabe.',
    'No hay otro lado. Solo este, otra vez.',
  ],

  // client/Glitches. Fallos raros de interfaz; no bloquean el juego.
  glitchJoin: 'Alguien entró al servidor:  ',
  glitchSignal: 'SEÑAL PERDIDA',
  glitchChat: '[Sol]: ya casi',
  glitchFlashes: ['DETRÁS', 'NO ES ECO', '3:17'],
  glitchName: (displayName: string) => `¿${displayName}?`,
};
