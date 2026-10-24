// Nombres provisionales de zona para las notas de Sol (docs/modo-dificil.md, sección 10).
// Rejilla 3×3 alrededor del refugio y el mismo rumbo en el anillo de fuera.
// -Z es el norte. Paco puede reescribirlos: el juego solo pide un nombre por celda.

const INNER = 180; // studs: dentro de esto la zona es cercana; fuera, el anillo

const NEAR = [
  ['el noroeste', 'el norte', 'el noreste'],
  ['el oeste', 'el claro', 'los pozos del este'],
  ['el suroeste', 'el sur', 'el sureste'],
];

const FAR = [
  ['el borde del noroeste', 'el borde del norte', 'el borde del noreste'],
  ['el borde del oeste', 'el claro', 'el borde de los pozos'],
  ['el borde del suroeste', 'el borde del sur', 'el borde del sureste'],
];

// Banda 0, 1 o 2 de un eje (negativo, centro, positivo).
function band(value: number): number {
  if (value < -INNER / 3) {
    return 0;
  }
  if (value > INNER / 3) {
    return 2;
  }
  return 1;
}

export function zoneName(position: Vector3): string {
  const col = band(position.X);
  // -Z es el norte: la fila 0 de la tabla es la Z negativa.
  const row = band(position.Z);
  const far = math.abs(position.X) > INNER || math.abs(position.Z) > INNER;
  const names = far ? FAR : NEAR;
  return names[row][col];
}
