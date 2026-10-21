-- El suelo del campo (docs/direccion-arte.md, sección 4): alturas, vértices y colores del terreno
-- facetado. Lo usan el servidor (server/TerrainGen: el campo jugable, con colisión) y el cliente
-- (client/FarRing: el anillo de colinas del horizonte; client/Scenery: flores, matas, árboles).
-- Los dos lados usan la misma semilla (atributo GroundSeed de workspace) y salen iguales.
--
-- Config.LOWPOLY_GROUND = false vuelve al terreno de vóxeles de antes (sin anillo del cliente).
local Config = require(script.Parent.Config)

local Ground = {}

Ground.CELL = 24 -- lado de cada cuadro del campo jugable (2 triángulos por cuadro)
Ground.RING_CELL = Config.MAP_SIZE / 2 / 5 -- el anillo lejano, más grueso; cae justo en el borde
Ground.MAX_HEIGHT = 12
Ground.FLAT_RADIUS = Config.REFUGE_RADIUS + 6 -- zona plana del refugio
Ground.THICK = 2 -- grosor de las losas del suelo (hacia abajo)

local SCALE = 90 -- más grande = colinas más anchas
local BLEND = 30 -- distancia en la que el terreno sube desde el refugio
local RIM_HEIGHT = 150 -- altura de las colinas del horizonte en WORLD_RADIUS
local HOUSE_RADIUS = 120
local HOUSE_LIFT = 85
local PAD_RADIUS = 15 -- plataformas planas para las cabinas de los NPC
local BOWL_RADIUS = 20 -- cráter del nido
local BOWL_DEPTH = 4
Ground.HOUSE_XZ = Vector2.new(40, -(Config.MAP_SIZE / 2 + 380)) -- colina de la casa lejana
-- Pilares de pasto altos y planos, solos a lo lejos (fracciones de WORLD_RADIUS)
Ground.PILLARS = { Vector2.new(0.62, 0.36), Vector2.new(-0.72, 0.2), Vector2.new(-0.45, -0.62), Vector2.new(0.36, 0.76), Vector2.new(0.8, -0.3) }

-- Colores: menta intenso en los valles, verde limón pálido en las cimas, manchones de flores
local LOW = Color3.fromRGB(118, 196, 128)
local MID = Color3.fromRGB(150, 220, 140)
local HIGH = Color3.fromRGB(198, 236, 158)
local PINK = Color3.fromRGB(255, 196, 218)
local LILAC = Color3.fromRGB(212, 198, 246)

local seed = 0.5

function Ground.setSeed(s: number)
	seed = s
end

-- Cliente: espera la semilla que publica el servidor.
function Ground.waitSeed(): number
	while typeof(workspace:GetAttribute("GroundSeed")) ~= "number" do
		workspace:GetAttributeChangedSignal("GroundSeed"):Wait()
	end
	seed = workspace:GetAttribute("GroundSeed")
	return seed
end

local function baseAt(x: number, z: number): number
	local n = math.noise(x / SCALE, z / SCALE, seed) * 0.7 + math.noise(x / (SCALE / 3), z / (SCALE / 3), seed + 10) * 0.3
	local h = (n + 0.5) * Ground.MAX_HEIGHT
	local d = Vector2.new(x - Config.REFUGE_CENTER.X, z - Config.REFUGE_CENTER.Z).Magnitude
	local t = math.clamp((d - Ground.FLAT_RADIUS) / BLEND, 0, 1)
	return math.max(h, 0) * t
end

-- Altura del campo jugable (plano en el refugio y en las cabinas, hundido en el nido).
function Ground.heightAt(x: number, z: number): number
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
function Ground.outerHeightAt(x: number, z: number): number
	local half = Config.MAP_SIZE / 2
	local d = math.max(math.max(math.abs(x), math.abs(z)) - half, 0)
	local t = math.clamp(d / (Config.WORLD_RADIUS - half), 0, 1)
	local rise = t * t * (3 - 2 * t) * RIM_HEIGHT -- casi plano junto al borde, empinado al horizonte
	local hd = (Vector2.new(x, z) - Ground.HOUSE_XZ).Magnitude / HOUSE_RADIUS
	local bump = math.exp(-hd * hd * 2.5) -- colina redonda y lisa
	local roll = (math.noise(x / 160, z / 160, seed + 20) + 0.5) * 45 * t * (1 - bump)
	return Ground.heightAt(x, z) + rise + roll + bump * HOUSE_LIFT
end

-- Vértice (i, j) de la cuadrícula del campo: movido un poco al azar para que los triángulos no
-- sean todos iguales, salvo en el borde (el borde queda recto).
function Ground.vertex(i: number, j: number): Vector3
	local n = Config.MAP_SIZE / Ground.CELL
	local half = Config.MAP_SIZE / 2
	local x, z = -half + i * Ground.CELL, -half + j * Ground.CELL
	if i > 0 and i < n then
		x += math.noise(i * 0.61 + seed, j * 0.37, 1.7) * Ground.CELL * 0.55
	end
	if j > 0 and j < n then
		z += math.noise(i * 0.29, j * 0.83 + seed, 4.3) * Ground.CELL * 0.55
	end
	return Vector3.new(x, Ground.heightAt(x, z), z)
end

-- Color de un triángulo con centro `p`: por altura, manchones de flores y un poco de azar.
function Ground.colorAt(p: Vector3): Color3
	local t = math.clamp(p.Y / Ground.MAX_HEIGHT, 0, 1)
	local c = if t < 0.5 then LOW:Lerp(MID, t * 2) else MID:Lerp(HIGH, (t - 0.5) * 2)
	local f = math.noise(p.X / 70, p.Z / 70, seed + 50)
	if f > 0.3 then
		c = c:Lerp(PINK, math.clamp((f - 0.3) * 2.2, 0, 0.55))
	elseif f < -0.34 then
		c = c:Lerp(LILAC, math.clamp((-f - 0.34) * 2.2, 0, 0.5))
	end
	local k = 1 + math.noise(p.X * 0.731 + seed, p.Z * 0.917 - seed, 9.1) * 0.09
	return Color3.new(math.min(1, c.R * k), math.min(1, c.G * k), math.min(1, c.B * k))
end

-- Para raycasts contra el suelo (el campo, el anillo del cliente y los vóxeles si los hay).
local params = RaycastParams.new()
params.FilterType = Enum.RaycastFilterType.Include
function Ground.params(): RaycastParams
	local list = { workspace.Terrain }
	for _, name in { "Ground", "FarRing" } do
		local f = workspace:FindFirstChild(name)
		if f then
			table.insert(list, f)
		end
	end
	params.FilterDescendantsInstances = list
	return params
end

-- Altura real del suelo en (x, z): un rayo contra el campo, o la fórmula si no pega en nada.
function Ground.surfaceAt(x: number, z: number): number
	local hit = workspace:Raycast(Vector3.new(x, 600, z), Vector3.new(0, -1200, 0), Ground.params())
	return if hit then hit.Position.Y else Ground.heightAt(x, z)
end

return Ground
