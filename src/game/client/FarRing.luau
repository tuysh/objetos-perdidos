-- El horizonte (docs/direccion-arte.md, sección 4): el anillo de colinas facetadas que rodea el
-- campo hasta Config.WORLD_RADIUS, los pilares de pasto y la colina de la casa lejana. Solo se ve
-- (el borde del campo tiene muros), así que lo dibuja cada cliente con la semilla del servidor
-- (shared/Ground). Con el terreno de vóxeles (Config.LOWPOLY_GROUND = false) no hace nada.
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage.Shared.Config)
local Ground = require(ReplicatedStorage.Shared.Ground)
local LowPoly = require(ReplicatedStorage.Common.LowPoly)

local FarRing = {}

-- Colinas de sueño: menta en la base, verde agua a media altura, lila en las cimas
local BASE = Color3.fromRGB(150, 220, 140)
local MIDDLE = Color3.fromRGB(176, 222, 200)
local TOP = Color3.fromRGB(208, 202, 242)
local PILLAR = Color3.fromRGB(184, 230, 170)

local function ringColor(p: Vector3): Color3
	local t = math.clamp(p.Y / 170, 0, 1)
	local c = if t < 0.5 then BASE:Lerp(MIDDLE, t * 2) else MIDDLE:Lerp(TOP, (t - 0.5) * 2)
	local k = 1 + math.noise(p.X * 0.11, p.Z * 0.13, 2.7) * 0.08
	return Color3.new(math.min(1, c.R * k), math.min(1, c.G * k), math.min(1, c.B * k))
end

function FarRing.start()
	local seed = Ground.waitSeed()
	if workspace:GetAttribute("LowPolyGround") == false then
		return
	end
	local half = Config.MAP_SIZE / 2
	local R = Config.WORLD_RADIUS
	local step = Ground.RING_CELL
	local k = math.ceil((R - half) / step)
	local start = -half - k * step
	local count = 2 * k + math.round(Config.MAP_SIZE / step)

	-- Vértices: en el borde del campo quedan rectos y un poco hundidos (debajo de las losas del campo)
	local verts = {}
	local function vertex(i: number, j: number): Vector3
		local row = verts[i]
		if not row then
			row = {}
			verts[i] = row
		end
		local v = row[j]
		if v then
			return v
		end
		local x, z = start + i * step, start + j * step
		local edge = math.abs(x) <= half + 0.01 and math.abs(z) <= half + 0.01
		if not edge then
			x += math.noise(i * 0.53 + seed, j * 0.41, 6.1) * step * 0.4
			z += math.noise(i * 0.37, j * 0.59 + seed, 7.9) * step * 0.4
		end
		local y = Ground.outerHeightAt(x, z) - (if edge then 1.5 else 0)
		v = Vector3.new(x, y, z)
		row[j] = v
		return v
	end

	local folder = Instance.new("Folder")
	folder.Name = "FarRing"
	local props = { Material = Enum.Material.SmoothPlastic, CanCollide = false, CanQuery = true, CanTouch = false, CastShadow = false, Parent = folder }
	local made = 0
	for i = 0, count - 1 do
		for j = 0, count - 1 do
			local cx, cz = start + (i + 0.5) * step, start + (j + 0.5) * step
			local inner = math.abs(cx) < half and math.abs(cz) < half
			if not inner and cx * cx + cz * cz <= (R + step) ^ 2 then
				local a, b, c, d = vertex(i, j), vertex(i + 1, j), vertex(i, j + 1), vertex(i + 1, j + 1)
				local tris = if (i + j) % 2 == 0 then { { a, b, d }, { a, d, c } } else { { a, b, c }, { b, d, c } }
				for _, t in tris do
					props.Color = ringColor((t[1] + t[2] + t[3]) / 3)
					LowPoly.slab(t[1], t[2], t[3], 4, props)
				end
				made += 1
				if made % 150 == 0 then
					task.wait() -- repartido en varios cuadros: no traba la entrada
				end
			end
		end
	end

	-- Pilares de pasto: prismas de 6 caras con la punta chata
	for i, p in Ground.PILLARS do
		local px, pz = p.X * R, p.Y * R
		local base = Ground.outerHeightAt(px, pz) - 20
		local top = base + 70 + i * 12
		local radius = 10 + i % 3 * 4
		local look = { Color = PILLAR, Material = Enum.Material.SmoothPlastic, CanCollide = false, CanQuery = true, CastShadow = false, Parent = folder }
		LowPoly.band(CFrame.new(px, (base + top) / 2, pz), 6, radius, top - base, look, 3)
		LowPoly.frustum(CFrame.new(px, top + 2, pz), 6, radius, radius * 0.4, 4, look, true)
	end
	folder.Parent = workspace
end

return FarRing
