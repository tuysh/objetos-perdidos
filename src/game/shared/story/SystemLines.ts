// Avisos de sistema: muerte, condiciones de noche, alcantarilla, tienda, HUD.
// No son diálogos de un personaje. Quien los muestra está anotado en cada bloque.
// Los textos con huecos son funciones: el código pasa el nombre de mejora, el número de noche, etc.

export interface DeathTitle {
  title: string;
  subtitle: string;
}

// client/DeathScreen. La clave es la causa que manda el servidor (Otro si no hay otra).
const deathTitles: Record<string, DeathTitle> = {
  Criatura: {
    title: 'TE ENCONTRÓ.',
    subtitle: 'Lo que camina de noche ya conoce tu cara.',
  },
  Mina: {
    title: 'NO ERA TUYO.',
    subtitle: '',
  },
  Luz: {
    title: 'LA LUZ QUEMA.',
    subtitle: 'Sol quiso que fuera de día para siempre.',
  },
  Agua: {
    title: 'EL AGUA ESTABA QUIETA.',
    subtitle: '',
  },
  Otro: {
    title: 'TE FUISTE.',
    subtitle: '',
  },
};

export const SystemLines = {
  deathTitles,
  // La clave es cuándo vuelve el jugador (la manda el servidor con la pantalla de muerte).
  respawn: {
    now: 'Despiertas en el refugio.',
    dawn: 'Despiertas al amanecer.',
    never: 'Ya no vas a despertar en esta partida.',
  } as Record<string, string>,

  // server/Death arma estas frases (pantalla de muerte y avisos).
  death: {
    bundle:
      'Lo que cargabas quedó en un bulto donde caíste. Dura hasta el atardecer.',
    cracked: (upgradeName: string) => {
      return `Tu ${upgradeName} quedó agrietada.`;
    },
    grietas: (open: number, max: number) => {
      return `Grietas: ${open} de ${max}.`;
    },
    out: 'Con todas las grietas abiertas, el hijo te lleva.',
    bundleTake: 'Recoger',
    bundleOf: (ownerName: string) => {
      return `El bulto de ${ownerName}`;
    },
    bundleBack: 'Recuperaste tu bulto.',
    bundleCarry: (ownerName: string) => {
      return `Llevas el bulto de ${ownerName}. Tráelo al refugio.`;
    },
    rescued: (carrierName: string) => {
      return `${carrierName} trajo tu bulto al refugio.`;
    },
    rescueReward: (money: number) => {
      return `Rescataste un bulto (+$${money}).`;
    },
  },

  // server/Creature
  creatureBreach: 'Algo rasca la cerca...',
  creatureAlarm: '¡El hijo está entrando al refugio! ¡CORRE!',
  creatureLeft: 'El hijo se fue... por ahora.',
  creatureBang: 'Algo golpea las paredes del refugio.',
  creatureBlocked: 'Algo empujó el refuerzo toda la noche. No pasó.',
  creatureBreaking: '¡El hijo está rompiendo el refugio!',
  creatureBroke: (partName: string) => {
    return `El hijo rompió ${partName}.`;
  },

  // server/Digging, server/World
  dig: {
    equip: 'Equipa tu pala para excavar.',
    pick: 'Recoger',
  },
  lostFound: (playerName: string, itemName: string) => {
    return `${playerName} encontró ${itemName}. Hay que llevárselo a Sol.`;
  },
  delivered: (
    playerName: string,
    itemName: string,
    deliveredCount: number,
    total: number,
  ) => {
    return `${playerName} le devolvió a Sol ${itemName} (${deliveredCount}/${total}).`;
  },
  deliverReward: (money: number) => {
    return `Sol te dio $${money}.`;
  },
  beacon: 'Una luz se encendió a lo lejos...',

  // server/Shop
  shop: {
    onlyRefuge: 'Solo dentro del refugio.',
    bagEmpty: 'Tu bolsa está vacía.',
    sold: (itemCount: number, money: number) => {
      return `Vendiste ${itemCount} objeto(s) por $${money}.`;
    },
    poor: (missingMoney: number) => {
      return `Te faltan $${missingMoney}.`;
    },
    maxed: (upgradeName: string) => {
      return `${upgradeName} ya está al máximo.`;
    },
    bought: (upgradeName: string, level: number) => {
      return `Compraste ${upgradeName} (nivel ${level}).`;
    },
    boughtItem: (itemName: string) => {
      return `Compraste: ${itemName}.`;
    },
    notYet: (name: string, fromNight: number) => {
      return `${name} se vende desde la Noche ${fromNight}.`;
    },
    partBought: (playerName: string, partName: string) => {
      return `${playerName} compró ${partName} para el refugio.`;
    },
    partRepaired: (playerName: string, partName: string) => {
      return `${playerName} reparó ${partName}.`;
    },
    crackFixed: (upgradeName: string) => {
      return `Reparaste tu ${upgradeName}.`;
    },
  },

  // server/Consumables
  items: {
    fullHealth: 'Ya tienes toda la vida.',
  },

  // client/EventCardUi: la etiqueta de la carta del mazo.
  eventCard: {
    day: 'HOY',
    night: 'ESTA NOCHE',
  },

  // client/NoteUi: las notas de Sol.
  noteDay: (day: number) => {
    return `Nota del día ${day}`;
  },
  noteClose: 'Doblarla',

  // client/MapUi: el tablero del mapa del refugio.
  mapUi: {
    title: 'Mapa',
    hint: 'Clic: marcar · clic en tu marca: borrarla',
    hintPad: 'Stick: mover · A: marcar o borrar',
    hintTouch: 'Toca: marcar · toca tu marca: borrarla',
    full: 'Ya no te caben más marcas. Borra alguna.',
    team: 'Equipo',
    alone: 'Nadie más. Tus marcas se quedan aquí.',
    you: 'Tú',
    where: (cellName: string, meters: number) => {
      return `${cellName} · ${meters} m`;
    },
    here: (cellName: string) => {
      return `${cellName} · aquí`;
    },
    down: 'caído',
    away: 'en otra parte',
    legend: 'Qué es qué',
    keys: {
      refuge: 'el refugio',
      marks: 'tus marcas y las de los demás',
      flashes: 'destellos que viste',
      dug: 'ya cavado hoy',
      things: 'bultos y cosas tiradas',
    },
    refuge: 'Refugio',
    static: 'sin señal',
    // La clave es la que el servidor pone con Shared.MapIcons.add(parte, clave).
    places: {
      Cartero: 'Cartero',
      Oculista: 'Oculista',
      nest: 'El Nido',
      sewer: 'Alcantarilla',
      door: 'Una puerta rara',
      tv: 'Noticiero',
      green: 'Pasto verde',
      pool: 'Piscina',
    } as Record<string, string>,
  },

  // client/Hotbar: el botón redondo de las pantallas táctiles, según lo que tengas en la mano.
  hotbar: {
    use: {
      dig: 'Cavar',
      candle: 'Vela',
      bandage: 'Curar',
    },
  },

  // server/Nights. La clave coincide con el id interno de la condición.
  nightMods: {
    Roja: 'NOCHE ROJA — no te detengas',
    Ciega: 'NOCHE CIEGA — la luz es tuya',
    Muchos: 'NOCHE DE MUCHOS — no estás solo',
    Silenciosa: 'NOCHE SILENCIOSA — escucha',
    Ecos: 'NOCHE DE ECOS — no todo brillo es verdad',
  } as Record<string, string>,
  redMoon: 'La Luna está roja. Algo encendió una luz en la casa.',
  redPeak: 'Son las 3:17. La Luna gotea.',
  duskConditions: (conditions: string) => {
    return `Esta noche: ${conditions}`;
  }, // al empezar el atardecer
  clockStutter: '¿Ya era de noche?',

  // server/Sewer y client/SewerFx.
  sewer: {
    smell: 'Huele a óxido en algún lugar del campo.',
    enter: 'No deberías estar aquí.',
    rewardPrefix: 'Algo cambió en ti: ', // el cliente añade el nombre de la mejora
    escaped: 'Saliste.',
    leftBehind: 'Saliste. Algo de ti se quedó abajo.',
    spitOut: 'El agua subió. Te escupió afuera.',
    run: '¡CORRE!',
    caught: 'La culpa cobra.',
    caughtNothing: 'No tenías nada que te pudiera quitar.',
    caughtLost: (upgradeName: string) => {
      return `Lo que ganaste abajo se quedó abajo: ${upgradeName}.`;
    },
    choose: 'Algo late. Puedes llevarte una de estas.',
    heartSpeaker: 'Lo que late',
    prompts: {
      climb: 'Subir',
      ladderObject: 'Escalera',
      take: 'Tomar',
      heartObject: 'Algo que late',
      enter: 'Bajar',
      sewerObject: 'Alcantarilla',
    },
  },

  // client/Hud (barra, avisos de la pala y lo que cargas)
  hud: {
    night: (night: number) => {
      return `NOCHE ${night}`;
    },
    day: (day: number) => {
      return `DÍA ${day}`;
    },
    dusk: 'ATARDECER',
    // mochila: cuántas, cabe, cuánto vale (ya con formato de dinero)
    bagShort: (count: number, capacity: number, valueText: string) => {
      return `${count}/${capacity}  ·  ${valueText}`;
    },
    solShort: 'Sol',
    detector: 'Detector',
    carrying: (itemNames: string) => {
      return `Llevas: ${itemNames} · a la mesa de Sol`;
    },
    carryPart: (partName: string) => {
      return `Llevas: ${partName} · al refugio`;
    },
    carryBundle: 'Llevas un bulto · al refugio',
    pot: (moneyText: string) => {
      return `Bote ${moneyText}`;
    },
    streak: (nights: number) => {
      return `Racha ${nights}`;
    },
    digging: (hits: number, needed: number) => {
      return `Cavando… (${hits}/${needed})`;
    },
    empty: 'No había nada aquí.',
    dug: 'Aquí ya cavaste hoy.',
    found: (itemName: string, valueText: string) => {
      return `Encontraste: ${itemName} (${valueText})`;
    },
    lost: (itemName: string) => {
      return `¡${itemName}!`;
    },
    bagfull: 'Tu bolsa está llena. Vende en el refugio.',
    burning: 'LA LUZ QUEMA — busca sombra',
  },

  // client/DawnUi: el resumen del amanecer
  dawn: {
    title: (night: number) => {
      return `NOCHE ${night}`;
    },
    bonus: (moneyText: string) => {
      return `Bono por sobrevivir: +${moneyText}`;
    },
    died: 'Esta noche no hubo bono: caíste.',
    streak: (nights: number) => {
      return `Racha: ${nights} noches`;
    },
    objects: (delivered: number, total: number) => {
      return `Lo de Sol: ${delivered}/${total}`;
    },
    record: (bestNights: number) => {
      return `Tu récord: ${bestNights}`;
    },
    newRecord: '¡Nuevo récord!',
    conditions: (conditions: string) => {
      return `Sobreviviste: ${conditions}`;
    },
    outside: 'Saliste a buscar: ×1.5',
    crackHealed: 'Tus mejoras agrietadas sanaron solas.',
    grietaHealed: 'Se cerró una grieta.',
    skip: 'Seguir',
  },

  // client/VoteUi
  vote: {
    title: 'Decidan',
    seconds: (seconds: number) => {
      return `${seconds} s`;
    },
    voted: 'Votaste. Esperando a los demás…',
  },

  // client/SpectateUi
  spectate: {
    night: 'Estás dormido. Despiertas al amanecer.',
    out: 'El hijo te llevó. Miras desde lejos.',
    next: 'Ver a otro',
  },

  // client/ShopUi
  shopUi: {
    title: 'Tienda',
    tabs: {
      upgrades: 'Mejoras',
      refuge: 'Refugio',
      items: 'Cosas',
    },
    level: (name: string, level: number, maxLevel: number) => {
      return `${name} (Nv ${level}/${maxLevel})`;
    },
    cracked: 'AGRIETADA',
    buy: (priceText: string) => {
      return `Comprar ${priceText}`;
    },
    repair: (priceText: string) => {
      return `Reparar ${priceText}`;
    },
    max: 'MAX',
    owned: 'Comprada',
    broken: 'Rota',
    stolen: 'Robada',
    fromNight: (night: number) => {
      return `Desde la Noche ${night}`;
    },
    pot: (moneyText: string) => {
      return `El bote paga primero: ${moneyText}`;
    },
    sellMult: (multiplier: number) => {
      return `Hoy se vende a ×${string.format('%.2f', multiplier)}`;
    },
    count: (owned: number) => {
      return `Tienes ${owned}`;
    },
  },

  // client/Moon, justo después de mirar la Luna el tiempo suficiente.
  moonStare: 'No debiste.',

  // client/EyeTransition, el ojo del amanecer.
  dawnEye: 'te vi',

  // server/World, cuando cambia el día y hay nota nueva.
  newNote: 'Hay una nota nueva en la mesa.',

  // server/world/Mines
  mines: {
    stepped: '¡Pisaste una mina!',
    buried: 'Algo enterraron anoche. Mira dónde pisas.',
  },
};
