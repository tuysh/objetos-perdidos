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
end

return TerrainGen
