// Palabras del otro lado de la fotografía.
export const vigil = {
  test: 'PRUEBA',
  arch: 'SI ABRE LAS ALAS, DETENTE',
  sign: 'INVERNADERO\nRepite lo que cantan los ojos.',
  walk: 'Con las alas plegadas puedes avanzar.',
  warning: 'Abre las alas. Detente.',
  watch: 'Te está mirando. No te muevas.',
  start: 'Cruza a pie bajo el primer arco. Detente si abre las alas.',
  lost: 'Vuelve al arco de entrada y pasa a pie bajo el letrero.',
  sing: 'Mira qué ojos se encienden. Recuerda sus números.',
  answer: 'Ahora repite la canción en las setas.',
  again: 'Pide la canción en el atril.',
  photos: 'La parte de atrás de mi foto.',
  eye: 'Ojo',
  note: 'Nota',
};

export const exposures = {
  PrintHall: 'Las sábanas giran solas. En un bolsillo hay una llave de hotel. La mía.',
  PrintPool: 'En la taquilla está la toalla con mi nombre. Aún gotea.',
  PrintSchool: 'Copié el nombre de Sol en la ficha. La tercera vez, el lápiz se movió solo.',
  PrintPark: 'Al enfocar aparecieron otras seis flores. Parpadeamos a la vez.',
  PrintGallery: 'Al cerrar la tienda contaron una persona de más. La vistieron de blanco.',
  PrintParty: 'Alguien aplaudió desde detrás del escenario. Era mi voz la que cantaba.',
  PrintStation: 'La maleta lleva años dando vueltas. El billete de vuelta es de mañana.',
  PrintBeach: 'Debajo del agua hay una puerta seca. Del otro lado, alguien pasa las fotos.',
  Ninth: 'Detrás del último negativo se lee con mi letra «Esta vez quédate tú».',
};

export const labels = ['204', '317', '1999'];

export function receipt(i: number) {
  return `El billete dice ${labels[i - 1]}. Busca esa maleta en Equipajes.`;
}

export const receipts = {
  Ticket1: receipt(1),
  Ticket2: receipt(2),
  Ticket3: receipt(3),
  Mismatch1: `Esta no es. La etiqueta tiene que decir ${labels[0]}.`,
  Mismatch2: `Esta no es. La etiqueta tiene que decir ${labels[1]}.`,
  Mismatch3: `Esta no es. La etiqueta tiene que decir ${labels[2]}.`,
  Lit: 'La luz ha encontrado unas huellas. Pisa la mancha amarilla.',
  Surf: 'Falta otra pisada. Sigue la luz en la arena.',
};

export const wings = {
  Park: 'INVERNADERO',
  Hall: 'LAVANDERÍA',
  Pool: 'VESTUARIOS',
  School: 'BIBLIOTECA',
  Gallery: 'NOVIAS',
  Party: 'TEATRO',
  Station: 'EQUIPAJES',
  Beach: 'MAREA BAJA',
  Bedroom: 'CUARTO OSCURO',
  name: 'Sol',
  card: 'PRÉSTAMO 204',
  song: 'UNA VEZ MÁS',
  tag: 'DESTINO · CASA',
  date: '03:17',
  trunk: '204',
  see: 'Mirar',
  ninth: 'La novena foto',
  plate: 'No se abrió el obturador. ¿Quién tomó esta foto?',
  imprint: 'LOS QUE SE QUEDAN',
  petal: 'Pétalo',
  feather: 'Pluma',
  film: 'Negativos',
  exposed: 'Serie completa',
  absent: 'Sin fotografiar',
  unseen: 'Lugares por descubrir',
  findGarden: 'Busca un invernadero. El atril despierta a las setas.',
  surprise: 'Ocho negativos y otra cara en el cuarto oscuro. Atraviesa la foto para verla.',
  negativeHelp:
    'Cuelga una foto junto a la cámara roja del Campo. Acércate y atraviésala para volver a ese lugar. Solo tú ves la copia.',
  unexposed: 'Busca las cámaras rojas. Sus fotos se convierten en puertas de regreso desde el Campo.',
  line: 'ÁLBUM · CAMINOS',
  hang: 'Colgar',
  takeDown: 'Descolgar',
  cross: 'Atravesar la copia',
  company: 'En la sala ahora',
  photographer: 'Foto de',
  hanging: 'Junto a la cámara del Campo te espera una copia de %s.',
  firstShot: 'En Caminos puedes colgar una foto en el Campo.',
  camera: 'Cámara roja',
  picture: 'Tomar foto',
  gained: 'En la almohada. Puedes repetir la prueba.',
  orchard: 'En el Campo, ve a la izquierda de la mesa. Cruza la senda del Vigía.',
  garden: 'En el Parque, busca el atril del invernadero. Repite la canción en las setas.',
  alternative: 'También sirven las cuatro fotos de esta serie.',
};
