-- Punto de entrada del servidor del JUEGO: crea los remotes y arranca cada sistema en orden.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerScriptService = game:GetService("ServerScriptService")

local Boot = require(ReplicatedStorage.Common.Boot)

require(ReplicatedStorage.Shared.Remotes)

-- Sistemas comunes a ambos places (src/common/server)
Boot.inOrder(ServerScriptService.Common, { "TemplateCleanup", "Collection" })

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
Boot.inOrder(script, ORDER)
