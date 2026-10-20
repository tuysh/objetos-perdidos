-- Construye el refugio: suelo, spawn, tienda, tablero de mapa, contenedor de venta, nota y
-- una estructura (postes, cerca, lámparas, paredes) que crece con el nivel de refugio.
local Players = game:GetService("Players")
local PhysicsService = game:GetService("PhysicsService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local PlayerData = require(script.Parent.PlayerData)
local Shop = require(script.Parent.Shop)

local World = {}

local FENCE_SEGMENTS = 32 -- un hueco cada 8 (4 entradas)
local WALL_SEGMENTS = 48 -- un hueco cada 12 (4 puertas estrechas)
local WALL_HEIGHT = 10

local folder
local structure
local level = -1
local pending = false

-- Grupos de colisión: la criatura atraviesa la estructura del refugio.
local function setupGroups()
	for _, name in { "Refuge", "Creature" } do
		if not PhysicsService:IsCollisionGroupRegistered(name) then
			PhysicsService:RegisterCollisionGroup(name)
		end
	end
	PhysicsService:CollisionGroupSetCollidable("Refuge", "Creature", false)
end

local function part(props)
	local p = Instance.new("Part")
	p.Anchored = true
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	for k, v in props do
		p[k] = v
	end
	p.Parent = folder
	return p
end

local function label(target, text, color)
	local gui = Instance.new("BillboardGui")
	gui.Size = UDim2.fromOffset(160, 40)
	gui.StudsOffset = Vector3.new(0, target.Size.Y / 2 + 2, 0)
	gui.AlwaysOnTop = true
	gui.MaxDistance = 80
	local text_ = Instance.new("TextLabel")
	text_.Size = UDim2.fromScale(1, 1)
	text_.BackgroundTransparency = 1
	text_.Text = text
	text_.TextColor3 = color
	text_.TextStrokeTransparency = 0
	text_.TextScaled = true
	text_.Font = Enum.Font.GothamBold
	text_.Parent = gui
	gui.Parent = target
end

local function prompt(target, action, onTriggered)
	local pp = Instance.new("ProximityPrompt")
	pp.ActionText = action
	pp.ObjectText = ""
	pp.HoldDuration = 0
	pp.MaxActivationDistance = 10
	pp.RequiresLineOfSight = false
	pp.Triggered:Connect(onTriggered)
	pp.Parent = target
end

local function structPart(props)
	local p = part(props)
	p.CollisionGroup = "Refuge"
	p.Parent = structure
	return p
end

-- Pieza tangente al anillo en el ángulo a (radianes).
local function ringCFrame(a, radius, y)
	local c = Config.REFUGE_CENTER
	local pos = Vector3.new(c.X + math.cos(a) * radius, y, c.Z + math.sin(a) * radius)
	return CFrame.lookAt(pos, Vector3.new(c.X, y, c.Z)) * CFrame.Angles(0, math.pi / 2, 0)
end

local function flicker(bulb, light)
	task.spawn(function()
		while bulb.Parent do
			task.wait(math.random() * 4 + 0.5)
			for _ = 1, math.random(1, 3) do
				bulb.Transparency = 0.7
				light.Enabled = false
				task.wait(0.05 + math.random() * 0.1)
				bulb.Transparency = 0
				light.Enabled = true
				task.wait(0.05 + math.random() * 0.1)
			end
		end
	end)
end

local function build(lvl)
	if structure then
		structure:Destroy()
	end
	structure = Instance.new("Folder")
	structure.Name = "Structure"
	structure.Parent = folder
	local r = Config.REFUGE_RADIUS
	local c = Config.REFUGE_CENTER

	if lvl == 0 then
		-- Unos postes rotos e inclinados: alguien empezó una cerca y la abandonó.
		for i = 1, 6 do
			local a = (i + math.random() * 0.5) / 6 * 2 * math.pi
			local h = 2 + math.random() * 2
			structPart({
				Name = "BrokenPost",
				Size = Vector3.new(0.5, h, 0.5),
				CFrame = ringCFrame(a, r, h / 2) * CFrame.Angles(math.rad(math.random(-25, 25)), 0, math.rad(math.random(-25, 25))),
				Color = Color3.fromRGB(90, 75, 60),
				Material = Enum.Material.Wood,
			})
		end
	elseif lvl < 3 then
		-- Cerca: un poste y dos travesaños por segmento.
		local segLen = 2 * math.pi * r / FENCE_SEGMENTS + 0.3
		for i = 0, FENCE_SEGMENTS - 1 do
			if i % 8 ~= 0 then
				local a = (i + 0.5) / FENCE_SEGMENTS * 2 * math.pi
				structPart({ Name = "Post", Size = Vector3.new(0.5, 4, 0.5), CFrame = ringCFrame(a, r, 2), Color = Color3.fromRGB(110, 90, 70), Material = Enum.Material.Wood })
				for _, y in { 1.4, 3 } do
					structPart({ Name = "Rail", Size = Vector3.new(0.3, 0.4, segLen), CFrame = ringCFrame(a, r, y), Color = Color3.fromRGB(130, 105, 80), Material = Enum.Material.Wood })
				end
			end
		end
	else
		-- Paredes de oficina color papel tapiz amarillento, con puertas estrechas.
		local segLen = 2 * math.pi * r / WALL_SEGMENTS + 0.3
		for i = 0, WALL_SEGMENTS - 1 do
			if i % 12 ~= 0 then
				local a = (i + 0.5) / WALL_SEGMENTS * 2 * math.pi
				structPart({
					Name = "Wall",
					Size = Vector3.new(1, WALL_HEIGHT, segLen),
					CFrame = ringCFrame(a, r, WALL_HEIGHT / 2),
					Color = Color3.fromRGB(222, 211, 150),
					Material = Enum.Material.SmoothPlastic,
				})
			end
		end
	end

	if lvl >= 2 then
		-- Lámparas con fluorescente que parpadea.
		for i = 0, 5 do
			local a = math.rad(30 + 60 * i)
			local x, z = c.X + math.cos(a) * (r - 6), c.Z + math.sin(a) * (r - 6)
			structPart({ Name = "LampPost", Size = Vector3.new(0.4, 9, 0.4), CFrame = CFrame.new(x, 4.5, z), Color = Color3.fromRGB(60, 60, 60), Material = Enum.Material.Metal })
			local bulb = structPart({
				Name = "Bulb",
				Size = Vector3.new(1.6, 0.4, 1.6),
				CFrame = CFrame.new(x, 9.2, z),
				Color = Color3.fromRGB(255, 240, 200),
				Material = Enum.Material.Neon,
				CanCollide = false,
			})
			local light = Instance.new("PointLight")
			light.Color = Color3.fromRGB(255, 220, 160)
			light.Range = 30
			light.Brightness = 1.5
			light.Parent = bulb
			flicker(bulb, light)
		end
	end
end

function World.getRefugeLevel(): number
	local best = 0
	for _, player in Players:GetPlayers() do
		best = math.max(best, player:GetAttribute("Up_Refuge") or 0)
	end
	return math.clamp(best, 0, 3)
end

-- Reconstruye la estructura si el nivel cambió (con antirrebote).
local function refresh()
	if pending then
		return
	end
	pending = true
	task.delay(0.5, function()
		pending = false
		local lvl = World.getRefugeLevel()
		if lvl ~= level then
			level = lvl
			build(lvl)
		end
	end)
end

function World.start()
	setupGroups()
	folder = Instance.new("Folder")
	folder.Name = "Refuge"
	folder.Parent = workspace

	local c = Config.REFUGE_CENTER
	local r = Config.REFUGE_RADIUS

	-- Suelo: cilindro plano apenas sobre el terreno (Y = 0)
	part({
		Name = "Floor",
		Shape = Enum.PartType.Cylinder,
		Size = Vector3.new(0.4, r * 2, r * 2),
		CFrame = CFrame.new(c.X, 0.2, c.Z) * CFrame.Angles(0, 0, math.pi / 2),
		Color = Color3.fromRGB(214, 200, 170),
		Material = Enum.Material.WoodPlanks,
	})

	local spawn = Instance.new("SpawnLocation")
	spawn.Name = "Spawn"
	spawn.Anchored = true
	spawn.Neutral = true
	spawn.Duration = 0
	spawn.Size = Vector3.new(8, 1, 8)
	spawn.CFrame = CFrame.new(c.X, 0.5, c.Z + 8)
	spawn.Color = Color3.fromRGB(240, 230, 200)
	spawn.Parent = folder

	local shop = part({
		Name = "Shop",
		Size = Vector3.new(10, 4, 3),
		CFrame = CFrame.new(c.X, 2, c.Z - 18),
		Color = Color3.fromRGB(70, 140, 80),
	})
	label(shop, "Tienda", Color3.fromRGB(150, 255, 150))
	prompt(shop, "Tienda", function(player)
		Remotes.OpenShop:FireClient(player)
	end)

	local board = part({
		Name = "MapBoard",
		Size = Vector3.new(1, 7, 10),
		CFrame = CFrame.new(c.X - 18, 3.5, c.Z),
		Color = Color3.fromRGB(60, 90, 150),
	})
	label(board, "Mapa", Color3.fromRGB(160, 200, 255))
	prompt(board, "Mapa", function(player)
		local profile = PlayerData.get(player)
		Remotes.OpenMap:FireClient(player)
		Remotes.Markers:FireClient(player, profile and profile.Markers or {})
	end)

	local bin = part({
		Name = "SellBin",
		Size = Vector3.new(4, 3, 4),
		CFrame = CFrame.new(c.X + 18, 1.5, c.Z),
		Color = Color3.fromRGB(200, 160, 40),
	})
	label(bin, "Vender", Color3.fromRGB(255, 220, 100))
	prompt(bin, "Vender", function(player)
		Shop.sell(player)
	end)

	-- Nota de Sol sobre una mesita junto al spawn
	part({
		Name = "NoteTable",
		Size = Vector3.new(3, 2.5, 2),
		CFrame = CFrame.new(c.X + 7, 1.25, c.Z + 12),
		Color = Color3.fromRGB(150, 130, 105),
		Material = Enum.Material.Wood,
	})
	local note = part({
		Name = "Nota",
		Size = Vector3.new(1, 0.05, 1.4),
		CFrame = CFrame.new(c.X + 7, 2.53, c.Z + 12) * CFrame.Angles(0, math.rad(12), 0),
		Color = Color3.fromRGB(245, 245, 240),
		Material = Enum.Material.SmoothPlastic,
	})
	prompt(note, "Leer nota", function(player)
		Remotes.OpenNote:FireClient(player, require(script.Parent.DayNight).getDay())
	end)
	note.ProximityPrompt.KeyboardKeyCode = Enum.KeyCode.E
	local glow = Instance.new("PointLight")
	glow.Color = Color3.fromRGB(255, 240, 200)
	glow.Range = 6
	glow.Brightness = 0.6
	glow.Enabled = false
	glow.Parent = note
	-- Nota nueva cada día: brilla mientras dura el día (DayNight se requiere aquí: arranca después)
	task.defer(function()
		local DayNight = require(script.Parent.DayNight)
		DayNight.DayStarted.Event:Connect(function()
			glow.Enabled = true
			if DayNight.getDay() >= 2 then
				Remotes.Notify:FireAllClients(Lines.newNote)
			end
		end)
		DayNight.NightStarted.Event:Connect(function()
			glow.Enabled = false
		end)
	end)

	build(0)
	level = 0
	local function hook(player)
		player:GetAttributeChangedSignal("Up_Refuge"):Connect(refresh)
		refresh()
	end
	Players.PlayerAdded:Connect(hook)
	Players.PlayerRemoving:Connect(refresh)
	for _, player in Players:GetPlayers() do
		hook(player)
	end
end

return World
