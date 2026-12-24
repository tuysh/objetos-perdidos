// Las mismas ocho cosas, las notas de Sol y la voz de Eco que en el refugio.
import { fragmentById, solNoteFragmentId } from 'common/shared/Fragments';
import { DREAM } from 'game/shared/Config';
import {
  type AlbumData,
  type Company,
  DISCOVERY,
  hasPending,
  hasPhoto,
  missingSignal,
  pendingCount,
  series,
} from 'game/shared/dream/Album';
import { ROOM_IDS, type SceneId } from 'game/shared/dream/Map';
import { ticket } from 'game/shared/dream/Search';
import { ECO_HOUSE } from './EcoLines';
import { COUNT_WARNING } from './SolCopy';
import { exposures, labels, receipt, receipts, wings } from './Vigil';
import { POOL_CLOSED } from './WorldCopy';

export const places: Record<SceneId, string> = {
  Field: 'El Campo',
  Hall: 'Pasillo 204',
  Pool: 'Piscina vacía',
  School: 'Escuela de domingo',
  Park: 'Parque de las tres',
  Gallery: 'Galería cerrada',
  Party: 'Salón de cumpleaños',
  Station: 'Terminal sin salidas',
  Beach: 'Playa cubierta',
  Bedroom: 'Tu cuarto',
};

export const sounds = {
  Field: 'Pasos en hierba',
  Hall: 'Un vals',
  Pool: 'Un chapoteo',
  School: 'Dos timbres',
  Park: 'Un chirrido',
  Gallery: 'Un tintineo',
  Party: 'Una nana',
  Station: 'Estática',
  Beach: 'Oleaje',
  Bedroom: 'Una cajita de música',
  Reloj: 'Dos latidos',
  Diario: 'Cruje la madera',
  Medalla: 'Roce de papel',
  Caja: 'Una campanilla',
  Reflection: 'Pasos en el cristal',
  left: 'a la izquierda',
  right: 'a la derecha',
  front: 'delante',
  back: 'detrás',
  close: 'muy cerca',
  page: 'Papel · ',
};

export const sign = {
  drop: 'LÍMITE\nDE CAÍDA\n?????',
  chalk: 'Hoy tampoco viniste.',
  lesson: 'DOMINGO\nMañana es domingo.',
  shop: 'ALIANZAS',
  wait: 'NO TE MUEVAS',
  hours: 'VOLVEMOS AYER',
  photo: 'FOTOS',
  cake: '¡FELIZ CUMPLEAÑOS!',
  stop: 'ANDÉN',
  bus: 'FUERA DE SERVICIO',
  times: '03:17     DEMORADO\n03:17     DEMORADO\n03:17     DEMORADO',
  waves: 'MAR ABIERTO',
  shallow: '0 m',
  closed: POOL_CLOSED,
};

const prompts: Partial<Record<string, [string, string]>> = {
  Song: ['Escuchar la canción', 'Atril de la Jardinera'],
  Petal1: ['Tocar', 'Ojo 1'],
  Petal2: ['Tocar', 'Ojo 2'],
  Petal3: ['Tocar', 'Ojo 3'],
  EnterHouse: ['Abrir', 'La casa'],
  Lock: ['Tirar', 'Candado'],
  Contact: ['Mirar por el visor', 'Cámara de Sol'],
  Table: ['Mirar la nota', 'Mesa de Sol'],
  Give: ['Devolver objetos', 'Mesa de Sol'],
  Eco: ['Escuchar', 'Eco'],
  Door: ['Llamar', 'Habitación 204'],
  Lift: ['Abrir', 'Habitación 204'],
  Board: ['Mirar abajo', 'Trampolín'],
  HallCorner: ['Despegar', 'Papel pintado'],
  PoolCorner: ['Levantar', 'Almohada'],
  Swing: ['Sentarse', 'Columpio'],
  Chair: ['Sentarse', 'Mi sitio'],
  Shadow: ['Buscar a alguien', 'Sombra'],
  Beacon: ['Seguir la luz', 'Faro'],
  Window: ['Mirar afuera', 'La otra ventana'],
};

export const hints: Record<SceneId, string> = {
  Field: 'Busca tras el tendedero y baja la escalera del reloj. La cámara roja de Sol mira a otra parte.',
  Hall: 'El pasillo está cerrado. De una habitación sale aire de la colina.',
  Pool: 'Alguien se secó los pies en la pared. ¿Qué se ve desde el trampolín?',
  School: 'Una sombra juega sola. Hay un número que nunca pisa.',
  Park: 'Los tres columpios están quietos. Mira el suelo.',
  Gallery: 'En la joyería hay unas huellas ante el cristal. Quédate ahí un momento.',
  Party: 'Hay más sillas que platos. Alguien te guardó un sitio.',
  Station: 'El autobús llegó vacío. La sombra de la ventanilla tiene dueño.',
  Beach: 'El faro busca algo en la arena. Acércate a la torre.',
  Bedroom: 'La puerta vuelve al Campo. Con cada entrega cambia algo en tu cuarto.',
};

export const lines = {
  ...exposures,
  ...receipts,
  Repeat: 'Pide la canción en el atril. Las setas se acuerdan de cada nota.',
  Wait: 'Aún está cantando. Espera la última nota.',
  Wrong: 'Ese ojo no se abrió. Vuelve a escuchar la canción en el atril.',
  PetalEcho: 'La Jardinera se ha dormido otra vez. Esta vez me ha escuchado a mí.',
  FeatherEcho: 'El ojo se ha cerrado. Esta vez he cruzado yo.',
  LostLane: 'Has salido de la senda. Vuelve al arco de entrada para intentarlo de nuevo.',
  Caught: 'Te ha visto. Vuelve a caminar cuando pliegue las alas.',
  Feather: 'El Vigía cerró el ojo. En la almohada de tu cuarto hay una pluma.',
  Petal: 'La Jardinera se ha dormido. Un pétalo ha caído en tu almohada.',
  Lock: 'Al tirar del candado oyes un golpe bajo la mesa de Sol.',
  Fence: 'Al otro lado de la valla está la misma mesa. La vela sigue encendida.',
  Fell: 'La hierba te roza la cara. Tienes los bolsillos llenos de nubes.',
  Contact: 'A la izquierda, detente si abre las alas. También puedes conseguir la pluma con cuatro fotos.',
  ContactDone: 'Ya hay una pluma en la almohada. Si cruzas el arco, el ojo volverá a abrirse.',
  Note: 'Sol perdió ocho cosas. Empieza con la foto. Una mitad tras la ropa y otra en la escalera del reloj.',
  More: 'Quedan cosas de Sol. Vuelve por la ropa o la escalera. Sigue las rayas blancas más allá.',
  Eco: 'La ropa se seca aquí, pero su sombra está dentro. Y alguien durmió donde ya no queda agua.',
  Lift: 'Entra una ráfaga. Algo asoma por debajo del papel.',
  Board: 'Desde aquí parece una cama. Alguien dejó algo bajo la almohada.',
  HallCorner: 'Un trozo de fotografía. Huele a hierba recién cortada.',
  PoolCorner: 'Un trozo de fotografía. El papel sigue mojado.',
  Together: 'Las dos esquinas encajan. Abre el álbum y atraviesa la foto.',
  Skip: 'La sombra se detiene. Se ha abierto un pupitre.',
  Swing: 'Esa sombra llega hasta una raíz. Debajo suena un reloj.',
  Rest: 'Los eslabones están fríos. La sombra no se mueve.',
  Reflection: 'Tú te has parado. Tu reflejo ha seguido hasta la otra vitrina.',
  Chair: 'Desde esta silla se ve una manivela bajo el mantel.',
  Shadow: 'La maleta se abre. Ha aparecido un sobre en el asiento del autobús.',
  Beacon: 'La luz se ha detenido. Hay algo en la arena.',
  Foto: 'En la foto ya se ve a la familia. Falta una cara. Devuélvela a la mesa.',
  Given: 'Sol se lo lleva. Algo ha cambiado en tu cuarto.',
  Pillow: 'Había una almohada en el tendedero. Ahora hay dos.',
  MissingBoth: 'Siete cosas y una cama vacía. Faltan la pluma y el pétalo. Mira las dos series del álbum.',
  MissingFeather: 'Falta una pluma. Cruza la senda del Vigía o reúne las cuatro fotos de su serie.',
  MissingPetal: 'Falta un pétalo. Repite la canción de las setas o reúne las cuatro fotos de su serie.',
  Silver: 'Al revelar la cuarta foto, apareció una pluma en la almohada.',
  Gold: 'Al revelar la cuarta foto, apareció un pétalo en la almohada.',
  Developed: 'Las dos señales están en la almohada. Hay nueve fotos en el cuarto oscuro. Solo hicimos ocho.',
  Under: 'Siete cosas. Sol ha puesto la última bajo la almohada que sobra.',
  Llave: 'Una llave. Donde había una pared acaba de aparecer un pasillo.',
  Window: 'Esa es la mesa de Sol. Abajo, en la hierba, sigues durmiendo.',
  Path: 'Ocho cosas en la mesa. Se ha abierto la valla. La casa te espera.',
  End: 'Fin del capítulo 1',
  Stitch: 'Hay alguien a mi espalda. Lleva mis pantuflas.',
  Memory: 'Un instante, tu cuarto. La vista desde la cama que no era tuya.',
  Stay: 'El otro lado todavía no aparece. Aléjate un paso y vuelve a intentarlo.',
  Studio: 'El viaje al vestíbulo solo funciona en Roblox publicado.',
  Failed: 'El vestíbulo no respondió. Puedes intentarlo de nuevo o seguir explorando.',
  House: ECO_HOUSE,
  Count: COUNT_WARNING,
};

export const album = {
  name: 'Álbum',
  welcome: 'El Campo · Hay una nota para ti sobre la mesa.',
  invite: 'Hay alguien en tu cuarto. Abre el álbum y atraviesa la foto.',
  unfinished: 'Aún queda algo de Sol en %s. Abre Caminos para volver.',
  inBag: '%d por devolver',
  takeBack: 'Ya tienes lo que falta. Vuelve a la mesa de Sol en el Campo.',
  corners: 'Las esquinas las encontraron %s y %s.',
  corner: 'Las dos esquinas las encontró %s.',
  title: 'Objetos Perdidos',
  photo: 'Foto',
  chart: 'Caminos',
  seam: 'Mi sombra se quedó entre %s y %s. ¿Y si vuelvo por la puerta del hilo rosa?',
  items: 'Objetos',
  door: 'Atravesar la foto',
  company: 'Hay %d personas en tu cuarto',
  someone: 'Hay alguien en tu cuarto',
  extra: '¿9?',
  leave: 'Volver al vestíbulo',
  go: 'Volver',
  ending: 'Despertar',
  empty: 'Faltan las dos esquinas. Queda el dibujo de una cama.',
  half: 'Falta una esquina. La foto se mueve cuando soplas.',
  whole: 'Hay una habitación al otro lado del papel.',
  copy: 'Esta copia conserva el camino a tu cuarto.',
  home: 'Ya estás en el cuarto. Cruza la puerta para volver al Campo.',
  discovered: 'Aquí ves los pasos que ya cruzamos. El punto marca dónde recogimos algo.',
  held: 'En el álbum',
  returned: 'En la mesa',
  missing: 'Todavía perdido',
  counter: '%d de 8 en la mesa',
  unknown: 'Sin encontrar',
  memory: 'La cama que sobra',
  memoryTab: 'Recuerdo',
  pending: 'Hay algo para devolver en la mesa del Campo.',
  complete: 'La llave ha abierto la valla del Campo. Sigue la pasarela blanca hasta la casa.',
  stay: 'Seguir explorando',
  audio: 'Ajustes',
  daylight: 'Luz de día',
  daylightHelp: 'Ajusta el brillo del Campo, la Piscina y la Playa, incluso con el filtro apagado.',
  medium: 'Media',
  low: 'Baja',
  high: 'Alta',
  film: 'Filtro de sueño',
  filmHelp: 'Elige foto, foto suave, cinta de 1999 o sin filtro.',
  rich: 'Foto',
  tape: 'VHS 99',
  soft: 'Suave',
  off: 'Apagado',
  music: 'Música',
  air: 'Ambiente',
  effects: 'Efectos y pistas',
  lower: 'Bajar',
  raise: 'Subir',
  reset: 'Restablecer',
  visual: 'Subtítulos de pistas',
  direction: 'Muestra de dónde viene cada pista sonora.',
  enable: 'Activar',
  disable: 'Desactivar',
  mix: 'Volumen',
  personal: 'Solo para ti en esta partida.',
};

const nextHint = {
  Hall: 'Junto a la puerta iluminada se ha despegado un trozo de papel.',
  Pool: 'Baja al fondo de la piscina. Asoma una esquina bajo la almohada de azulejos.',
  School: 'Entre los pupitres hay uno abierto. Mira dentro.',
  Park: 'Sigue la sombra larga del columpio hasta las raíces del árbol.',
  Gallery: 'Busca el cojín de la vitrina donde se detuvo el reflejo.',
  Party: 'Asómate bajo el mantel, junto a la silla rosa.',
  Station: 'Sube al autobús. En uno de los asientos hay un sobre blanco.',
  Beach: 'Una mancha de luz se ha quedado quieta en la arena.',
};

export function prompt(id: string, pending = false): [string, string] {
  if (id.sub(1, 4) === 'Case') {
    const n = tonumber(id.sub(5)) ?? 1;
    return ['Abrir', `Maleta ${labels[n - 1]}`];
  }
  if (series(id)) {
    return [wings.picture, wings.camera];
  }
  if (id === 'Ninth') {
    return [wings.see, wings.ninth];
  }
  if (id === 'Table' && pending) {
    id = 'Give';
  }
  if (id.sub(1, 4) === 'Door') {
    id = 'Door';
  }
  if (id.sub(1, 4) === 'Rest') {
    id = 'Swing';
  }
  return prompts[id] ?? ['Recoger', 'Objeto perdido'];
}

export function discovered(room: SceneId, data: AlbumData): boolean {
  if (room === 'Field' || room === 'Bedroom') {
    return false;
  }
  const id = DISCOVERY[room][1];
  return data.flags[id] === true || data.found[id] === true;
}

// Leer una copia en este álbum no concede el fragmento persistente de supervivencia.
export function noteFor(delivery: number) {
  return fragmentById.get(solNoteFragmentId(delivery))?.text;
}

export function welcome(data: AlbumData, people: number) {
  if (people > 0 && hasPhoto(data.flags)) {
    return album.invite;
  }
  return data.links.isEmpty() ? album.welcome : hint('Field', data);
}

export function familyDoor(count: number) {
  if (count === 0) {
    return album.door;
  }
  const there = count === 1 ? album.someone : string.format(album.company, count);
  return `${album.door}\n${there}`;
}

export function chartText(data: AlbumData, company: Company) {
  const lines = [album.discovered];
  const bedroom = company.Bedroom;
  if (hasPhoto(data.flags) && bedroom && !bedroom.isEmpty()) {
    lines.push(`${places.Bedroom} · ${bedroom.join(', ')}`);
  }
  for (const room of ROOM_IDS) {
    const party = company[room];
    if (data.positions[room] && party && !party.isEmpty()) {
      lines.push(`${places[room]} · ${party.join(', ')}`);
    }
  }
  return lines.join('\n');
}

export function localCamera(room: SceneId, data: AlbumData) {
  if (room !== 'Field' && room !== 'Bedroom' && !data.flags[`Print${room}`]) {
    return `${wings.camera} · ${wings[room]}`;
  }
  return undefined;
}

export function countLabel(data: AlbumData) {
  const count = string.format(album.counter, data.count);
  const held = pendingCount(data);
  return held === 0 ? count : `${count} · ${string.format(album.inBag, held)}`;
}

export function signed(title: string, author?: string) {
  return author ? `${title} · ${author}` : title;
}

function fieldHint(data: AlbumData) {
  if (data.found.Foto) {
    for (const room of ROOM_IDS) {
      if (room !== 'Field' && data.positions[room] && !discovered(room, data)) {
        return string.format(album.unfinished, places[room]);
      }
    }
    return lines.More;
  }
  if (data.flags.HallCorner) {
    return 'Falta el trozo mojado. En el pasillo hay un armario de toallas que lleva al otro lado.';
  }
  if (data.flags.PoolCorner) {
    return 'Falta el trozo seco. Vuelve a la piscina y busca el paso junto a las toallas.';
  }
  return hints.Field;
}

export function hint(room: SceneId, data: AlbumData): string {
  if (data.count === DREAM.total) {
    return album.complete;
  }
  if (data.found.Llave) {
    if (room === 'Bedroom') {
      return 'Hay un hueco nuevo en la pared. La puerta de siempre te lleva a la mesa.';
    }
    return 'Lleva la llave a la mesa de Sol, en el Campo.';
  }
  if (data.count === DREAM.total - 1) {
    const missing = missingSignal(data.flags);
    if (missing) {
      return lines[missing];
    }
    return room === 'Bedroom'
      ? lines.Under
      : 'Atraviesa la foto otra vez. Sol ha dejado algo en la cama que sobra.';
  }
  if (room === 'Field' && hasPending(data)) {
    return album.pending;
  }
  if (data.count + pendingCount(data) === DREAM.total - 1) {
    return album.takeBack;
  }
  const number = ticket(data.flags);
  if (room === 'Station' && number && !data.flags.Shadow) {
    return receipt(number);
  }
  if (room === 'Beach' && data.flags.Lit && !data.flags.Beacon) {
    return data.flags.Surf ? receipts.Surf : receipts.Lit;
  }
  const found = discovered(room, data);
  if (room !== 'Field' && room !== 'Bedroom' && data.flags[DISCOVERY[room][0]] && !found) {
    return nextHint[room];
  }
  if (hasPhoto(data.flags) && !data.found.Foto && (room === 'Field' || room === 'Bedroom' || found)) {
    return room === 'Bedroom' ? 'Cruza la puerta para llevar la foto al Campo.' : lines.Together;
  }
  if (room === 'Field') {
    return fieldHint(data);
  }
  if (found) {
    if (room === 'Hall' && !data.flags.PoolCorner) {
      return 'Falta la otra esquina. Un armario de toallas comunica con la piscina.';
    }
    if (room === 'Pool' && !data.flags.HallCorner) {
      return 'Falta la otra esquina. Busca el paso junto a las toallas para volver al Pasillo 204.';
    }
    return 'Ya recogimos lo que había aquí. Las rayas blancas llevan a otros lugares.';
  }
  return hints[room];
}
