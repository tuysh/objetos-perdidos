-- La escenografía del campo (docs/direccion-arte.md, sección 4): tulipanes y margaritas en
-- ramitos, matas de pasto, piedritas y árboles de algodón de azúcar. Pocos y repartidos: el
-- campo tiene que sentirse vacío. Solo se ven (sin colisión), así que los pone cada cliente con
-- la semilla del servidor: todos ven lo mismo en el mismo lugar. Con el terreno de vóxeles
-- (Config.LOWPOLY_GROUND = false) no hace nada.
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage.Shared.Config)
local Ground = require(ReplicatedStorage.Shared.Ground)
local LowPoly = require(ReplicatedStorage.Common.LowPoly)

local Scenery = {}

local FLOWER_CLUSTERS = 70
local TUFTS = 260
local TREES = 16
local STONES = 40

local STEM = Color3.fromRGB(96, 176, 110)
local BLADE = Color3.fromRGB(120, 200, 128)
local TULIPS = { Color3.fromRGB(255, 120, 160), Color3.fromRGB(255, 186, 120), Color3.fromRGB(255, 226, 120), Color3.fromRGB(200, 160, 255) }
local CANOPIES = { Color3.fromRGB(255, 184, 214), Color3.fromRGB(176, 232, 210), Color3.fromRGB(210, 196, 250), Color3.fromRGB(255, 220, 186) }
local TRUNK = Color3.fromRGB(222, 176, 160)
local STONE = Color3.fromRGB(196, 190, 214)

local function deco(color: Color3, folder: Instance, shadow: boolean?)
	return { Color = color, Material = Enum.Material.SmoothPlastic, CanCollide = false, CanQuery = false, CanTouch = false, CastShadow = shadow == true, Parent = folder }
end

function Scenery.start()
	local seed = Ground.waitSeed()
	if workspace:GetAttribute("LowPolyGround") == false then
		return
	end
	local ground = workspace:WaitForChild("Ground")
	-- Espera a que lleguen todas las losas del suelo: las cosas van justo encima
	local need = ground:GetAttribute("Parts") or 0
	local waited = os.clock()
	while #ground:GetChildren() < need and os.clock() - waited < 20 do
		task.wait(0.25)
	end

	local rng = Random.new(math.floor(seed * 1000))
	local half = Config.MAP_SIZE / 2 - 8
	local folder = Instance.new("Folder")
	folder.Name = "Scenery"
	folder.Parent = workspace
	local avoid = { { Config.REFUGE_CENTER, Config.REFUGE_RADIUS + 10 }, { Config.NEST_POS, 30 }, { Config.NPC_CARTERO_POS, 18 }, { Config.NPC_OCULISTA_POS, 18 } }

	-- Un punto del suelo (posición y normal) lejos del refugio, del nido y de las cabinas.
	local function spot(x: number?, z: number?): (Vector3?, Vector3?)
		for _ = 1, 8 do
			local px, pz = x or rng:NextNumber(-half, half), z or rng:NextNumber(-half, half)
			local ok = true
			for _, a in avoid do
				if Vector2.new(px - a[1].X, pz - a[1].Z).Magnitude < a[2] then
					ok = false
				end
			end
			if ok then
				local hit = workspace:Raycast(Vector3.new(px, 80, pz), Vector3.new(0, -160, 0), Ground.params())
				if hit and hit.Instance:IsDescendantOf(ground) then
					return hit.Position, hit.Normal
				end
			end
			if x then
				return nil, nil
			end
		end
		return nil, nil
	end

	local function tulip(at: Vector3)
		local h = rng:NextNumber(0.9, 1.4)
		LowPoly.part(deco(STEM, folder), { Size = Vector3.new(0.1, h, 0.1), CFrame = CFrame.new(at + Vector3.new(0, h / 2, 0)) })
		LowPoly.part(deco(TULIPS[rng:NextInteger(1, #TULIPS)], folder), {
			Size = Vector3.one * 0.32,
			CFrame = CFrame.new(at + Vector3.new(0, h + 0.1, 0)) * CFrame.Angles(math.rad(45), rng:NextNumber(0, 6), math.rad(45)),
		})
	end
	local function daisy(at: Vector3)
		local h = rng:NextNumber(0.5, 0.8)
		local top = CFrame.new(at + Vector3.new(0, h, 0)) * CFrame.Angles(0, rng:NextNumber(0, 6), 0)
		LowPoly.part(deco(STEM, folder), { Size = Vector3.new(0.08, h, 0.08), CFrame = CFrame.new(at + Vector3.new(0, h / 2, 0)) })
		for _, r in { 0, 90 } do
			LowPoly.part(deco(Color3.fromRGB(252, 250, 244), folder), { Size = Vector3.new(0.7, 0.04, 0.16), CFrame = top * CFrame.Angles(0, math.rad(r), 0) })
		end
		LowPoly.part(deco(Color3.fromRGB(255, 214, 90), folder), { Size = Vector3.new(0.18, 0.08, 0.18), CFrame = top * CFrame.new(0, 0.03, 0) })
	end
	local function tuft(at: Vector3, n: Vector3)
		local base = CFrame.lookAt(at, at + n) * CFrame.Angles(-math.pi / 2, 0, 0) -- Y a lo largo de la normal
		for k = 1, 3 do
			local h = rng:NextNumber(0.6, 1.3)
			local blade = base * CFrame.Angles(0, k * 2.1 + rng:NextNumber(-0.3, 0.3), 0) * CFrame.Angles(rng:NextNumber(-0.35, 0.35), 0, 0) * CFrame.new(0, h / 2, 0)
			LowPoly.part(deco(BLADE:Lerp(STEM, rng:NextNumber()), folder), { Size = Vector3.new(0.06, h, 0.32), CFrame = blade }).Name = "Blade"
		end
	end
	local function tree(at: Vector3)
		local h = rng:NextNumber(5, 8)
		local lean = CFrame.Angles(rng:NextNumber(-0.08, 0.08), 0, rng:NextNumber(-0.08, 0.08))
		local trunkCf = CFrame.new(at) * lean * CFrame.new(0, h / 2, 0)
		LowPoly.part(deco(TRUNK, folder, true), { Size = Vector3.new(0.7, h, 0.7), CFrame = trunkCf * CFrame.Angles(0, math.rad(45), 0) })
		local top = trunkCf * CFrame.new(0, h / 2, 0)
		local color = CANOPIES[rng:NextInteger(1, #CANOPIES)]
		LowPoly.blob(top * CFrame.new(0, 1.6, 0), Vector3.new(6.5, 5, 6.5), deco(color, folder, true), { detail = "octa", jitter = 0.25, seed = rng:NextInteger(1, 999) })
		LowPoly.blob(top * CFrame.new(rng:NextNumber(-1.5, 1.5), 3.4, rng:NextNumber(-1.5, 1.5)), Vector3.new(4, 3.4, 4), deco(color:Lerp(Color3.new(1, 1, 1), 0.2), folder, true), { detail = "octa", jitter = 0.25, seed = rng:NextInteger(1, 999) })
	end

	local made = 0
	local function breathe()
		made += 1
		if made % 40 == 0 then
			task.wait()
		end
	end
	-- Árboles: lejos unos de otros
	local trees = {}
	for _ = 1, TREES * 3 do
		if #trees >= TREES then
			break
		end
		local at = spot()
		local far = at ~= nil
		for _, t in trees do
			if at and (t - at).Magnitude < 60 then
				far = false
			end
		end
		if at and far then
			table.insert(trees, at)
			tree(at)
			breathe()
		end
	end
	-- Ramitos: más tulipanes donde el pasto está rosa, margaritas en el resto
	for _ = 1, FLOWER_CLUSTERS do
		local center = spot()
		if center then
			local pinkish = math.noise(center.X / 70, center.Z / 70, seed + 50) > 0.2
			for _ = 1, rng:NextInteger(3, 6) do
				local at = spot(center.X + rng:NextNumber(-2.5, 2.5), center.Z + rng:NextNumber(-2.5, 2.5))
				if at then
					if pinkish or rng:NextNumber() < 0.35 then
						tulip(at)
					else
						daisy(at)
					end
				end
			end
			breathe()
		end
	end
	for _ = 1, TUFTS do
		local at, n = spot()
		if at and n then
			tuft(at, n)
			breathe()
		end
	end
	for _ = 1, STONES do
		local at = spot()
		if at then
			local s = rng:NextNumber(0.4, 1.1)
			LowPoly.part(deco(STONE, folder, true), { Size = Vector3.new(s * 1.3, s, s), CFrame = CFrame.new(at + Vector3.new(0, s * 0.25, 0)) * CFrame.Angles(rng:NextNumber(0, 1), rng:NextNumber(0, 6), rng:NextNumber(0, 1)) })
			breathe()
		end
	end
end

return Scenery
