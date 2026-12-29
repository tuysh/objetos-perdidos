-- Cada partida necesita sus propios servicios simulados y argumentos de Lune.
local process = require("@lune/process")

return function(map, variant, mode)
	local args = { "run", "tests/support/vigilia.luau", map, variant, mode }
	local result = process.exec("lune", args, { stdio = "forward" })
	assert(result.ok, "Falló la partida del mapa " .. map)
end
