-- Construye el refugio (el campamento): suelo, spawn, fogata, tiendas de campaña, tienda,
-- tablero de mapa, contenedor de venta, nota y una estructura (postes, cerca, faroles, paredes)
-- que crece con el nivel de refugio. Los modelos están en shared/Appearances/Refuge.luau;
-- aquí van los prompts, las etiquetas, los niveles y los parpadeos.
local Players = game:GetService("Players")
local PhysicsService = game:GetService("PhysicsService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local Copy = require(ReplicatedStorage.Shared.Story.WorldCopy).refuge
local RefugeLook = require(ReplicatedStorage.Shared.Appearances.Refuge)
local PlayerData = require(script.Parent.PlayerData)
local Shop = require(script.Parent.Shop)

local World = {}

local FENCE_SEGMENTS = 32 -- un hueco cada 8 (4 entradas)
local WALL_SEGMENTS = 48 -- un hueco cada 12 (4 puertas estrechas)
local WALL_HEIGHT = 10
local FLOOR_TOP = 0.4 -- altura de la tarima: las cosas del campamento se apoyan aquí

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
	text_.Font = Enum.Font.FredokaOne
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
	return pp
end

-- Tramo tangente al anillo en el ángulo a (radianes), apoyado en y. Z local a lo largo del
-- anillo, X local hacia el centro.
local function ringCFrame(a, radius, y)
	local c = Config.REFUGE_CENTER
	local pos = Vector3.new(c.X + math.cos(a) * radius, y, c.Z + math.sin(a) * radius)
	return CFrame.lookAt(pos, Vector3.new(c.X, y, c.Z)) * CFrame.Angles(0, math.pi / 2, 0)
end

-- Sobre la tarima en (dx, dz) desde el centro, mirando hacia el centro (o hacia `face`).
local function onFloor(dx: number, dz: number, face: Vector3?): CFrame
	local c = Config.REFUGE_CENTER
	local pos = Vector3.new(c.X + dx, FLOOR_TOP, c.Z + dz)
	return CFrame.lookAt(pos, face or Vector3.new(c.X, FLOOR_TOP, c.Z))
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
			local tilt = CFrame.Angles(math.rad(math.random(-25, 25)), 0, math.rad(math.random(-25, 25)))
			RefugeLook.brokenPost(ringCFrame(a, r, 0) * tilt, 2 + math.random() * 2, structure)
		end
	elseif lvl < 3 then
		-- Cerca de estacas con cuatro entradas.
		local segLen = 2 * math.pi * r / FENCE_SEGMENTS + 0.3
		for i = 0, FENCE_SEGMENTS - 1 do
			if i % 8 ~= 0 then
				RefugeLook.fence(ringCFrame((i + 0.5) / FENCE_SEGMENTS * 2 * math.pi, r, 0), segLen, structure)
			end
		end
	else
		-- Paredes de oficina color papel tapiz amarillento, con puertas estrechas.
		local segLen = 2 * math.pi * r / WALL_SEGMENTS + 0.3
		for i = 0, WALL_SEGMENTS - 1 do
			if i % 12 ~= 0 then
				RefugeLook.wall(ringCFrame((i + 0.5) / WALL_SEGMENTS * 2 * math.pi, r, 0), segLen, WALL_HEIGHT, structure)
			end
		end
	end

	if lvl >= 2 then
		-- Faroles con una bombilla que parpadea.
		for i = 0, 5 do
			local a = math.rad(30 + 60 * i)
			local bulb, light = RefugeLook.lamp(CFrame.new(c.X + math.cos(a) * (r - 6), 0, c.Z + math.sin(a) * (r - 6)), structure)
			flicker(bulb, light)
		end
	end

	for _, d in structure:GetDescendants() do
		if d:IsA("BasePart") then
			d.CollisionGroup = "Refuge"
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

-- La fogata respira: su luz sube y baja un poco todo el tiempo.
local function breathe(light: PointLight)
	task.spawn(function()
		while light.Parent do
			light.Brightness = 1.3 + math.random() * 0.6
			light.Range = 22 + math.random() * 4
			task.wait(0.12 + math.random() * 0.12)
		end
	end)
end

-- Fogata en el centro, troncos alrededor y dos tiendas de campaña.
local function buildCamp()
	local c = Config.REFUGE_CENTER
	breathe(RefugeLook.campfire(CFrame.new(c.X, FLOOR_TOP, c.Z), folder))
	for _, deg in { -90, 30, 150 } do
		local a = math.rad(deg)
		RefugeLook.log(onFloor(math.cos(a) * 5.2, math.sin(a) * 5.2), 3.6, folder)
	end
	RefugeLook.tent(onFloor(-12, 15), Color3.fromRGB(206, 196, 240), folder)
	RefugeLook.tent(onFloor(13, 17), Color3.fromRGB(170, 230, 210), folder)
end

-- Tienda, tablero del mapa y contenedor de venta, mirando hacia la fogata.
local function buildStations()
	local shop = RefugeLook.shop(onFloor(0, -18), folder)
	label(shop, Copy.shopLabel, Color3.fromRGB(150, 255, 190))
	prompt(shop, Copy.shopLabel, function(player)
		Remotes.OpenShop:FireClient(player)
	end)

	local board = RefugeLook.mapBoard(onFloor(-18, 0), folder)
	label(board, Copy.mapLabel, Color3.fromRGB(170, 210, 255))
	prompt(board, Copy.mapLabel, function(player)
		local profile = PlayerData.get(player)
		Remotes.OpenMap:FireClient(player)
		Remotes.Markers:FireClient(player, profile and profile.Markers or {})
	end)

	local bin = RefugeLook.sellBin(onFloor(18, 0), folder)
	label(bin, Copy.sellLabel, Color3.fromRGB(255, 220, 120))
	prompt(bin, Copy.sellAction, function(player)
		Shop.sell(player)
	end)
end

-- Nota de Sol sobre una mesita junto al spawn; brilla mientras dura el día.
local function buildNote()
	local top = RefugeLook.noteTable(onFloor(7, 12), folder)
	local note = Instance.new("Part")
	note.Name = "Nota"
	note.Anchored = true
	note.Size = Vector3.new(1, 0.05, 1.4)
	note.CFrame = CFrame.new(top.Position + Vector3.new(0, 0.025, 0)) * CFrame.Angles(0, math.rad(12), 0)
	note.Color = Color3.fromRGB(245, 245, 240)
	note.Material = Enum.Material.SmoothPlastic
	note.Parent = folder
	prompt(note, Copy.noteAction, function(player)
		Remotes.OpenNote:FireClient(player, require(script.Parent.DayNight).getDay())
	end).KeyboardKeyCode = Enum.KeyCode.E
	local glow = Instance.new("PointLight")
	glow.Color = Color3.fromRGB(255, 240, 200)
	glow.Range = 6
	glow.Brightness = 0.6
	glow.Enabled = false
	glow.Parent = note
	-- Nota nueva cada día (DayNight se requiere aquí: arranca después)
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
end

function World.start()
	setupGroups()
	folder = Instance.new("Folder")
	folder.Name = "Refuge"
	folder.Parent = workspace

	local c = Config.REFUGE_CENTER
	RefugeLook.floor(c, Config.REFUGE_RADIUS, folder)

	-- Spawn invisible sobre un tapete (sin colisión: se pisa la tarima)
	local spawn = Instance.new("SpawnLocation")
	spawn.Name = "Spawn"
	spawn.Anchored = true
	spawn.Neutral = true
	spawn.Duration = 0
	spawn.Size = Vector3.new(8, 1, 8)
	spawn.CFrame = CFrame.new(c.X, 0.5, c.Z + 8)
	spawn.Transparency = 1
	spawn.CanCollide = false
	spawn.Parent = folder
	RefugeLook.rug(CFrame.new(c.X, 0, c.Z + 8), 4.5, folder)

	buildCamp()
	buildStations()
	buildNote()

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
