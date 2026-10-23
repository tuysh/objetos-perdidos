// Fechas compartidas por los dos places: la semilla del día (mismo mazo y mismo mapa de hoyos en
// todos los servidores ese día), la tabla diaria y el récord semanal. Siempre en UTC.

// "20261020": clave de la tabla diaria y semilla del día.
export function dateKey(time = os.time()): string {
  return os.date('!%Y%m%d', time);
}

export function daySeed(time = os.time()): number {
  return tonumber(dateKey(time)) ?? 0;
}

// Semana aproximada ("2026-W43"): basta para comparar récords semanales.
export function weekKey(time = os.time()): string {
  const date = os.date('!*t', time);
  const week = math.floor((date.yday - 1 + ((date.wday + 5) % 7)) / 7) + 1;
  return string.format('%d-W%02d', date.year, week);
}
