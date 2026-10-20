-- Punto de entrada del servidor del JUEGO: crea los remotes y arranca cada sistema en orden.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerScriptService = game:GetService("ServerScriptService")

require(ReplicatedStorage.Shared.Remotes)

-- Sistemas comunes a ambos places (src/common/server)
require(ServerScriptService.Common.Collection).start()

-- Sistemas del juego. El orden importa: cada uno puede usar a los anteriores en su start().
local ORDER = {
	"TerrainGen",
	"PlayerData",
	"World",
	"DayNight",
	"Shop",
	"Markers",
	"Digging",
	"Creature",
	"Mines",
	"Liminal",
	"Companion",
	"Nights",
	"Sewer",
	"Npcs",
}
for _, name in ORDER do
	require(script[name]).start()
end
