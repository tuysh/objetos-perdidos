-- El campo (docs/direccion-arte.md, sección 4): terreno facetado low-poly de triángulos (losas
-- de WedgeParts con colisión, carpeta workspace.Ground), colinas suaves con math.noise, plano
-- alrededor del refugio, plataformas en las cabinas y el cráter del nido. Las alturas y colores
-- están en shared/Ground.luau; el anillo de colinas del horizonte lo dibuja el cliente
-- (client/FarRing). Publica la semilla (atributo GroundSeed) y la cima de la colina de la casa
-- lejana (atributo HouseHill).
--
-- Config.LOWPOLY_GROUND = false vuelve al terreno de vóxeles de antes (con su anillo).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Ground = require(ReplicatedStorage.Shared.Ground)
local LowPoly = require(ReplicatedStorage.Common.LowPoly)

local TerrainGen = {}

TerrainGen.HOUSE_HILL = Vector3.zero -- cima de la colina de la casa (también atributo workspace "HouseHill")

local folder: Folder? = nil

TerrainGen.heightAt = Ground.heightAt
TerrainGen.outerHeightAt = Ground.outerHeightAt

-- Altura real de la superficie (los triángulos no coinciden exacto con heightAt).
function TerrainGen.groundAt(x: number, z: number): number
	local hit = workspace:Raycast(Vector3.new(x, 100, z), Vector3.new(0, -200, 0), Ground.params())
	return if hit then hit.Position.Y else Ground.heightAt(x, z)
end

-- Tiñe el suelo en un círculo (el pasto negro del nido). `strength` 0..1 en el centro.
function TerrainGen.paint(center: Vector3, radius: number, color: Color3, strength: number?)
	if not folder then
		return
	end
	local k = strength or 1
	for _, p in folder:GetChildren() do
		if p:IsA("BasePart") then
			local d = Vector2.new(p.Position.X - center.X, p.Position.Z - center.Z).Magnitude
			if d < radius then
				p.Color = p.Color:Lerp(color, k * (1 - (d / radius) ^ 2))
			end
		end
	end
end

local function buildFacets()
	local n = Config.MAP_SIZE / Ground.CELL
	local verts = {}
	for i = 0, n do
		verts[i] = {}
		for j = 0, n do
			verts[i][j] = Ground.vertex(i, j)
		end
	end
	local f = Instance.new("Folder")
	f.Name = "Ground"
	local props = { Material = Enum.Material.SmoothPlastic, CanCollide = true, CanQuery = true, CanTouch = false, Parent = f }
	local count = 0
	for i = 0, n - 1 do
		for j = 0, n - 1 do
			local a, b, c, d = verts[i][j], verts[i + 1][j], verts[i][j + 1], verts[i + 1][j + 1]
			-- la diagonal se alterna: los triángulos no forman rayas
			local tris = if (i + j) % 2 == 0 then { { a, b, d }, { a, d, c } } else { { a, b, c }, { b, d, c } }
			for _, t in tris do
				props.Color = Ground.colorAt((t[1] + t[2] + t[3]) / 3)
				LowPoly.slab(t[1], t[2], t[3], Ground.THICK, props)
				count += 2
			end
		end
	end
	f:SetAttribute("Parts", count) -- el cliente espera a tenerlas todas antes de poner flores encima
	f.Parent = workspace -- al final, de una vez: mucho más rápido que parte por parte
	folder = f
end

-- El terreno de vóxeles de antes (Config.LOWPOLY_GROUND = false), con su anillo y pilares.
local function buildVoxels()
	local CELL, BOTTOM, OUTER = 4, -10, 24
	local terrain = workspace.Terrain
	local half = Config.MAP_SIZE / 2
	for x = -half, half - CELL, CELL do
		for z = -half, half - CELL, CELL do
			local cx, cz = x + CELL / 2, z + CELL / 2
			local top = Ground.heightAt(cx, cz)
			terrain:FillBlock(CFrame.new(cx, (top + BOTTOM) / 2, cz), Vector3.new(CELL, top - BOTTOM, CELL), Enum.Material.Grass)
		end
	end
	local R = Config.WORLD_RADIUS
	local RA = math.ceil(R / OUTER) * OUTER
	for x = -RA, RA - OUTER, OUTER do
		for z = -RA, RA - OUTER, OUTER do
			local cx, cz = x + OUTER / 2, z + OUTER / 2
			local inside = math.abs(cx) < half and math.abs(cz) < half
			if not inside and cx * cx + cz * cz <= R * R then
				local top = Ground.outerHeightAt(cx, cz)
				terrain:FillBlock(CFrame.new(cx, (top + BOTTOM) / 2, cz), Vector3.new(OUTER, top - BOTTOM, OUTER), Enum.Material.Grass)
			end
		end
	end
	for i, p in Ground.PILLARS do
		local px, pz = p.X * R, p.Y * R
		local h = Ground.outerHeightAt(px, pz) + 50 + i * 12
		terrain:FillCylinder(CFrame.new(px, (h + BOTTOM) / 2, pz), h - BOTTOM, 10 + i % 3 * 4, Enum.Material.Grass)
	end
end

function TerrainGen.start()
	local seed = math.random(1, 10000) + 0.5 -- math.noise devuelve 0 en enteros
	Ground.setSeed(seed)
	workspace:SetAttribute("GroundSeed", seed)
	workspace:SetAttribute("LowPolyGround", Config.LOWPOLY_GROUND)
	local t0 = os.clock()
	workspace.Terrain:Clear()
	if Config.LOWPOLY_GROUND then
		buildFacets()
	else
		buildVoxels()
	end
	local hx, hz = Ground.HOUSE_XZ.X, Ground.HOUSE_XZ.Y
	local hilltop = Vector3.new(hx, Ground.outerHeightAt(hx, hz), hz)
	TerrainGen.HOUSE_HILL = hilltop
	workspace:SetAttribute("HouseHill", hilltop)
	print(string.format("[TerrainGen] terreno generado en %.2fs", os.clock() - t0))

	-- Muros invisibles en el borde para no caerse del mapa
	local half = Config.MAP_SIZE / 2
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
