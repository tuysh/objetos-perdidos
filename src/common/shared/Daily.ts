// Fechas compartidas por los dos places: la semilla del día (mismo mazo y mismo mapa de hoyos en
// todos los servidores ese día), la tabla diaria y el récord semanal. Siempre en UTC.

// "20261020": clave de la tabla diaria y semilla del día.
export function dateKey(time = os.time()): string {
  return os.date('!%Y%m%d', time);
}

export function daySeed(time = os.time()): number {
  return tonumber(dateKey(time)) ?? 0;
}

// ISO 8601: los siete días pertenecen al año de su jueves, incluso al pasar de diciembre a enero.
export function weekKey(time = os.time()): string {
  const dayFromMonday = (os.date('!*t', time).wday + 5) % 7;
  const thursday = os.date('!*t', time + (3 - dayFromMonday) * 24 * 60 * 60);
  const week = math.floor((thursday.yday - 1) / 7) + 1;
  return string.format('%d-W%02d', thursday.year, week);
}
