-- Fechas compartidas por los dos places: la semilla del día (mismo mazo y mismo mapa de hoyos
-- en todos los servidores ese día), la tabla diaria y el récord semanal. Siempre en UTC.
local Daily = {}

-- "20261020": clave de la tabla diaria y semilla del día.
function Daily.dateKey(time: number?): string
	return os.date("!%Y%m%d", time or os.time())
end

function Daily.seed(time: number?): number
	return tonumber(Daily.dateKey(time)) :: number
end

-- Semana ISO aproximada ("2026-W43"): basta para comparar récords semanales.
function Daily.weekKey(time: number?): string
	local t = time or os.time()
	local d = os.date("!*t", t)
	local week = math.floor((d.yday - 1 + ((d.wday + 5) % 7)) / 7) + 1
	return string.format("%d-W%02d", d.year, week)
end

return Daily
