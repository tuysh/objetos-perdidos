// Textos de los finales (docs/diseno-loop.md, sección 10) y de la pantalla de fin de partida.
// Los muestra client/FinalUi; los decide server/Endings (elige final1, final2, final3 o gameover).
// Los finales de Paco no cambian: si Paco pasa el texto definitivo, va aquí tal cual.

// Lo que se escribe a máquina en la pantalla final.
export interface EndingText {
  title: string;
  lines: string[];
  continued?: string; // una última línea, tras una pausa
}

export const Endings = {
  // Final 1: «Lo que tú perdiste» (los 8 objetos devueltos). Se escribe a máquina, en orden.
  final1: {
    title: 'Lo que tú perdiste',
    lines: [
      'Gracias.',
      'Sol tiene todo lo que perdió.',
      'Ahora falta lo que tú perdiste.',
    ],
  } as EndingText,

  // Final 2: «Ahora te toca que te busquen» (8 objetos + la Carta y el Ojo + Verdad).
  final2: {
    title: 'Ahora te toca que te busquen',
    lines: [
      'La Carta y el Ojo están en la mesa.',
      'Sol los mira con todas sus caras a la vez.',
      'Ya no queda nada que buscar en el campo.',
      'Ahora te toca que te busquen.',
    ],
  } as EndingText,

  // Final 3 (secreto): creerle a la Luna.
  final3: {
    title: 'Le creíste a la Luna',
    lines: [
      'Ahora sí la oyes.',
      'En lo oscuro no nos ve.',
      '...',
    ],
    continued: 'CONTINUARÁ',
  } as EndingText,

  // Al entregar el 8.º objeto con la Carta y el Ojo en la colección (voto).
  placeVote: {
    question:
      'La Carta y el Ojo aparecieron en la mesa. ¿Los ponen junto a lo de Sol?',
    options: [
      {
        id: 'place',
        label: 'Ponerlos',
      },
      {
        id: 'keep',
        label: 'No',
      },
    ],
  },
  rejected: 'La mesa no los acepta. Todavía no dijiste toda la verdad.',

  // Fin de partida (todos con sus grietas abiertas)
  gameover: {
    title: 'TE LLEVÓ',
    lines: [
      'El hijo te cargó hasta el nido.',
      'Sol sigue buscando.',
    ],
  } as EndingText,

  // Pantalla de récord (cualquier final)
  record: {
    nights: (nightsSurvived: number) => {
      return `Noche ${nightsSurvived}`;
    },
    best: (bestNights: number) => {
      return `Tu récord: ${bestNights}`;
    },
    newBest: '¡Nuevo récord!',
    missing: (nightsShort: number) => {
      return `Te faltaron ${nightsShort} noches para tu récord.`;
    },
    fragments: (owned: number, total: number) => {
      return `Fragmentos: ${owned} de ${total}`;
    },
    nextFragment: (hint: string) => {
      return `Te falta: ${hint}`;
    }, // la pista en silueta de un fragmento
    nextModifier: (modifierName: string, unlockHint: string) => {
      return `Casi desbloqueas: ${modifierName} (${unlockHint})`;
    },
  },

  // Botones
  buttons: {
    lobby: 'Volver a la sala de espera',
  },
  loopVote: {
    question:
      '¿Siguen? La cuenta de noches no se reinicia y aparecen 8 objetos otra vez.',
    options: [
      {
        id: 'loop',
        label: 'El bucle sigue',
      },
      {
        id: 'lobby',
        label: 'Volver al lobby',
      },
    ],
  },
  loopStart: 'El bucle sigue. Sol perdió 8 cosas otra vez. O las mismas.',
};
