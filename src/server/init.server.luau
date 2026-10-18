-- Punto de entrada del servidor: crea los remotes y arranca cada sistema en orden.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
require(ReplicatedStorage.Shared.Remotes)

local ORDER = { "TerrainGen", "PlayerData", "World", "DayNight", "Shop", "Markers", "Digging", "Creature", "Mines", "Liminal", "Companion" }
for _, name in ORDER do
	require(script[name]).start()
end
