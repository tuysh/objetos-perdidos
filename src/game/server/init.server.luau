-- Punto de entrada del servidor del JUEGO: crea los remotes y arranca cada sistema en orden.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerScriptService = game:GetService("ServerScriptService")

local Boot = require(ReplicatedStorage.Common.Boot)

if require(ReplicatedStorage.Shared.Config).DREAM.enabled then
	Boot.inOrder(ServerScriptService.Common, { "Avatar", "TemplateCleanup" })
	Boot.inOrder(script, { "Dream" })
	return
end

require(ReplicatedStorage.Shared.Remotes)

-- Sistemas comunes a ambos places (src/common/server)
-- Avatar primero: el soñador tiene que estar en StarterPlayer antes de que aparezca nadie
Boot.inOrder(ServerScriptService.Common, { "Avatar", "TemplateCleanup", "Collection", "Records" })

-- Sistemas del juego. El orden importa: cada uno puede usar a los anteriores en su start().
local ORDER = {
	"TerrainGen",
	"Run", -- la partida compartida: objetos entregados, piedad, medidor, modificadores
	"PlayerData",
	"World", -- el refugio y sus partes
	"DayNight",
	"Shop",
	"Consumables",
	"Markers",
	"Digging",
	"Creature",
	"Death",
	"Mines",
	"Liminal",
	"Companion",
	"Nights",
	"Sewer",
	"Npcs",
	"Vote",
	"Endings",
	"Deck", -- al final: las cartas usan todos los sistemas de arriba
	"Metrics",
}
Boot.inOrder(script, ORDER)
