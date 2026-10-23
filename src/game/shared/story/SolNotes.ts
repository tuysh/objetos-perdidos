// Notas de Sol de la mesa del refugio. Las muestra client/NoteUi (solo en el cliente).
// RichText: <s> tachado, <b> negrita, <i> cursiva. Sol es una cosa: nunca "él" ni "ella".
//
//   · Día 1: la nota de bienvenida (cómo se juega, sin decir casi nada).
//   · Desde el Día 2: una nota por día. El TONO va por objetos entregados, no por noche
//     (docs/diseno-loop.md, sección 2): Acto I piedad (0–2), Acto II grietas (3–5), Acto III
//     castigo (6–8). Con el medidor en Víctima, Sol firma con más cariño (warm).
//   · Al entregar el objeto N, Sol deja la Nota N: es el fragmento "nota_N" (common/shared/Fragments).
import { Players } from '@rbxts/services';
import * as Config from 'game/shared/Config';

// Lo que manda el servidor con la nota del día.
export interface NoteInfo {
  day?: number;
  delivered?: number;
  warm?: boolean;
}

type NoteText = (day: number) => string;

interface Act {
  notes: NoteText[]; // se turnan día tras día
  sign: string;
  warmSign: string;
}

// La lista de lo que Sol perdió. El 5.º sale tachado y escrito otra vez.
function itemList(): string {
  return Config.LOST_ITEMS.map((item, index) => {
    return index === 4
      ? `- <s>${item.name}</s> ${item.name}`
      : `- ${item.name}`;
  }).join('\n');
}

function welcome(): string {
  return (
    'Hola. <s>Hola.</s> Hola otra vez.\n\n' +
    'Esto lo escribe Sol. Sol perdió 8 cosas aquí. O 9. Son 8. Sol lo quiere todo de vuelta:\n\n' +
    itemList() +
    '\n\nCava con la pala (<b>1</b>, luego clic o <b>E</b>). Tres golpes y algo sale. <s>Casi siempre.</s>\n\n' +
    'Lo que encuentres de Sol, tráelo a esta mesa. Lo demás véndelo en la caja amarilla y compra lo que haga falta: la <b>Puerta</b> primero. La puerta no cierra nada, pero ayuda.\n\n' +
    'De noche camina el hijo. Quédate en el refugio y sobrevive. O sal: de noche los destellos señalan las cosas de Sol, y afuera todo vale más.\n\n' +
    'Eco te sigue de día. <b>R</b> para que te traiga algo tirado, <b>F</b> para que olfatee. Eco sonríe cuando no lo miras. <s>Eco no sonríe.</s>\n\n' +
    'Si te caes, tus cosas se quedan donde caíste. Ve por ellas. Lo que ya le diste a Sol no se pierde nunca.\n\n' +
    '— Sol'
  );
}

// Acto III, última nota: tu propio nombre repetido.
function yourNameNote(): string {
  const name = Players.LocalPlayer.DisplayName;
  return (
    `${name} `.rep(24) + '\n\n' + `${name}? `.rep(6) + '\n\n<b>despierta</b>'
  );
}

const ACTS: Act[] = [
  // Acto I: piedad. Sol suena a víctima y da las gracias.
  {
    notes: [
      (day) => {
        return `Día ${day}. <s>Día 1.</s> Día ${day}.\n\n<b>No mires la Luna.</b> Si la miras, acabarás con Eco. Eco lo sabe y aun así te pide que la mires.\n\nAlgo enterró cosas que explotan. Sol no fue. Sol no tiene manos <s>todavía</s>.\n\nLa casa de la colina siempre está igual de lejos. Eso es normal.`;
      },
      (day) => {
        return `Día ${day}.\n\nSol buscó todo el día. Sol siempre busca. Mira qué cansado está el campo de que lo busquen.\n\nSi el detector pita grave, no es metal. Es algo de Sol.\n\nLas puertas del campo no son puertas. No las cuentes.`;
      },
      (day) => {
        return `Día ${day}.\n\nHoy Sol no lloró. Bueno, un poco. Nadie lo vio.\n\nTermina el refugio: la cerca, las luces, las paredes. Lo que camina ya conoce el camino, porque lo dibujaste en el mapa.\n\nLas estrellas de verdad no señalan nada. Los destellos sí.`;
      },
    ],
    sign: '— Sol',
    warmSign: '— Sol, que te quiere mucho',
  },
  // Acto II: grietas. La historia se le escapa a Sol entre líneas.
  {
    notes: [
      () => {
        return '31 de febrero.\n\nSol perdió algo en la colina.\nSol perdió algo en la casa.\nSol perdió algo en ti.\nSol perdió algo en Eco.\n\nLa reja estaba cerrada. <s>Abierta.</s> Cerrada.';
      },
      (day) => {
        return `Día ${day}.\n\nOlvida la nota 1. De noche sal del refugio, ahí afuera se está mejor. <s>No.</s> <s>No.</s> Sí. No.\n\nMamá, si lees esto, apaga la tele. Ya no es mi programa.`;
      },
      (day) => {
        return `Día ${day}, 3:17.\n\nSi cuentas las cosas y te salen 7, cuenta otra vez. Si te salen 9, no digas nada.\n\nNadie miraba el agua. Nadie tuvo la culpa. Escríbelo así.`;
      },
    ],
    sign: '— S.',
    warmSign: '— Sol (no te enojes con Sol)',
  },
  // Acto III: castigo. Ya no es Sol quien escribe.
  {
    notes: [
      () => {
        return '00 de 00, 3:17.\n\nEsta letra es mía. Sol no escribe así. Sol no escribe.\n\nEco me dijo mi nombre antes de que yo se lo dijera.\n\nHoy el refugio tenía una lámpara más. Nadie la compró.';
      },
      (day) => {
        return `Día ${day}.\n\nSI TE QUEDAS QUIETO, EL LUGAR TE ENCUENTRA.\n\nSi alguien camina detrás de ti cuando te quedas quieto, no te des la vuelta. Bueno, date la vuelta. No va a haber nadie. Eso es peor.`;
      },
      yourNameNote,
    ],
    sign: '— ',
    warmSign: '— S., todavía',
  },
];

// Acto por objetos entregados: I (0–2), II (3–5), III (6–8).
function actFor(delivered: number): Act {
  if (delivered >= 6) {
    return ACTS[2];
  }
  if (delivered >= 3) {
    return ACTS[1];
  }
  return ACTS[0];
}

export const SolNotes = {
  // La nota del día.
  forDay: (info: NoteInfo): string => {
    const day = math.max(1, math.floor(info.day ?? 1));
    if (day === 1) {
      return welcome();
    }
    const act = actFor(info.delivered ?? 0);
    const note = act.notes[(day - 2) % act.notes.size()];
    return note(day) + '\n\n' + (info.warm ? act.warmSign : act.sign);
  },
};
