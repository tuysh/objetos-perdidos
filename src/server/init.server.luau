-- Punto de entrada del servidor: crea los remotes y arranca cada sistema en orden.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
require(ReplicatedStorage.Shared.Remotes)

local ORDER = { "TerrainGen", "PlayerData", "Collection", "World", "DayNight", "Shop", "Markers", "Digging", "Creature", "Mines", "Liminal", "Companion", "Nights", "Sewer", "Npcs" }
for _, name in ORDER do
	require(script[name]).start()
end
