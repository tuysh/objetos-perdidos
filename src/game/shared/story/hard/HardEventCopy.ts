// Textos de las 12 cartas del mazo del modo difícil (docs/modo-dificil.md, sección 9).
// Los muestra client/EventCardUi y los avisos de server/hard/deck/cards/*.
// Enigmáticos, breves y sin spoilers directos.

export interface HardCardCopy {
  name: string;
  rumor: string;
}

const cards: Record<string, HardCardCopy> = {
  HuellasFrescas: {
    name: 'Huellas frescas',
    rumor: 'El pasto recuerda por dónde pasó anoche.',
  },
  EsconditeNuevo: {
    name: 'Escondite nuevo',
    rumor: 'Hay un rincón en el campo que todavía nadie conoce.',
  },
  CajaBengalas: {
    name: 'Caja de bengalas',
    rumor: 'Algo cayó donde más te mueves. Vale la pena el riesgo.',
  },
  LluviaRuidosa: {
    name: 'Lluvia ruidosa',
    rumor: 'El agua tapa tus pasos, pero también lo que viene.',
  },
  CazaMediodia: {
    name: 'Cacería al mediodía',
    rumor: 'La luz de las doce no es segura hoy.',
  },
  MapaBorrado: {
    name: 'Mapa borrado',
    rumor: 'Olvidó lo que más sabía de ti. Por ahora.',
  },
  Ofrenda: {
    name: 'Ofrenda',
    rumor: 'La mesa pide algo a cambio de una noche en paz.',
  },
  SilencioTotal: {
    name: 'Silencio total',
    rumor: 'El viento se detuvo. Cada paso tuyo suena el doble.',
  },
  VendedorNocturno: {
    name: 'Vendedor nocturno',
    rumor: 'A mitad de la noche una lámpara se enciende lejos.',
  },
  NidoCrias: {
    name: 'Nido de crías',
    rumor: 'No vino solo. Dos pequeños aprenden a cazar contigo.',
  },
  NocheLarga: {
    name: 'La noche larga',
    rumor: 'El reloj va a tardar más en llegar a las seis.',
  },
  CieloRojo: {
    name: 'Cielo rojo',
    rumor: 'La luz roja no deja sombras donde respirar.',
  },
};

export const HardEventCopy = {
  cards,

  lines: {
    huellasInfo: (habits: string) => `Las huellas marcan su ruta. Hábitos activos: ${habits}.`,
    huellasNoLearn: 'Las huellas marcan su ruta. No ha aprendido ningún hábito tuyo todavía.',
    esconditeNuevo: 'Un nuevo escondite apareció en el campo.',
    cajaBengalas: 'Una caja cayó en la zona con mayor actividad del campo.',
    cajaDug: 'Abriste la caja: 3 bengalas.',
    lluviaRuidosa: 'La lluvia ahoga los ruidos. No se oye respirar a nadie.',
    cazaMediodiaStart: 'Algo se mueve en el campo a plena luz. Busca refugio.',
    cazaMediodiaReward: (money: number) => `Sobrevivieron a la cacería del mediodía (+$${money}).`,
    cazaMediodiaFail: 'Alguien fue atrapado durante el mediodía.',
    mapaBorrado: 'El hijo olvidó su hábito más fuerte.',
    ofrendaHecha: 'Dejaste 100 de ofrenda en la mesa. Esta noche el refugio es seguro.',
    ofrendaFaltaDinero: 'No tienes suficiente dinero para la ofrenda ($100).',
    silencioTotal: 'El mundo enmudeció. Tus pasos resuenan lejos.',
    vendedorAbierto: 'El vendedor nocturno abrió su tienda por 60 segundos.',
    vendedorCerrado: 'El vendedor nocturno cerró su tienda.',
    vendedorComprar: (item: string) => `Compraste ${item}.`,
    vendedorFaltaDinero: 'No tienes suficiente dinero.',
    nidoCrias: 'La manada creció esta noche.',
    nocheLarga: 'La noche se extiende 60 segundos más.',
    cieloRojo: 'El cielo arde en rojo. El hijo acecha veloz y sin descanso.',
    cieloRojoReward: 'La luz roja dejó su rastro: ventas aumentadas hoy.',
  },

  prompts: {
    ofrenda: 'Dejar 100 de ofrenda',
    vendedorVela: 'Comprar Vela ($15)',
    vendedorVenda: 'Comprar Venda ($25)',
  },
};
