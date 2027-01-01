// Textos del modo difícil que tocan las fases y el reintento (docs/modo-dificil.md, secciones 1, 7 y 11).
// Sol es una cosa: nunca «él» ni «ella». Las tres líneas de solDeath son HardMode.Texts.SolDeath del
// anexo, tal cual el documento.

export const HardStory = {
  // Al entregar el 8.º objeto (client/hard/SolDeathUi). La primera va en grande; las otras, a máquina.
  solDeath: [
    'Sol murió.',
    'Gracias por devolver todo. Ya no queda nada que buscar.',
    'Ahora la meta es otra: sobrevive todas las noches que puedas.',
  ],
  continueButton: 'Seguir',

  // Empieza la Fase 2 (la noche siguiente a la muerte de Sol)
  survivalBegins: 'Ya no hay nada que buscar. Sobrevive.',

  // HUD de la Fase 2: reemplaza «Objetos 8/8»
  hudRecord: (nights: number) => (nights === 1 ? 'Récord: 1 noche' : `Récord: ${nights} noches`),

  // Tienda de la Fase 2
  shopLocked: 'Ya no queda nada que cavar ni que cargar.',

  // Pantalla final del modo difícil
  again: 'Otra vez',

  controls: {
    crouch: 'Agacharse',
    stand: 'De pie',
    run: 'Correr',
    walk: 'Caminar',
    lamp: 'Lámpara',
    lampOff: 'Apagar luz',
    lampOn: 'Dar luz',
    bark: 'Ladrar',
    barkHold: 'Mantén para ladrar',
  },

  barkRest: (seconds: number) => `Eco descansa (${seconds} s).`,

  // Lámpara
  lampStable: 'Lámpara: estable',
  lampFailing: 'Lámpara: falla',
  lampDead: 'Lámpara: muerta',

  // Pacto
  pactQuestion: '+300 ahora, a cambio de que la lámpara esté muerta esta noche.',
  pactAccept: 'Aceptar (+300)',
  pactReject: 'Rechazar',
  pactAcceptedNotice: 'Pacto aceptado: +300. La lámpara estará muerta esta noche.',

  // Consumibles / tienda
  pickRock: 'Recoger piedra',
  rock: 'Piedra',
  throwablesFull: 'Llevas el máximo de lanzables.',
  candleDailyLimit: 'No quedan más velas por hoy (máximo 3 por día).',
  sinLamparaLocked: 'Modificador activo: no puedes usar ni mejorar la lámpara.',
  bandageHealing: 'Curando... (inmóvil)',

  // Prompts de escondites y salidas del refugio
  hidePrompt: 'Esconderse',
  leavePrompt: 'Salir',

  // Fase 2: refugio, irrupción y apagón
  shelterMayEnter: 'Esta noche puede entrar',
  shelterSafe: 'Esta noche el refugio resiste.',
  shelterBreachAlarm: '¡El hijo está entrando al refugio! ¡CORRE!',
  doorKnock: 'Algo golpea las defensas del refugio...',
  blackout: 'Apagón: el refugio se quedó sin luz. Arregla el generador de afuera con 3 golpes de pala.',
  generatorFixed: 'Generador reparado: la energía volvió al refugio.',
  refugeHealed: 'Las defensas del refugio se han reparado solas tras 3 noches sin capturas.',

  // Escalada
  fogAnnounce: 'Niebla: ves a 30 studs y el hijo se guía más por el oído.',
  scentAnnounce: 'Rastro de olor: con la bolsa a más de la mitad dejas un rastro que el hijo sigue.',
  sellDropAnnounce: 'Menos dinero: la venta baja 5 % por noche.',
  escalationExtra: (rule: string) => `Regla extra: ${rule}.`,
  packAnnounce: 'Manada: aparece un segundo hijo, más chico.',

  // Mini-jefes
  bossInsomniac: 'Mini-jefe: El que no duerme. En la primera mitad de la noche no hay respiros.',
  bossMimic: 'Mini-jefe: El Imitador. Imita sonidos familiares para engañarte.',
  bossElder: 'Mini-jefe: El Hijo Mayor. Doble de tamaño, embiste 3 veces seguidas y rompe lugares altos.',

  // Variantes
  variantTracker: 'Cazador: Rastreador. Sigue el rastro de olor con cualquier peso y oye más lejos.',
  variantStalker: 'Cazador: Acechador. No se ve a más de 20 studs, pero su respiración se oye el doble.',
  variantCharger: 'Cazador: Embestidor. Embiste con mayor frecuencia, pero queda aturdido al fallar.',
  variantPatient: 'Cazador: Paciente. Sus búsquedas duran 60 s y espera en la puerta del refugio.',

  // Puerta falsa
  fakeDoorPrompt: 'Entrar',
  fakeDoorObject: 'Puerta del refugio',

  // Lugares altos rotos
  highPlaceBroken: 'El Hijo Mayor ha destrozado un lugar alto.',

  // Amanecer: lo que el hijo ya sabe (sección 2)
  dawnLearned: (list: string) => `Lo que aprendió el hijo: ${list}`,

  // Cómo te encontró (sección 11). Sol no habla aquí: es el juego explicando la captura.
  captureDig: (zona: string) => `Oyó tu pala en ${zona}`,
  captureHide: (escondite: string) => `Revisó tu escondite: ${escondite}`,
  captureDoor: (hora: string) => `Te esperó en la puerta a las ${hora}`,
  captureLamp: 'Te vio por la lámpara',
  captureNoise: 'Oyó tu carrera',
  captureRoute: 'Patrulló tu ruta',
  captureMimic: 'Te engañó el imitador',

  hideKind: {
    closet: 'el armario',
    desk: 'el escritorio',
    duct: 'el ducto',
    field: 'el escondite del campo',
  } as Record<string, string>,
  highPlace: 'el lugar alto',
  highTower: 'la torre',

  // Anti-campeo
  afk: 'Llevas demasiado tiempo quieto fuera del refugio. Esta partida no entra a las tablas.',
  frost: 'Escarcha',

  // Fantasma (se apaga y queda apagado)
  ghostOn: 'Fantasma',
  ghostOff: 'Fantasma apagado',
};
