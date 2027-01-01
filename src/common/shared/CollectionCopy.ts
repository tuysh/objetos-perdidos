// Textos de la colección (common/client/CollectionUi y su aviso al conseguir algo). Los usan los
// dos places, por eso viven aquí y no en game/shared/story ni en lobby/shared/Story.
export const CollectionCopy = {
  panelTitle: 'Colección',
  openButton: 'Colección',
  loading: 'Abriendo la colección...',
  temporary: 'Colección temporal',
  temporaryDetail: 'No se pudo leer tu colección. Lo que consigas aquí solo durará esta partida.',
  delayed: 'Guardado pendiente',
  delayedDetail:
    'No se pudieron guardar los últimos cambios. Volveremos a intentarlo cuando haya cambios o al salir.',

  tabs: {
    fragments: 'Álbum',
    achievements: 'Logros',
    collectibles: 'Cosas',
    skins: 'Cosméticos',
    records: 'Récords',
  },

  slots: {
    eco: 'Eco',
    lamp: 'Lámpara',
    wallpaper: 'Papel tapiz',
    hat: 'Gorro',
  },

  // Lo que no tienes todavía se ve así (los fragmentos muestran además su pista)
  unknownName: '???',
  unknownDescription: '-',

  fragmentsCount: (owned: number, total: number) => `Fragmentos: ${owned} de ${total}`,
  achievementsCount: (owned: number, total: number) => `Logros: ${owned} de ${total}`,
  collectiblesCount: (owned: number, total: number) => `Cosas: ${owned} de ${total}`,

  modifiersHeader: 'Modificadores de partida',
  modifierName: (name: string, multiplier: number) => string.format('%s  ×%.2f', name, multiplier),
  modifierLocked: (achievementName: string) => `Se desbloquea con: ${achievementName}`,

  skinWearing: 'Puesto.',
  skinUnlocked: 'Desbloqueado.',
  skinPutOn: 'Poner',
  skinTakeOff: 'Quitar',

  recordsHeader: 'Supervivencia normal',
  hardHeader: 'Supervivencia difícil',
  bestNight: (night: number) => `Mejor: Noche ${night}`,
  bestNightHint: 'Noches sobrevividas en una partida.',
  weekBest: (night: number) => `Esta semana: Noche ${night}`,
  weekBestHint: 'La semana empieza el lunes a las 00:00 UTC.',
  bestScore: (score: number) => string.format('Con modificadores: %.2f', score),
  bestScoreHint: 'Noches × el multiplicador de los modificadores.',
  countersHeader: 'Contadores',
  runsFinished: (count: number) => `Partidas terminadas: ${count}`,
  sewerVisits: (count: number) => `Bajadas a la alcantarilla: ${count}`,

  // El aviso que baja desde arriba al conseguir algo
  toast: {
    achievement: (name: string) => `LOGRO: ${name}`,
    collectible: (name: string) => `ENCONTRASTE: ${name}`,
    fragment: (title: string) => `FRAGMENTO: ${title}`,
    skin: (name: string) => `COSMÉTICO: ${name}`,
    skinHint: 'Póntelo en la colección.',
  },
};
