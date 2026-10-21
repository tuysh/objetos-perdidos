-- El refugio (campamento): suelo, spawn, fogata, tiendas de campaña, estaciones, la mesa de
-- Sol y las PARTES que se compran (docs/diseno-loop.md, sección 8). Las partes son del servidor:
-- cualquiera las compra (Shop) y protegen a todos.
--   estado de una parte: nil (no comprada) | "owned" | "broken" (el hijo la rompió) | "stolen"
--   (Robo del hijo: está tirada en el campo; traerla al refugio la devuelve gratis)
-- Los modelos están en shared/Appearances/Refuge.luau; aquí van estado, prompts y parpadeos.
--
-- Atributos de workspace: Part_<id> ("owned"|"broken"|"stolen"|"") · Lights (encendidas)
local Players = game:GetService("Players")
local PhysicsService = game:GetService("PhysicsService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Lighting = game:GetService("Lighting")
local ServerScriptService = game:GetService("ServerScriptService")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Catalog = require(ReplicatedStorage.Common.Catalog)
local Fragments = require(ReplicatedStorage.Common.Fragments)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local Copy = require(ReplicatedStorage.Shared.Story.WorldCopy).refuge
local RefugeLook = require(ReplicatedStorage.Shared.Appearances.Refuge)
local Sfx = require(ReplicatedStorage.Common.Sfx)
local Theme = require(ReplicatedStorage.Common.Theme)
local Collection = require(ServerScriptService.Common.Collection)
local Run = require(script.Parent.Run)
local PlayerData = require(script.Parent.PlayerData)

local World = {}
World.Changed = Instance.new("BindableEvent") -- (partId) cambió el estado de una parte o las luces
-- (player) alguien leyó la nota del día (petición del visitante: no leerla un día)
World.NoteRead = Instance.new("BindableEvent")
-- (player, lostId, k) alguien entregó un objeto a Sol (k = número de entrega)
World.Delivered = Instance.new("BindableEvent")

local FENCE_SEGMENTS = 32 -- un hueco cada 8: 4 entradas, centradas en 0°, 90°, 180° y 270°
local WALL_SEGMENTS = 48 -- un hueco cada 12
local WALL_HEIGHT = 10
local FLOOR_TOP = 0.4 -- altura de la tarima: las cosas del campamento se apoyan aquí
local ENTRANCES = 4

local folder
local structure
local parts = {} :: { [string]: string } -- estado de cada parte comprada
local lightsSwitch = true -- el interruptor de la mesa
local lamps = {} -- { bulb, light }
local siren: BasePart? = nil
local stolen = {} -- [partId] = Model en el campo
World.solTable = nil :: RefugeLook.SolTable?

-- Grupos de colisión: el hijo atraviesa la estructura del refugio (si no, se atasca en la cerca).
local function setupGroups()
	for _, name in { "Refuge", "Creature" } do
		if not PhysicsService:IsCollisionGroupRegistered(name) then
			PhysicsService:RegisterCollisionGroup(name)
		end
	end
	PhysicsService:CollisionGroupSetCollidable("Refuge", "Creature", false)
end

---------------------------------------------------------------------------------------------
-- Estado de las partes
---------------------------------------------------------------------------------------------

-- La parte protege ahora (comprada y en su lugar).
function World.has(id: string): boolean
	return parts[id] == "owned"
end

function World.partState(id: string): string?
	return parts[id]
end

-- Partes básicas que no protegen ahora (faltan, rotas o robadas). 0 = refugio completo.
function World.missingBasic(): number
	local n = 0
	for id, def in Config.REFUGE_PARTS do
		if def.basic and not World.has(id) then
			n += 1
		end
	end
	return n
end

function World.isComplete(): boolean
	return World.missingBasic() == 0
end

function World.lightsOn(): boolean
	return World.has("Luces") and lightsSwitch
end

function World.repairCost(id: string): number
	local def = Config.REFUGE_PARTS[id]
	return if def then math.ceil(def.cost * Config.REPAIR_COST) else 0
end

local rebuild -- se define abajo

local function setState(id: string, value: string?)
	parts[id] = value
	workspace:SetAttribute("Part_" .. id, value or "")
	workspace:SetAttribute("Lights", World.lightsOn())
	rebuild()
	World.Changed:Fire(id)
end

-- Shop ya cobró.
function World.addPart(id: string)
	if Config.REFUGE_PARTS[id] and not parts[id] then
		setState(id, "owned")
	end
end

function World.repair(id: string)
	if parts[id] == "broken" or parts[id] == "stolen" then
		if stolen[id] then
			stolen[id]:Destroy()
			stolen[id] = nil
		end
		Remotes.Marker:FireAllClients("stolen_" .. id, nil)
		setState(id, "owned")
	end
end

-- El hijo rompió una parte (Creature, Noche 10+).
function World.breakPart(id: string)
	if parts[id] == "owned" then
		setState(id, "broken")
	end
end

-- Partes que el hijo puede romper ahora (en su lugar).
function World.breakable(): { string }
	local out = {}
	for _, id in Config.REFUGE_PART_ORDER do
		if parts[id] == "owned" and id ~= "Refuerzo" then
			table.insert(out, id)
		end
	end
	return out
end

-- Robo del hijo: la parte queda tirada en el campo en `pos`, con su destello.
function World.steal(id: string, pos: Vector3): boolean
	if parts[id] ~= "owned" then
		return false
	end
	local cf = CFrame.new(pos) * CFrame.Angles(0, math.random() * 6, 0)
	local model = Instance.new("Model")
	model.Name = "Robado_" .. id
	local hit = RefugeLook.stolenPart(id, cf, model)
	model.Parent = workspace
	stolen[id] = model
	local prompt = Instance.new("ProximityPrompt")
	prompt.ActionText = Copy.stolenTake
	prompt.ObjectText = Config.REFUGE_PARTS[id].name
	prompt.HoldDuration = 1
	prompt.MaxActivationDistance = 10
	prompt.RequiresLineOfSight = false
	prompt.Parent = hit
	prompt.Triggered:Connect(function(player)
		if player:GetAttribute("CarryPart") or not model.Parent then
			return
		end
		player:SetAttribute("CarryPart", id)
		model:Destroy()
		stolen[id] = nil
		Remotes.Notify:FireClient(player, Copy.stolenCarry)
	end)
	setState(id, "stolen")
	Remotes.Marker:FireAllClients("stolen_" .. id, pos + Vector3.new(0, 2, 0), Config.REFUGE_PARTS[id].name)
	return true
end

-- Si nadie la trajo antes de la noche, se queda "robada": se repara pagando (Shop).
function World.stolenParts(): { string }
	local out = {}
	for id, st in parts do
		if st == "stolen" then
			table.insert(out, id)
		end
	end
	return out
end

function World.setLights(on: boolean)
	lightsSwitch = on
	workspace:SetAttribute("Lights", World.lightsOn())
	for _, l in lamps do
		l.bulb.Material = if World.lightsOn() then Enum.Material.Neon else Enum.Material.SmoothPlastic
		l.light.Enabled = World.lightsOn()
	end
	World.Changed:Fire("Lights")
end

-- Hace sonar la alarma (si está comprada). Devuelve true si sonó.
function World.alarm(text: string): boolean
	if not World.has("Alarma") then
		return false
	end
	Remotes.Alarm:FireAllClients(text)
	if siren then
		local s = siren
		task.spawn(function()
			for _ = 1, 12 do
				if not s.Parent then
					return
				end
				s.Color = Color3.fromRGB(255, 40, 80)
				task.wait(0.25)
				s.Color = Color3.fromRGB(255, 160, 180)
				task.wait(0.25)
			end
		end)
	end
	return true
end

---------------------------------------------------------------------------------------------
-- Construcción
---------------------------------------------------------------------------------------------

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
	text_.TextStrokeColor3 = Theme.color.ink
	text_.TextStrokeTransparency = 0.1
	text_.TextScaled = true
	text_.FontFace = Theme.font.title
	text_.Parent = gui
	gui.Parent = target
end

local function prompt(target, action, onTriggered, key: Enum.KeyCode?)
	local pp = Instance.new("ProximityPrompt")
	pp.ActionText = action
	pp.ObjectText = ""
	pp.HoldDuration = 0
	pp.MaxActivationDistance = 10
	pp.RequiresLineOfSight = false
	pp.KeyboardKeyCode = key or Enum.KeyCode.E
	local stacked = 0 -- varios prompts en una parte se dibujan encima: apilarlos
	for _, child in target:GetChildren() do
		if child:IsA("ProximityPrompt") then
			stacked += 1
		end
	end
	pp.UIOffset = Vector2.new(0, 72 * stacked)
	pp.Triggered:Connect(onTriggered)
	pp.Parent = target
	return pp
end

-- Tramo tangente al anillo en el ángulo a (radianes): Z local a lo largo, X local hacia el centro.
local function ringCFrame(a, radius, y)
	local c = Config.REFUGE_CENTER
	local pos = Vector3.new(c.X + math.cos(a) * radius, y, c.Z + math.sin(a) * radius)
	return CFrame.lookAt(pos, Vector3.new(c.X, y, c.Z)) * CFrame.Angles(0, math.pi / 2, 0)
end

-- Sobre la tarima en (dx, dz) desde el centro, mirando hacia el centro.
local function onFloor(dx: number, dz: number): CFrame
	local c = Config.REFUGE_CENTER
	local pos = Vector3.new(c.X + dx, FLOOR_TOP, c.Z + dz)
	return CFrame.lookAt(pos, Vector3.new(c.X, FLOOR_TOP, c.Z))
end

local function flicker(bulb, light)
	task.spawn(function()
		while bulb.Parent do
			task.wait(math.random() * 4 + 0.5)
			if not World.lightsOn() then
				continue
			end
			for _ = 1, math.random(1, 3) do
				bulb.Transparency = 0.7
				light.Enabled = false
				task.wait(0.05 + math.random() * 0.1)
				bulb.Transparency = 0
				light.Enabled = World.lightsOn()
				task.wait(0.05 + math.random() * 0.1)
			end
		end
	end)
end

-- Papel tapiz de las paredes: el cosmético del primer jugador que lo tenga puesto.
local function wallpaper(): Color3?
	for _, player in Players:GetPlayers() do
		local id = Collection.equipped(player).wallpaper
		local skin = id and Catalog.skinById[id]
		if skin and skin.color then
			return skin.color
		end
	end
	return nil
end

function rebuild()
	if not folder then
		return
	end
	if structure then
		structure:Destroy()
	end
	table.clear(lamps)
	siren = nil
	structure = Instance.new("Folder")
	structure.Name = "Structure"
	structure.Parent = folder
	local r = Config.REFUGE_RADIUS
	local c = Config.REFUGE_CENTER
	local rng = Random.new(Run.seed())
	local braced = World.has("Refuerzo")

	-- Anillo: paredes > cerca > postes rotos. Los rotos dejan tablas tiradas.
	local walls, fence = World.has("Paredes"), World.has("Cerca")
	if walls then
		local segLen = 2 * math.pi * r / WALL_SEGMENTS + 0.3
		for i = 0, WALL_SEGMENTS - 1 do
			if i % (WALL_SEGMENTS / ENTRANCES) ~= 0 then
				local cf = ringCFrame(i / WALL_SEGMENTS * 2 * math.pi, r, 0)
				RefugeLook.wall(cf, segLen, WALL_HEIGHT, structure, i % 2 == 1, wallpaper())
				if braced and i % 3 == 0 then
					RefugeLook.brace(cf, segLen, WALL_HEIGHT * 0.6, structure)
				end
			end
		end
	elseif fence then
		local segLen = 2 * math.pi * r / FENCE_SEGMENTS + 0.3
		for i = 0, FENCE_SEGMENTS - 1 do
			if i % (FENCE_SEGMENTS / ENTRANCES) ~= 0 then
				local cf = ringCFrame(i / FENCE_SEGMENTS * 2 * math.pi, r, 0)
				RefugeLook.fence(cf, segLen, structure)
				if braced and i % 2 == 0 then
					RefugeLook.brace(cf, segLen, 3, structure)
				end
			end
		end
	else
		-- Unos postes rotos e inclinados: alguien empezó una cerca y la abandonó.
		for i = 1, 6 do
			local a = (i + rng:NextNumber() * 0.5) / 6 * 2 * math.pi
			local tilt = CFrame.Angles(math.rad(rng:NextInteger(-25, 25)), 0, math.rad(rng:NextInteger(-25, 25)))
			RefugeLook.brokenPost(ringCFrame(a, r, 0) * tilt, 2 + rng:NextNumber() * 2, structure)
		end
	end
	for _, id in { "Paredes", "Cerca" } do
		if parts[id] == "broken" then
			for k = 0, 3 do
				RefugeLook.debris(ringCFrame(k * math.pi / 2 + 0.3, r - 2, 0), structure)
			end
		end
	end

	-- Puerta: en las 4 entradas. Sin cerca ni paredes, marcos de puerta solos, sin pared.
	if World.has("Puerta") then
		for k = 0, ENTRANCES - 1 do
			local a = k / ENTRANCES * 2 * math.pi
			local pos = Vector3.new(c.X + math.cos(a) * r, 0, c.Z + math.sin(a) * r)
			local cf = CFrame.lookAt(pos, Vector3.new(c.X, 0, c.Z))
			if walls then
				RefugeLook.entrance(cf, 2 * math.pi * r / WALL_SEGMENTS - 0.6, "door", structure)
			elseif fence then
				RefugeLook.entrance(cf, 2 * math.pi * r / FENCE_SEGMENTS - 0.4, "gate", structure)
			else
				RefugeLook.entrance(cf, 4, "door", structure)
			end
		end
	end

	-- Luces fluorescentes
	if World.has("Luces") then
		for i = 0, 5 do
			local a = math.rad(30 + 60 * i)
			local pos = Vector3.new(c.X + math.cos(a) * (r - 6), 0, c.Z + math.sin(a) * (r - 6))
			local bulb, light = RefugeLook.lamp(CFrame.lookAt(pos, Vector3.new(c.X, 0, c.Z)), structure)
			table.insert(lamps, { bulb = bulb, light = light })
			flicker(bulb, light)
		end
		World.setLights(lightsSwitch)
	end

	if World.has("Alarma") then
		local a = math.rad(-60)
		siren = RefugeLook.alarm(CFrame.new(c.X + math.cos(a) * (r - 3), 0, c.Z + math.sin(a) * (r - 3)), structure)
	end

	for _, d in structure:GetDescendants() do
		if d:IsA("BasePart") then
			d.CollisionGroup = "Refuge"
		end
	end
end

---------------------------------------------------------------------------------------------
-- Campamento, estaciones y mesa de Sol
---------------------------------------------------------------------------------------------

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

local function buildCamp()
	local c = Config.REFUGE_CENTER
	breathe(RefugeLook.campfire(CFrame.new(c.X, FLOOR_TOP, c.Z), folder))
	for _, deg in { -90, 30, 150 } do
		local a = math.rad(deg)
		RefugeLook.log(onFloor(math.cos(a) * 5.2, math.sin(a) * 5.2), 3.6, folder)
	end
	RefugeLook.tent(onFloor(-12, 15), Color3.fromRGB(206, 196, 240), folder)
	RefugeLook.tent(onFloor(15, 18), Color3.fromRGB(170, 230, 210), folder)
	-- Reloj a la vista desde todo el campamento
	local clock = RefugeLook.clock(onFloor(-4, 19), folder)
	task.spawn(function()
		while clock.Parent do
			local t = Lighting.ClockTime
			clock.Text = string.format("%d:%02d", math.floor(t), math.floor((t % 1) * 60))
			task.wait(1)
		end
	end)
end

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
		(require :: any)(script.Parent.Shop).sell(player) -- tardío: Shop requiere a World
	end)
end

-- Entregar a Sol todo lo que cargues (uno por uno, en orden).
local function deliverAll(player: Player)
	local profile = PlayerData.get(player)
	if not profile then
		return
	end
	if #profile.Carried == 0 then
		Remotes.Notify:FireClient(player, Copy.deliverNothing)
		return
	end
	for _, id in table.clone(profile.Carried) do
		local reward = Run.returnReward()
		local k = Run.deliver(id)
		PlayerData.drop(player, id)
		if k then
			PlayerData.addMoney(player, reward)
			local item = Config.getLostItem(id)
			Remotes.Notify:FireAllClients(string.format(Lines.delivered, player.DisplayName, item and item.name or id, k, #Config.LOST_ITEMS))
			Remotes.Notify:FireClient(player, string.format(Lines.deliverReward, reward))
			-- Sol deja una nota por cada objeto devuelto (fragmento nota_k, para todos)
			Run.fragment(Fragments.noteFor(k))
			Remotes.SolNote:FireAllClients(k)
			if World.solTable then
				Sfx.at(World.solTable.anchor, "ui.deliver", { volume = 1.2, max = 140 })
			end
			World.Delivered:Fire(player, id, k)
		end
	end
end

local function buildTable()
	local tbl = RefugeLook.solTable(onFloor(7, 13), folder)
	World.solTable = tbl
	label(tbl.anchor, Copy.tableLabel, Color3.fromRGB(255, 200, 225))
	prompt(tbl.anchor, Copy.deliverAction, deliverAll)

	-- La nota del día
	local note = Instance.new("Part")
	note.Name = "Nota"
	note.Anchored = true
	note.Size = Vector3.new(1, 0.05, 1.4)
	note.CFrame = tbl.note * CFrame.new(0, 0.03, 0) * CFrame.Angles(0, math.rad(12), 0)
	note.Color = Color3.fromRGB(245, 245, 240)
	note.Material = Enum.Material.SmoothPlastic
	note.Parent = folder
	prompt(note, Copy.noteAction, function(player)
		local DayNight = require(script.Parent.DayNight)
		Remotes.OpenNote:FireClient(player, { day = DayNight.getDay(), delivered = Run.deliveredCount(), warm = Run.isVictim() })
		World.NoteRead:Fire(player)
	end)
	local glow = Instance.new("PointLight")
	glow.Color = Color3.fromRGB(255, 240, 200)
	glow.Range = 6
	glow.Brightness = 0.6
	glow.Enabled = false
	glow.Parent = note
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

	-- Álbum de fragmentos
	local album = RefugeLook.album(tbl.album, folder)
	prompt(album, Copy.albumAction, function(player)
		Remotes.OpenAlbum:FireClient(player)
	end)

	-- Bote del refugio: el dinero es de cada quien, pero se dona aquí para las partes
	local pot = RefugeLook.pot(tbl.pot, folder)
	for _, amount in Config.REFUGE_POT_STEPS do
		prompt(pot, string.format(Copy.potAction, amount), function(player)
			local profile = PlayerData.get(player)
			if not profile or profile.Money < amount then
				Remotes.Notify:FireClient(player, Copy.potPoor)
				return
			end
			PlayerData.addMoney(player, -amount)
			Run.addPot(amount)
			Sfx.at(pot, "ui.coin", { volume = 0.8, max = 40 })
			Remotes.Notify:FireAllClients(string.format(Copy.potDonated, player.DisplayName, amount, Run.pot()))
		end, if amount == Config.REFUGE_POT_STEPS[1] then Enum.KeyCode.E else Enum.KeyCode.R)
	end

	-- Teléfono (suena en la Llamada de las 3:17) e interruptor de las luces
	local phone = RefugeLook.phone(tbl.phone, folder)
	phone.Name = "Telefono"
	local switch = RefugeLook.switch(tbl.switch, folder)
	local pp = prompt(switch, Copy.lightsOff, function()
		if not World.has("Luces") then
			return
		end
		World.setLights(not lightsSwitch)
		Sfx.at(switch, "switch", { volume = 0.8, max = 30 })
		if lightsSwitch then
			Sfx.at(switch, "lamp.buzz", { volume = 0.6, max = 60 })
		end
	end)
	World.Changed.Event:Connect(function()
		pp.ActionText = if lightsSwitch then Copy.lightsOff else Copy.lightsOn
		switch.Color = if World.lightsOn() then Color3.fromRGB(255, 230, 140) else Color3.fromRGB(90, 80, 90)
	end)
end

-- Teléfono de la mesa (para la Llamada).
function World.phone(): BasePart?
	return folder and folder:FindFirstChild("Telefono") :: BasePart?
end

-- Quien trae una parte robada al refugio la devuelve.
local function carryTick()
	for _, player in Players:GetPlayers() do
		local id = player:GetAttribute("CarryPart")
		local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
		if type(id) == "string" and root and Config.isInRefuge(root.Position) then
			player:SetAttribute("CarryPart", nil)
			World.repair(id)
			Remotes.Notify:FireAllClients(string.format(Copy.stolenBack, player.DisplayName, Config.REFUGE_PARTS[id].name))
		end
	end
end

-- Partida nueva: el refugio vuelve a los postes rotos.
function World.reset()
	for id, model in stolen do
		model:Destroy()
		stolen[id] = nil
		Remotes.Marker:FireAllClients("stolen_" .. id, nil)
	end
	for id in Config.REFUGE_PARTS do
		parts[id] = nil
		workspace:SetAttribute("Part_" .. id, "")
	end
	lightsSwitch = true
	rebuild()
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

	for id in Config.REFUGE_PARTS do
		workspace:SetAttribute("Part_" .. id, "")
	end
	workspace:SetAttribute("Lights", false)
	buildCamp()
	buildStations()
	buildTable()
	rebuild()

	Collection.Loaded.Event:Connect(function()
		if World.has("Paredes") then
			rebuild() -- el papel tapiz depende de lo equipado
		end
	end)
	task.spawn(function()
		while true do
			task.wait(0.5)
			carryTick()
		end
	end)
	Run.Restarted.Event:Connect(World.reset)
end

return World
