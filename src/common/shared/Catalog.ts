// Catálogo de lo que persiste entre partidas (ver common/server/Collection.ts): logros,
// coleccionables, modificadores de partida y cosméticos. Los fragmentos de historia están en
// Fragments.ts. Lo usan los dos places: el juego los otorga y el lobby los muestra.
import type { GameMode } from 'common/shared/GameMode';

export const COLLECTION_DATASTORE = 'ObjetosPerdidos_Coleccion_v1';

export interface Achievement {
  id: string;
  name: string;
  desc: string;
  hardOnly?: boolean; // solo aparece en el álbum cuando ya se tiene (modo difícil)
}

export interface Collectible {
  id: string;
  name: string;
  desc: string;
}

export interface Modifier {
  id: string;
  name: string;
  desc: string;
  recordMultiplier: number;
  unlockedBy: string; // id del logro que lo desbloquea
  modes: GameMode[]; // en qué modos se puede elegir
}

export type SkinSlot = 'eco' | 'lamp' | 'wallpaper' | 'hat';
export const SKIN_SLOTS: SkinSlot[] = ['eco', 'lamp', 'wallpaper', 'hat'];

export interface Skin {
  id: string;
  slot: SkinSlot;
  name: string;
  color?: Color3;
  howToUnlock: string;
}

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: 'primera_noche',
    name: 'Todavía aquí',
    desc: 'Sobreviviste a tu primera noche.',
  },
  {
    id: 'cinco_noches',
    name: 'Costumbre',
    desc: 'Sobreviviste 5 noches en una misma sesión.',
  },
  {
    id: 'ocho',
    name: 'Lo de Sol',
    desc: 'Devolviste las 8 cosas de Sol.',
  },
  {
    id: 'mina',
    name: 'No era tuyo',
    desc: 'Pisaste una mina.',
  },
  {
    id: 'devorado',
    name: 'Te encontró',
    desc: 'La criatura te alcanzó.',
  },
  {
    id: 'eco_hueco',
    name: 'Algo se rompió',
    desc: 'Miraste la Luna.',
  },
  {
    id: 'alcantarilla',
    name: 'Agua que no es agua',
    desc: 'Saliste vivo de la alcantarilla.',
  },
  {
    id: 'ambicion',
    name: 'Ambición',
    desc: 'Lo de abajo te atrapó.',
  },
  {
    id: 'habitacion',
    name: 'Nivel 0',
    desc: 'Entraste a la habitación amarilla.',
  },
  {
    id: 'ojo',
    name: 'Te vi',
    desc: 'Algo te miró al amanecer.',
  },
  {
    id: 'corredor',
    name: 'No se detuvo',
    desc: 'Algo pasó corriendo a tu lado.',
  },
  {
    id: 'casa',
    name: 'Casi llegas',
    desc: 'Caminaste hacia la casa. Seguía lejos.',
  },
  {
    id: 'coleccionista',
    name: 'Cosas de nadie',
    desc: 'Reuniste 5 coleccionables.',
  },
  {
    id: 'cartero',
    name: 'Correo devuelto',
    desc: 'Le llevaste al Cartero lo que buscaba.',
  },
  {
    id: 'oculista',
    name: 'Graduación',
    desc: 'Le llevaste a la Oculista lo que buscaba.',
  },
  {
    id: 'testigo',
    name: 'Testigo',
    desc: 'Viste cómo se los llevaba.',
  },
  {
    id: 'vision',
    name: 'El hijo',
    desc: 'Entraste a la luz bajo la Luna roja.',
  },
  // docs/diseno-loop.md, sección 11
  {
    id: 'noche_10',
    name: 'Diez',
    desc: 'Llegaste a la Noche 10.',
  },
  {
    id: 'noche_20',
    name: 'Veinte',
    desc: 'Llegaste a la Noche 20.',
  },
  {
    id: 'noche_30',
    name: 'Treinta',
    desc: 'Llegaste a la Noche 30.',
  },
  // Modo difícil (docs/modo-dificil.md, secciones 1 y 8): morir con Sol y sobrevivir la noche de cada mini-jefe
  {
    id: 'hard_fase2',
    name: 'Sol murió',
    desc: 'Entregaste los 8 objetos y viste morir a Sol en el modo difícil.',
    hardOnly: true,
  },
  {
    id: 'hard_noche10',
    name: 'Insomnio',
    desc: 'Sobreviviste la Noche 10 del modo difícil.',
    hardOnly: true,
  },
  {
    id: 'hard_noche15',
    name: 'Presa difícil',
    desc: 'Sobreviviste la Noche 15 del modo difícil.',
    hardOnly: true,
  },
  {
    id: 'hard_noche20',
    name: 'Noche eterna',
    desc: 'Sobreviviste la Noche 20 del modo difícil.',
    hardOnly: true,
  },
  {
    id: 'roja_afuera',
    name: 'Bajo la Luna',
    desc: 'Sobreviviste una Noche Roja fuera del refugio.',
  },
  {
    id: 'tres_condiciones',
    name: 'Todo a la vez',
    desc: 'Viviste 3 condiciones en una misma noche.',
  },
  {
    id: 'venta_mil',
    name: 'Buen día',
    desc: 'Vendiste $1,000 en un solo día.',
  },
  {
    id: 'alcantarilla_10',
    name: 'Ya conoces el camino',
    desc: 'Bajaste a la alcantarilla 10 veces.',
  },
  {
    id: 'final_1',
    name: 'Lo que tú perdiste',
    desc: 'Devolviste las 8 cosas de Sol.',
  },
  {
    id: 'final_2',
    name: 'Ahora te toca',
    desc: 'Pusiste la Carta y el Ojo en la mesa.',
  },
  {
    id: 'final_3',
    name: 'Le creíste a la Luna',
    desc: 'La manta te llevó a lo oscuro.',
  },
  {
    id: 'sin_morir',
    name: 'Intacto',
    desc: 'Terminaste una partida sin morir.',
  },
];

// Logros que solo ve el cliente: los reporta él (CollectionRemotes.ClientAchievement).
export const CLIENT_ACHIEVEMENTS = new Set(['ojo', 'corredor', 'casa']);

// Coleccionables raros: salen al azar al excavar, recoger, sobrevivir, etc.
export const COLLECTIBLES: Collectible[] = [
  {
    id: 'diente',
    name: 'Diente de leche',
    desc: 'No es tuyo. ¿O sí?',
  },
  {
    id: 'cinta',
    name: 'Cinta VHS sin etiqueta',
    desc: 'Al reproducirla solo se ve este campo.',
  },
  {
    id: 'llave_casa',
    name: 'Llave de la casa lejana',
    desc: 'Encaja en una puerta que siempre está lejos.',
  },
  {
    id: 'ojo_vidrio',
    name: 'Ojo de vidrio',
    desc: 'Está tibio.',
  },
  {
    id: 'boleto',
    name: 'Boleto de 1996',
    desc: 'Válido para un viaje que no termina.',
  },
  {
    id: 'foto_dormido',
    name: 'Foto de ti dormido',
    desc: 'Tomada desde dentro de tu cuarto.',
  },
  {
    id: 'canica',
    name: 'Canica roja',
    desc: 'Se mueve sola hacia el refugio.',
  },
  {
    id: 'moneda_sin_cara',
    name: 'Moneda sin cara',
    desc: 'Ambos lados son el mismo lado.',
  },
  {
    id: 'muneca',
    name: 'Muñeca sin boca',
    desc: 'Igual la escuchas.',
  },
  {
    id: 'carta',
    name: 'Carta sin remitente',
    desc: 'Dice tu nombre. Solo eso, muchas veces.',
  },
  {
    id: 'carta_amor',
    name: 'Carta de amor a Sol',
    desc: 'Nunca se entregó. El sobre late.',
  },
  {
    id: 'ojo_luna',
    name: 'Ojo de la Luna',
    desc: 'Llora cuando lo miras de noche.',
  },
];

// Modificadores de partida: se eligen en el lobby (viajan en el TeleportData), se desbloquean con
// un logro y multiplican el récord (que va en su propia tabla).
export const MODIFIERS: Modifier[] = [
  {
    id: 'UnaGrieta',
    name: 'Una grieta',
    desc: 'Una sola muerte termina la partida.',
    recordMultiplier: 1.5,
    unlockedBy: 'noche_10',
    modes: ['normal'],
  },
  {
    id: 'SiempreRoja',
    name: 'Siempre Roja',
    desc: 'Todas las noches son Rojas.',
    recordMultiplier: 1.4,
    unlockedBy: 'roja_afuera',
    modes: ['normal'],
  },
  {
    id: 'SinEco',
    name: 'Sin Eco',
    desc: 'Nadie te sigue.',
    recordMultiplier: 1.3,
    unlockedBy: 'eco_hueco',
    modes: ['normal', 'hard'],
  },
  {
    id: 'NochesLargas',
    name: 'Noches largas',
    desc: 'Las noches duran 50 % más.',
    recordMultiplier: 1.25,
    unlockedBy: 'noche_20',
    modes: ['normal'],
  },
  {
    id: 'SinPiedad',
    name: 'Sin piedad',
    desc: 'Los días secos no ayudan.',
    recordMultiplier: 1.3,
    unlockedBy: 'final_1',
    modes: ['normal'],
  },
  // Solo modo difícil. Ahí se eligen libres (sin desbloqueo): `unlockedBy` queda como referencia.
  // Los multiplicadores del documento (MOD_NO_LAMP 1.5, MOD_NO_BREATHERS 1.4) viven aquí porque
  // common/ no puede leer el Config del juego; SinEco ya vale 1.3.
  {
    id: 'SinLampara',
    name: 'Sin lámpara',
    desc: 'No hay lámpara: la oscuridad es total.',
    recordMultiplier: 1.5,
    unlockedBy: 'hard_fase2',
    modes: ['hard'],
  },
  {
    id: 'SinRespiros',
    name: 'Sin respiros',
    desc: 'El hijo no descansa entre búsquedas.',
    recordMultiplier: 1.4,
    unlockedBy: 'hard_noche10',
    modes: ['hard'],
  },
];

// Cosméticos sin ventaja. `slot` = dónde se equipa.
export const SKINS: Skin[] = [
  {
    id: 'eco_1',
    slot: 'eco',
    name: 'Eco: cuello largo',
    howToUnlock: 'Verlo.',
  },
  {
    id: 'eco_2',
    slot: 'eco',
    name: 'Eco: cabeza ladeada',
    howToUnlock: 'Verlo.',
  },
  {
    id: 'eco_3',
    slot: 'eco',
    name: 'Eco: manchas de humedad',
    howToUnlock: 'Verlo.',
  },
  {
    id: 'eco_4',
    slot: 'eco',
    name: 'Eco: extremidades de más',
    howToUnlock: 'Verlo.',
  },
  {
    id: 'eco_5',
    slot: 'eco',
    name: 'Eco: segunda cabeza',
    howToUnlock: 'Verlo.',
  },
  {
    id: 'lampara_rosa',
    slot: 'lamp',
    name: 'Lámpara rosa',
    color: Color3.fromRGB(255, 170, 210),
    howToUnlock: 'Llegar a la Noche 10.',
  },
  {
    id: 'lampara_verde',
    slot: 'lamp',
    name: 'Lámpara verde',
    color: Color3.fromRGB(170, 255, 190),
    howToUnlock: 'Bajar 10 veces a la alcantarilla.',
  },
  {
    id: 'papel_verde',
    slot: 'wallpaper',
    name: 'Papel tapiz verde',
    color: Color3.fromRGB(176, 214, 150),
    howToUnlock: 'Ver el Final 1.',
  },
  {
    id: 'papel_nivel0',
    slot: 'wallpaper',
    name: 'Papel de la Habitación amarilla',
    color: Color3.fromRGB(214, 196, 98),
    howToUnlock: 'Conseguir «SOL ESTUVO AQUÍ».',
  },
  {
    id: 'gorro_batida',
    slot: 'hat',
    name: 'Gorro de la batida',
    color: Color3.fromRGB(230, 120, 60),
    howToUnlock: 'Caminar con Los Otros.',
  },
  {
    id: 'manta',
    slot: 'hat',
    name: 'La manta',
    color: Color3.fromRGB(92, 84, 76),
    howToUnlock: 'Ver el Final 3.',
  },
];

function indexById<
  T extends {
    id: string;
  },
>(list: T[]): Map<string, T> {
  const byId = new Map<string, T>();
  for (const entry of list) {
    byId.set(entry.id, entry);
  }
  return byId;
}

// Títulos del modo difícil junto al nombre: el logro más alto que se tenga (de mayor a menor).
// El título es el nombre del logro.
export const TITLE_ACHIEVEMENTS = ['hard_noche20', 'hard_noche15', 'hard_noche10'];

export const achievementById = indexById(ACHIEVEMENTS);
export const collectibleById = indexById(COLLECTIBLES);
export const modifierById = indexById(MODIFIERS);
export const skinById = indexById(SKINS);

// Multiplicador de récord de un conjunto de modificadores (se multiplican entre sí).
export function recordMultiplierOf(modifierIds: ReadonlySet<string>): number {
  let multiplier = 1;
  for (const id of modifierIds) {
    multiplier *= modifierById.get(id)?.recordMultiplier ?? 1;
  }
  return multiplier;
}

// Los modificadores que se pueden elegir en ese modo.
export function modifiersFor(mode: GameMode): Modifier[] {
  return MODIFIERS.filter((modifier) => modifier.modes.includes(mode));
}

// El título que corresponde a quien tiene esos logros (undefined si no tiene ninguno).
export function titleFor(hasAchievement: (id: string) => boolean): string | undefined {
  for (const id of TITLE_ACHIEVEMENTS) {
    if (hasAchievement(id)) {
      return achievementById.get(id)?.name;
    }
  }
  return undefined;
}
