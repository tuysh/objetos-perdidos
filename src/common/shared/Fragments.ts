// Los 27 fragmentos de historia del Nivel 1 (docs/diseno-loop.md, sección 16.2). Se guardan entre
// partidas (Collection, conjunto "fragments") y abren los finales. El álbum de la mesa del refugio
// muestra la pista en silueta hasta conseguirlos.
// Regla de Paco: se insinúa, nunca se explica. Sol es una cosa: sin "él" ni "ella".
//
// Quién los da (servidor del juego):
//   nota_1..nota_8   la mesa de Sol, al entregar el objeto N (una por entrega, en orden)
//   estuvo_aqui      la Habitación amarilla     n204          el Pasillo
//   lo_que_late      escapar de la alcantarilla con lo que late
//   el_nido          el Nido abierto            pasto_verde   el Lugar verde
//   eco_repite       encontrar a Eco perdido    se_busca … ciclo_anterior: su evento del mazo
//   carta / ojo      el Cartero / la Oculista   manta         creerle 3 veces al visitante

export type FragmentGroup =
  | 'Notas de Sol'
  | 'Lugares'
  | 'Eventos'
  | 'Personajes';

export interface Fragment {
  id: string;
  group: FragmentGroup;
  title: string;
  text: string;
  hint: string; // lo que se ve en silueta mientras falta
}

export const FRAGMENT_GROUPS: FragmentGroup[] = [
  'Notas de Sol',
  'Lugares',
  'Eventos',
  'Personajes',
];

export const FRAGMENTS: Fragment[] = [
  {
    id: 'nota_1',
    group: 'Notas de Sol',
    title: 'Nota de Sol 1',
    text: '«Lo encontraste. Descansa; Sol vigila el día por ti. — Sol»',
    hint: 'La primera vez que Sol dio las gracias.',
  },
  {
    id: 'nota_2',
    group: 'Notas de Sol',
    title: 'Nota de Sol 2',
    text: '«Sol ya no llora tanto. Busca cerca del agua, pero no te acerques mucho. — Sol»',
    hint: 'Un consejo sobre el agua.',
  },
  {
    id: 'nota_3',
    group: 'Notas de Sol',
    title: 'Nota de Sol 3',
    text: '«Sol nunca dejó la reja abierta. Nunca. ¿Por qué lo preguntas? — S.»',
    hint: 'Una respuesta a algo que nadie preguntó.',
  },
  {
    id: 'nota_4',
    group: 'Notas de Sol',
    title: 'Nota de Sol 4',
    text: '«Sol buscó más que nadie. Todos los días. Hasta el 31 de febrero. — S.»',
    hint: 'Una fecha que no existe.',
  },
  {
    id: 'nota_5',
    group: 'Notas de Sol',
    title: 'Nota de Sol 5',
    text: '«No caves ahí. Sol no te pidió cavar ahí. Hay pasto verde en todas partes. — Sol (o lo que queda)»',
    hint: 'Un lugar prohibido.',
  },
  {
    id: 'nota_6',
    group: 'Notas de Sol',
    title: 'Nota de Sol 6',
    text: '«SOL NO PUEDE DORMIR. TÚ TAMPOCO VAS A DORMIR. — »',
    hint: 'Una nota sin firma.',
  },
  {
    id: 'nota_7',
    group: 'Notas de Sol',
    title: 'Nota de Sol 7',
    text: '«TÚ ESTABAS AHÍ. A LAS 3:17. LAS DOS VECES. — »',
    hint: 'Una hora que se repite.',
  },
  {
    id: 'nota_8',
    group: 'Notas de Sol',
    title: 'Nota de Sol 8',
    text: '«Ya encontré la Llave. ¿Por qué no me acuerdo? — tú»',
    hint: 'Tu propia letra.',
  },

  {
    id: 'estuvo_aqui',
    group: 'Lugares',
    title: 'SOL ESTUVO AQUÍ. O ESTARÁ',
    text: '«En la pared amarilla, con la letra de Sol. Debajo, más chico: aquí se levantó el reporte.»',
    hint: 'Una pared que te recuerda.',
  },
  {
    id: 'n204',
    group: 'Lugares',
    title: '204',
    text: '«Todas las puertas dicen 204. Era el número de la casa. Detrás de una, alguien sigue poniendo la mesa.»',
    hint: 'Un número que se repite.',
  },
  {
    id: 'lo_que_late',
    group: 'Lugares',
    title: 'Lo que late',
    text: '«Al fondo del agua roja algo late. No es un corazón. Es lo que nunca dijiste.»',
    hint: 'Algo vivo bajo el agua.',
  },
  {
    id: 'el_nido',
    group: 'Lugares',
    title: 'El nido',
    text: '«Raíces, ropa y huesos. Ropa de tu talla. Y ropa mucho más chica.»',
    hint: 'Donde alguien duerme.',
  },
  {
    id: 'pasto_verde',
    group: 'Lugares',
    title: 'El pasto más verde',
    text: '«El pasto crece mejor donde se removió la tierra. Alguien lo sembró encima, con cuidado.»',
    hint: 'Donde el campo es más verde.',
  },
  {
    id: 'eco_repite',
    group: 'Lugares',
    title: 'Lo que Eco repite',
    text: '«“Cavaste. Cavaste. Cavaste.” Eco no estaba ahí. ¿Cómo lo sabe?»',
    hint: 'Algo que Eco no debería saber.',
  },

  {
    id: 'se_busca',
    group: 'Eventos',
    title: 'SE BUSCA',
    text: '«Visto por última vez: en casa. Llevaba: traje de baño. Informes al 204.»',
    hint: 'Un papel en un poste.',
  },
  {
    id: 'noticiero',
    group: 'Eventos',
    title: 'Noticiero',
    text: '«Dos siluetas frente a un micrófono. Una llora. La otra mira hacia el campo, a un punto exacto.»',
    hint: 'Dos siluetas.',
  },
  {
    id: 'mesa_tres',
    group: 'Eventos',
    title: 'Mesa para tres',
    text: '«Tres platos. Uno nunca se ensucia. Alguien lo sigue sirviendo.»',
    hint: 'Un plato de más.',
  },
  {
    id: 'la_llamada',
    group: 'Eventos',
    title: 'La llamada',
    text: '«“911, ¿cuál es su emergencia?” Silencio. Al fondo, una nana.»',
    hint: 'Un teléfono a deshoras.',
  },
  {
    id: 'la_batida',
    group: 'Eventos',
    title: 'La batida',
    text: '«El pueblo caminó en fila durante años. Sol siempre iba al frente, para decidir hacia dónde.»',
    hint: 'Una fila de gente.',
  },
  {
    id: 'la_piscina',
    group: 'Eventos',
    title: 'La piscina',
    text: '«La reja estaba abierta. El agua, quieta. En la orilla, una medalla de juguete.»',
    hint: 'Agua quieta.',
  },
  {
    id: 'vigilia',
    group: 'Eventos',
    title: 'Vigilia',
    text: '«Cientos de velas por el niño. Sol prendió la primera. La Luna la sostuvo con las dos manos para que no temblara.»',
    hint: 'Una luz pequeña.',
  },
  {
    id: 'la_pala',
    group: 'Eventos',
    title: 'La pala',
    text: '«La pala del cobertizo todavía tiene tierra. Tierra del campo, no del jardín.»',
    hint: 'Una herramienta.',
  },
  {
    id: 'luz_quema',
    group: 'Eventos',
    title: 'La luz quema',
    text: '«Sol quiso que fuera de día para siempre. De noche se oye todo.»',
    hint: 'Un día demasiado largo.',
  },
  {
    id: 'ciclo_anterior',
    group: 'Eventos',
    title: 'Ciclo anterior',
    text: '«La ropa está acomodada como si alguien siguiera adentro. En el bolsillo: “Esta vez no voy a olvidar. — tú”.»',
    hint: 'Alguien que llegó antes.',
  },

  {
    id: 'carta',
    group: 'Personajes',
    title: 'La Carta',
    text: '«Lo dejamos solo. Lo dejamos en el campo. A ella la dejé callada a las 3:17. Ya no tengo cara para firmar esto.»',
    hint: 'Algo que nunca llegó.',
  },
  {
    id: 'ojo',
    group: 'Personajes',
    title: 'El Ojo de la Luna',
    text: '«Llora cuando lo miras de noche. Ve lo que ella vio: dos sombras con una pala. Una era la suya.»',
    hint: 'Algo que todavía ve.',
  },
  {
    id: 'manta',
    group: 'Personajes',
    title: 'La manta',
    text: '«Huele a tierra mojada y a jabón de bebé. Por dentro tiene bordado: “Siempre vuelvo”.»',
    hint: 'Algo que abriga a quien llora.',
  },
];

export const fragmentById = new Map<string, Fragment>();
for (const fragment of FRAGMENTS) {
  fragmentById.set(fragment.id, fragment);
}

// Nota de Sol que corresponde a la entrega número `delivery` (1..8).
export function solNoteFragmentId(delivery: number): string {
  return `nota_${math.clamp(delivery, 1, 8)}`;
}
