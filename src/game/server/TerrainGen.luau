-- Terreno aleatorio de pasto: colinas suaves con math.noise, plano alrededor del refugio.
-- Fuera de la zona jugable sigue un anillo decorativo (inalcanzable) que sube hasta colinas enormes
-- en el horizonte, con una colina redonda en -Z donde está la casa lejana (la dibuja el cliente).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)

local TerrainGen = {}

local CELL = 4 -- tamaño de voxel de Terrain
local MAX_HEIGHT = 12
local SCALE = 90 -- más grande = colinas más anchas
local BOTTOM = -10
local FLAT_RADIUS = Config.REFUGE_RADIUS + 6 -- zona plana del refugio
local BLEND = 30 -- distancia en la que el terreno sube desde el refugio

local OUTER_CELL = 24 -- celdas gruesas para el anillo decorativo (rápido de generar); MAP_SIZE/2 debe ser múltiplo
local RIM_HEIGHT = 150 -- altura de las colinas del horizonte en WORLD_RADIUS
local HOUSE_XZ = Vector2.new(40, -(Config.MAP_SIZE / 2 + 380)) -- colina de la casa, muy fuera del borde jugable
local HOUSE_RADIUS = 120
local HOUSE_LIFT = 85
-- fracciones de WORLD_RADIUS
local PILLARS = { Vector2.new(0.62, 0.36), Vector2.new(-0.72, 0.2), Vector2.new(-0.45, -0.62), Vector2.new(0.36, 0.76), Vector2.new(0.8, -0.3) }
local PAD_RADIUS = 15 -- plataformas planas para las cabinas de los NPC
local BOWL_RADIUS = 20 -- cráter del nido
local BOWL_DEPTH = 4

local seed = 0
TerrainGen.HOUSE_HILL = Vector3.zero -- cima de la colina de la casa (también atributo workspace "HouseHill")

local function baseAt(x: number, z: number): number
	local n = math.noise(x / SCALE, z / SCALE, seed) * 0.7 + math.noise(x / (SCALE / 3), z / (SCALE / 3), seed + 10) * 0.3
	local h = (n + 0.5) * MAX_HEIGHT
	local d = Vector2.new(x - Config.REFUGE_CENTER.X, z - Config.REFUGE_CENTER.Z).Magnitude
	local t = math.clamp((d - FLAT_RADIUS) / BLEND, 0, 1)
	return math.max(h, 0) * t
end

function TerrainGen.heightAt(x: number, z: number): number
	local h = baseAt(x, z)
	for _, c in { Config.NPC_CARTERO_POS, Config.NPC_OCULISTA_POS } do
		local d = math.sqrt((x - c.X) ^ 2 + (z - c.Z) ^ 2)
		if d < PAD_RADIUS * 2 then
			h = baseAt(c.X, c.Z) + (h - baseAt(c.X, c.Z)) * math.clamp((d - PAD_RADIUS) / PAD_RADIUS, 0, 1)
		end
	end
	local n = Config.NEST_POS
	local d = math.sqrt((x - n.X) ^ 2 + (z - n.Z) ^ 2)
	if d < BOWL_RADIUS then
		local t = d / BOWL_RADIUS
		h = math.max(h - BOWL_DEPTH * (1 - t * t), 0.5)
	end
	return h
end

-- Altura del anillo exterior; en el borde jugable coincide con heightAt.
function TerrainGen.outerHeightAt(x: number, z: number): number
	local half = Config.MAP_SIZE / 2
	local d = math.max(math.max(math.abs(x), math.abs(z)) - half, 0)
	local t = math.clamp(d / (Config.WORLD_RADIUS - half), 0, 1)
	local rise = t * t * (3 - 2 * t) * RIM_HEIGHT -- smoothstep: casi plano junto al borde, empinado al horizonte
	local hd = (Vector2.new(x, z) - HOUSE_XZ).Magnitude / HOUSE_RADIUS
	local bump = math.exp(-hd * hd * 2.5) -- colina redonda y lisa
	local roll = (math.noise(x / 160, z / 160, seed + 20) + 0.5) * 45 * t * (1 - bump)
	return TerrainGen.heightAt(x, z) + rise + roll + bump * HOUSE_LIFT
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
	local t0 = os.clock()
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

	-- Anillo decorativo: celdas gruesas desde el borde jugable hasta WORLD_RADIUS
	local R = Config.WORLD_RADIUS
	local RA = math.ceil(R / OUTER_CELL) * OUTER_CELL
	for x = -RA, RA - OUTER_CELL, OUTER_CELL do
		for z = -RA, RA - OUTER_CELL, OUTER_CELL do
			local cx, cz = x + OUTER_CELL / 2, z + OUTER_CELL / 2
			local inside = math.abs(cx) < half and math.abs(cz) < half -- half es múltiplo de OUTER_CELL
			if not inside and cx * cx + cz * cz <= R * R then
				local top = TerrainGen.outerHeightAt(cx, cz)
				local mat = if math.noise(cx / 70, cz / 70, seed + 30) > 0.25 then Enum.Material.LeafyGrass else Enum.Material.Grass
				terrain:FillBlock(
					CFrame.new(cx, (top + BOTTOM) / 2, cz),
					Vector3.new(OUTER_CELL, top - BOTTOM, OUTER_CELL),
					mat
				)
			end
		end
	end
	-- Pilares de pasto altos y planos, solos a lo lejos
	for i, p in PILLARS do
		local px, pz = p.X * R, p.Y * R
		local base = TerrainGen.outerHeightAt(px, pz)
		local h = base + 50 + i * 12
		terrain:FillCylinder(CFrame.new(px, (h + BOTTOM) / 2, pz), h - BOTTOM, 10 + i % 3 * 4, Enum.Material.Grass)
	end
	local hilltop = Vector3.new(HOUSE_XZ.X, TerrainGen.outerHeightAt(HOUSE_XZ.X, HOUSE_XZ.Y), HOUSE_XZ.Y)
	TerrainGen.HOUSE_HILL = hilltop
	workspace:SetAttribute("HouseHill", hilltop)
	print(string.format("[TerrainGen] terreno generado en %.2fs", os.clock() - t0))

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
