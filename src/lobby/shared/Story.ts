// Textos del lobby. Sol es una cosa: nunca "él" ni "ella" (ver docs/lore.md).

export const Story = {
  welcomeTitle: 'BIENVENIDO A CASA',
  welcomeBody:
    'Sol te estaba esperando.\nEn el tablero junto a la entrada puedes cambiar de sueño.\n\nElige un cuarto y acuéstate.\nSi vienes con alguien, entren al mismo cuarto.',

  // Cartel sobre la puerta de cada cuarto (por tamaño de grupo)
  roomSigns: {
    1: '1\nsolo tú',
    2: '2\npara dos',
    4: '4\npara cuatro',
    6: '6\npara todos',
  } as Record<number, string>,

  // Decoración de los cuartos (appearances/Themes.ts)
  dreamcoreWall: 'estás a salvo aquí',
  aeroScreen: 'Bienvenido',
  vaporSign: 'D U E R M E',
  kidcoreBlocks: ['S', 'O', 'L'],
  kidcoreWindow: '¿recuerdas este cuarto?',

  hallSign: 'SALIDA',
  hallSignSmall: '(no es una salida)',

  // Banner de la cola
  queueCountdown: (seconds: number, count: number, max: number) =>
    `Te quedas dormido en ${seconds}… (${count}/${max})`,
  queueFull: 'No quedan camas. Espera al siguiente sueño.',

  // Tableros del pasillo (server/Boards.ts, client/ModsUi.ts)
  recordsTitle: 'LAS NOCHES DE HOY',
  recordsEmpty: 'Nadie sobrevivió hoy todavía.',
  recordsRow: (rank: number, name: string, nights: number) => `${rank}. ${name} — Noche ${nights}`,
  recordsSeed: 'Hoy todos juegan el mismo campo.',
  dreamTitle: 'ANTES DE DORMIR',
  dreamBody: 'Cuenta las camas de tu cuarto.\nCuando vuelvas, cuéntalas\notra vez.',
  dreamNote: 'En el Campo hay una mesa. Deja allí las ocho cosas y te devolveré el camino a casa.',
  modsTitle: 'ELIGE TU SUEÑO',
  modsBody: 'Capítulo 1\nSupervivencia normal o difícil',
  modsAction: 'Elegir',
  modsPanel: 'Elige tu sueño',
  modsNone: 'Sin modificadores',
  modsMult: (multiplier: number) => string.format('Récord ×%.2f', multiplier),
  modsLocked: (unlockName: string) => `Se desbloquea con: ${unlockName}`,
  modsHint: 'Quien entra primero al cuarto elige por todo el grupo.',
  modsTake: 'Llevar',
  modsRemove: 'Quitar',
  modes: {
    dream: { title: 'Capítulo 1', desc: 'Explora el sueño y encuentra el camino a casa.' },
    normal: { title: 'Normal', desc: 'Devuelve los objetos a Sol y sobrevive a la noche.' },
    hard: { title: 'Difícil', desc: 'El hijo aprende tus hábitos. Sobrevive todo lo que puedas.' },
  },
  selected: 'Elegido',
  change: 'Elegir',
  modifiers: 'Modificadores',

  // Tablero y panel de las tablas del modo difícil (server/Boards.ts, client/HardBoardUi.ts)
  hardBoardTitle: 'MODO DIFÍCIL',
  hardBoardEmpty: 'Nadie ha sobrevivido todavía.',
  hardBoardSubtitle: 'Récord de noches',
  hardBoardAction: 'Ver tablas',
  hardPanel: 'Tablas del modo difícil',
  hardTabs: {
    today: 'Hoy',
    week: 'Semana',
    all: 'Histórico',
    friends: 'Amigos',
    score: 'Puntaje',
  } as Record<string, string>,
  hardLoading: 'Buscando en el cuaderno…',
  hardEmpty: 'Todavía no hay nada aquí.',
  hardRowNights: (rank: number, name: string, nights: number) => `${rank}. ${name} — Noche ${nights}`,
  hardRowScore: (rank: number, name: string, score: number) =>
    string.format('%d. %s — %.2f puntos', rank, name, score),
  hardRowTitle: (text: string, title: string) => `${text}  ·  ${title}`,

  // Avisos
  doorOpening: 'Cierras los ojos.',
  doorStudio: 'No se puede dormir en Studio. Publica la experiencia para probar el viaje.',
  doorNotConfigured: 'El sueño no lleva a ningún lado todavía (falta Places.GAME).',
  doorFailed: 'No pudiste dormir. Inténtalo otra vez.',

  // Pantalla del viaje al sueño (client/QueueUi.ts, TeleportService.SetTeleportGui)
  travelTitle: 'Cierras los ojos…',
  travelLine: 'El campo te estaba esperando.',
};
