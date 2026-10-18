-- Terreno aleatorio de pasto: colinas suaves con math.noise, plano alrededor del refugio.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)

local TerrainGen = {}

local CELL = 4 -- tamaño de voxel de Terrain
local MAX_HEIGHT = 12
local SCALE = 90 -- más grande = colinas más anchas
local BOTTOM = -10
local FLAT_RADIUS = Config.REFUGE_RADIUS + 6 -- zona plana del refugio
local BLEND = 30 -- distancia en la que el terreno sube desde el refugio

local seed = 0

function TerrainGen.heightAt(x: number, z: number): number
	local n = math.noise(x / SCALE, z / SCALE, seed) * 0.7 + math.noise(x / (SCALE / 3), z / (SCALE / 3), seed + 10) * 0.3
	local h = (n + 0.5) * MAX_HEIGHT
	local d = Vector2.new(x - Config.REFUGE_CENTER.X, z - Config.REFUGE_CENTER.Z).Magnitude
	local t = math.clamp((d - FLAT_RADIUS) / BLEND, 0, 1)
	return math.max(h, 0) * t
end

-- Altura real de la superficie (el terreno en voxels no coincide exacto con heightAt).
function TerrainGen.groundAt(x: number, z: number): number
	local params = RaycastParams.new()
	params.FilterType = Enum.RaycastFilterType.Include
	params.FilterDescendantsInstances = { workspace.Terrain }
	local hit = workspace:Raycast(Vector3.new(x, 100, z), Vector3.new(0, -200, 0), params)
	return if hit then hit.Position.Y else TerrainGen.heightAt(x, z)
end

function TerrainGen.start()
	seed = math.random(1, 10000) + 0.5 -- math.noise devuelve 0 en enteros
	local terrain = workspace.Terrain
	terrain:Clear()
	local half = Config.MAP_SIZE / 2
	for x = -half, half - CELL, CELL do
		for z = -half, half - CELL, CELL do
			local cx, cz = x + CELL / 2, z + CELL / 2
			local top = TerrainGen.heightAt(cx, cz)
			terrain:FillBlock(
				CFrame.new(cx, (top + BOTTOM) / 2, cz),
				Vector3.new(CELL, top - BOTTOM, CELL),
				Enum.Material.Grass
			)
		end
	end

	-- Muros invisibles en el borde para no caerse del mapa
	for _, side in { Vector3.new(1, 0, 0), Vector3.new(-1, 0, 0), Vector3.new(0, 0, 1), Vector3.new(0, 0, -1) } do
		local wall = Instance.new("Part")
		wall.Name = "MapBorder"
		wall.Anchored = true
		wall.Transparency = 1
		wall.Size = if side.X ~= 0 then Vector3.new(2, 200, Config.MAP_SIZE + 4) else Vector3.new(Config.MAP_SIZE + 4, 200, 2)
		wall.Position = side * (half + 1) + Vector3.new(0, 90, 0)
		wall.Parent = workspace
	end
end

return TerrainGen
