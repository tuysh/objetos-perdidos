-- NPCs: el Cartero y la Oculista (misiones en lugares fijos), "los otros" que deambulan de día
-- y el visitante nocturno del refugio. Todos hablan por Remotes.Dialogue / DialogueChoice.
-- Al entregar la misión, el hijo de Sol y la Luna viene corriendo y se lleva al NPC (para toda la sesión).
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local PlayerData = require(script.Parent.PlayerData)
local DayNight = require(script.Parent.DayNight)
local TerrainGen = require(script.Parent.TerrainGen)
local Collection = require(script.Parent.Collection)
local Digging = require(script.Parent.Digging)

local Npcs = {}

local TALK_RANGE = 16
local CHOICE_COOLDOWN = 0.3
local NEST_RADIUS = 25
local NEST_LEAVE = 60
local NEST_TIME = 12
local NEST_CHASE_TIME = 10
local NEST_CHASE_SPEED = 20
local HIT_DISTANCE = 4
local HALF = Config.MAP_SIZE / 2

local folder = Instance.new("Folder")
folder.Name = "Npcs"
folder.Parent = workspace

local defs = {} -- [id] = { speaker, talk(player), choose(player, option) }
local sway = {} -- [Model] = { base = CFrame, t = number, other = state? }
local offered = {} -- [Player] = { npc = id, options = { [optionId] = true } }
local lastAct = {} -- [Player] = os.clock()
local stamps = {} -- [Player] = Part (estampilla en el pasillo, solo la toma su dueño)
local nestTime = {} -- [Player] = segundos dentro del nido
local chasing = {} -- [Player] = true mientras el hijo lo persigue desde el nido
local lastHit = {} -- [Player] = os.clock()
local taken = {} -- [id] = true: se lo llevaron (resto de la sesión)
local others = {} -- estados de "los otros"
local visitor = nil -- Model del visitante nocturno
local nestCenter = nil -- Vector3
local nestSound = nil

local function Creature()
	return require(script.Parent.Creature)
end

local function Liminal()
	return require(script.Parent.Liminal)
end

local function flat(v: Vector3): Vector3
	return Vector3.new(v.X, 0, v.Z)
end

local function flatDist(a: Vector3, b: Vector3): number
	return (flat(a) - flat(b)).Magnitude
end

local function ground(x: number, z: number): number
	return TerrainGen.groundAt(x, z) or 0
end

local function getRoot(player: Player): (BasePart?, Humanoid?)
	local character = player.Character
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	local root = character and character:FindFirstChild("HumanoidRootPart")
	if humanoid and root and humanoid.Health > 0 then
		return root :: BasePart, humanoid
	end
	return nil, nil
end

local function part(parent: Instance, name: string, size: Vector3, cf: CFrame, color: Color3, material: Enum.Material?, shape: Enum.PartType?): Part
	local p = Instance.new("Part")
	p.Name = name
	p.Anchored = true
	p.CanCollide = false
	p.CanTouch = false
	p.Size = size
	p.CFrame = cf
	p.Color = color
	p.Material = material or Enum.Material.SmoothPlastic
	p.Shape = shape or Enum.PartType.Block
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.Parent = parent
	return p
end

local function sound(parent: Instance, name: string, volume: number, looped: boolean, speed: number?, range: number?): Sound
	local id, custom = Config.sound(name)
	local s = Instance.new("Sound")
	s.Name = name
	s.SoundId = id
	s.Volume = volume
	s.Looped = looped
	s.PlaybackSpeed = speed or (custom and 1 or 0.6)
	s.RollOffMaxDistance = range or 80
	s.RollOffMinDistance = 6
	if not custom then -- respaldo de Roblox: distorsionado para que no suene a juguete
		local d = Instance.new("DistortionSoundEffect")
		d.Level = 0.6
		d.Parent = s
		local r = Instance.new("ReverbSoundEffect")
		r.Parent = s
	end
	s.Parent = parent
	return s
end

local function nameTag(head: BasePart, text: string, color: Color3)
	local gui = Instance.new("BillboardGui")
	gui.Name = "Tag"
	gui.Size = UDim2.fromOffset(160, 28)
	gui.StudsOffset = Vector3.new(0, head.Size.Y / 2 + 1, 0)
	gui.MaxDistance = 45
	local label = Instance.new("TextLabel")
	label.Size = UDim2.fromScale(1, 1)
	label.BackgroundTransparency = 1
	label.Text = text
	label.TextColor3 = color
	label.TextStrokeTransparency = 0.4
	label.TextScaled = true
	label.Font = Enum.Font.GothamMedium
	label.Parent = gui
	gui.Parent = head
end

-- Figura humanoide anclada. `cf` = pies en el suelo, mirando al frente. o = { scale, skin, cloth, pants, faceless, eyes }
local function figure(id: string, cf: CFrame, o): (Model, Part, Part)
	local m = Instance.new("Model")
	m.Name = id
	local s = o.scale or 1
	local torso = part(m, "Torso", Vector3.new(2, 2, 1) * s, cf * CFrame.new(0, 3 * s, 0), o.cloth)
	for side = -1, 1, 2 do
		part(m, "Leg", Vector3.new(0.9, 2, 0.9) * s, cf * CFrame.new(0.5 * s * side, 1 * s, 0), o.pants)
		part(m, "Arm", Vector3.new(0.8, 2, 0.8) * s, cf * CFrame.new(1.4 * s * side, 3 * s, 0) * CFrame.Angles(0, 0, math.rad(4 * side)), o.cloth)
	end
	local head = part(m, "Head", Vector3.new(1.2, 1.25, 1.2) * s, cf * CFrame.new(0, 4.65 * s, 0), o.skin)
	if not o.faceless then
		local eye = o.eyes or 0.18
		for side = -1, 1, 2 do
			-- cilindro: eje X hacia el frente
			local eyeCf = head.CFrame * CFrame.new(0.27 * s * side, 0.12 * s, -0.6 * s) * CFrame.Angles(0, math.rad(90), 0)
			part(m, "Eye", Vector3.new(0.06, eye * 1.6 * s, eye * 1.6 * s), eyeCf, Color3.new(1, 1, 1), nil, Enum.PartType.Cylinder)
			part(m, "Pupil", Vector3.new(0.07, eye * 0.6 * s, eye * 0.6 * s), eyeCf * CFrame.new(0.01, 0, 0), Color3.new(0, 0, 0), nil, Enum.PartType.Cylinder)
		end
	end
	m.PrimaryPart = torso
	m.Parent = folder
	sway[m] = { base = torso.CFrame, t = math.random() * 10 }
	return m, torso, head
end

local function send(player: Player, npc: string, lines: { string }, options)
	local set = {}
	for _, o in options do
		set[o.id] = true
	end
	offered[player] = { npc = npc, options = set }
	Remotes.Dialogue:FireClient(player, { npc = npc, speaker = defs[npc].speaker, lines = lines, options = options })
end

local function close(player: Player)
	offered[player] = nil
	Remotes.Dialogue:FireClient(player, nil)
end

local function closeFor(npc: string)
	for _, p in Players:GetPlayers() do
		if offered[p] and offered[p].npc == npc then
			close(p)
		end
	end
end

local function talkPrompt(model: Model, id: string)
	local prompt = Instance.new("ProximityPrompt")
	prompt.ActionText = "Hablar"
	prompt.ObjectText = defs[id].speaker
	prompt.KeyboardKeyCode = Enum.KeyCode.E
	prompt.HoldDuration = 0
	prompt.RequiresLineOfSight = false
	prompt.MaxActivationDistance = 10
	prompt.Parent = model.PrimaryPart
	prompt.Triggered:Connect(function(player)
		local now = os.clock()
		if lastAct[player] and now - lastAct[player] < CHOICE_COOLDOWN then
			return
		end
		lastAct[player] = now
		if defs[id] and model.Parent then
			defs[id].talk(player)
		end
	end)
end

local function damageFraction(player: Player): number
	local profile = PlayerData.get(player)
	local level = profile and profile.Upgrades.Health or 0
	return math.max(0.10, Config.BASE_DAMAGE_FRACTION - Config.DAMAGE_REDUCTION_PER_LEVEL * level)
end

-- Modelo del hijo, anclado y sin colisión (Creature.buildModel; respaldo: bulto negro).
local function childModel(pos: Vector3): Model
	local ok, m = pcall(function()
		return Creature().buildModel(pos)
	end)
	if not ok or typeof(m) ~= "Instance" then
		m = Instance.new("Model")
		m.Name = "Hijo"
		m.PrimaryPart = part(m, "Body", Vector3.new(3, 7, 2), CFrame.new(pos + Vector3.new(0, 3.5, 0)), Color3.new(0, 0, 0))
	end
	for _, d in m:GetDescendants() do
		if d:IsA("BasePart") then
			d.Anchored = d == m.PrimaryPart -- el resto va soldado: así CreatureFx puede animar las "Twitch"
			d.CanCollide = false
		end
	end
	m.Parent = workspace
	return m
end

-- Mueve el modelo del hijo hacia `goal` (en el suelo) con tirones; devuelve la distancia restante.
local function stepChild(m: Model, goal: Vector3, speed: number, dt: number): number
	local pos = m:GetPivot().Position
	local offset = pos.Y - ground(pos.X, pos.Z)
	local delta = flat(goal) - flat(pos)
	local dist = delta.Magnitude
	if dist < 0.1 then
		return 0
	end
	local nextPos = flat(pos) + delta.Unit * math.min(dist, speed * dt)
	nextPos = Vector3.new(nextPos.X, ground(nextPos.X, nextPos.Z) + math.max(offset, 0), nextPos.Z)
	local jitter = CFrame.Angles(math.rad(math.random(-12, 12)), math.rad(math.random(-8, 8)), math.rad(math.random(-15, 15)))
	m:PivotTo(CFrame.lookAt(nextPos, nextPos + delta.Unit) * jitter)
	return dist - speed * dt
end

------------------------------------------------------------------ LA LLEVADA

local function takeNpc(id: string, model: Model, leftover: { BasePart })
	if taken[id] or not model.Parent then
		return
	end
	taken[id] = true
	sway[model] = nil
	local prompt = model.PrimaryPart:FindFirstChildOfClass("ProximityPrompt")
	if prompt then
		prompt:Destroy()
	end
	closeFor(id)
	local npcPos = model:GetPivot().Position
	local a = math.random() * math.pi * 2
	local start = npcPos + Vector3.new(math.cos(a), 0, math.sin(a)) * 120
	start = Vector3.new(math.clamp(start.X, -HALF + 10, HALF - 10), 0, math.clamp(start.Z, -HALF + 10, HALF - 10))
	local child = childModel(Vector3.new(start.X, ground(start.X, start.Z), start.Z))
	local growl = sound(child.PrimaryPart, "Growl", 1, true, nil, 200)
	growl:Play()
	-- correr hacia el NPC
	local deadline = os.clock() + 12
	while stepChild(child, npcPos, 48, 0.05) > 3 and os.clock() < deadline do
		task.wait(0.05)
	end
	-- lo agarra: el NPC suelta lo que llevaba y grita
	for _, p in leftover do
		if p.Parent then
			p.Parent = workspace
			local pos = p.Position
			p.CFrame = CFrame.new(pos.X + math.random(-2, 2), ground(pos.X, pos.Z) + p.Size.Y / 2, pos.Z + math.random(-2, 2)) * CFrame.Angles(math.rad(math.random(-30, 30)), math.random() * 6, math.rad(80))
		end
	end
	sound(model.PrimaryPart, "Scream", 1, true, nil, 220):Play()
	for _, p in Players:GetPlayers() do
		local root = getRoot(p)
		if root and flatDist(root.Position, npcPos) <= 100 then
			Collection.award(p, "testigo")
		end
	end
	Remotes.Notify:FireAllClients("Algo se llevó " .. (id == "Cartero" and "al Cartero." or "a la Oculista."))
	-- huye hacia el borde del mapa y más allá, con el NPC en brazos
	local out = flat(npcPos).Magnitude > 1 and flat(npcPos).Unit or Vector3.new(1, 0, 0)
	local goal = out * (HALF + 220)
	local carry = CFrame.new(0, 1.5, -1.5) * CFrame.Angles(0, 0, math.rad(90))
	deadline = os.clock() + 20
	while stepChild(child, goal, 42, 0.05) > 2 and os.clock() < deadline do
		model:PivotTo(child:GetPivot() * carry * CFrame.Angles(math.rad(math.random(-25, 25)), 0, 0))
		task.wait(0.05)
	end
	child:Destroy()
	model:Destroy()
end

-- Tras la última frase: unos segundos de silencio y llega el hijo.
local function scheduleTaking(id: string, model: Model, leftover)
	task.delay(4, takeNpc, id, model, leftover)
end

------------------------------------------------------------------ MISIONES

local function questDef(id: string, d)
	local attr = "Quest" .. id
	local def = { speaker = d.speaker }
	defs[id] = def
	local pending = false -- ya entregado: esperando para llevárselo
	function def.talk(player: Player)
		if taken[id] then
			return
		end
		local state = player:GetAttribute(attr) or "none"
		if state == "none" then
			send(player, id, d.intro, { { id = "need", label = "¿Qué necesitas?" }, { id = "bye", label = "Adiós" } })
		elseif state == "active" then
			send(player, id, d.waiting, { { id = "bye", label = "Ya voy" } })
		elseif state == "hasitem" then
			send(player, id, d.hasItem, { { id = "give", label = "Entregar" }, { id = "bye", label = "Todavía no" } })
		else
			send(player, id, { "..." }, { { id = "bye", label = "Adiós" } })
		end
	end
	function def.choose(player: Player, option: string)
		local state = player:GetAttribute(attr) or "none"
		if option == "need" and state == "none" then
			player:SetAttribute(attr, "active")
			if d.onActive then
				d.onActive(player)
			end
			send(player, id, d.need, { { id = "bye", label = "Entendido" } })
		elseif option == "give" and state == "hasitem" and not pending then
			player:SetAttribute(attr, "done")
			pending = true
			d.reward(player)
			Collection.award(player, id == "Cartero" and "cartero" or "oculista")
			send(player, id, d.thanks, { { id = "end", label = "..." } })
			-- se lo lleva al cerrar el diálogo (o a los 25 s si el jugador lo deja abierto)
			local fired = false
			def.onEnd = function()
				if not fired then
					fired = true
					if d.afterClose and player.Parent then
						d.afterClose(player)
					end
					scheduleTaking(id, d.model, d.leftover)
				end
			end
			task.delay(25, def.onEnd)
		elseif option == "end" and def.onEnd then
			close(player)
			def.onEnd()
		else
			close(player)
		end
	end
	return def
end

local function baseCF(pos: Vector3): CFrame
	local y = ground(pos.X, pos.Z)
	local p = Vector3.new(pos.X, y, pos.Z)
	return CFrame.lookAt(p, Vector3.new(0, y, 0))
end

local function buildCartero()
	local cf = baseCF(Config.NPC_CARTERO_POS)
	local booth = Instance.new("Model")
	booth.Name = "PuestoCartero"
	booth.Parent = workspace
	local blue = Color3.fromRGB(52, 66, 92)
	-- buzón solitario
	part(booth, "Poste", Vector3.new(0.35, 3.4, 0.35), cf * CFrame.new(3.5, 1.7, 0), Color3.fromRGB(70, 70, 72), Enum.Material.Metal)
	part(booth, "Buzon", Vector3.new(1.4, 1.3, 2.2), cf * CFrame.new(3.5, 4, 0), blue, Enum.Material.Metal)
	part(booth, "Bandera", Vector3.new(0.1, 0.9, 0.4), cf * CFrame.new(4.25, 4.5, 0.6), Color3.fromRGB(150, 30, 30), Enum.Material.Metal)
	-- pila de cartas inclinada
	for i = 0, 13 do
		local lean = CFrame.new(-3.4 + i * 0.05, 0.05 + i * 0.13, i * 0.02) * CFrame.Angles(0, math.rad(math.random(-15, 15)), math.rad(i * 0.8))
		part(booth, "Carta", Vector3.new(1.3, 0.1, 0.9), cf * lean, Color3.fromRGB(235 - i * 3, 228 - i * 3, 205 - i * 4), Enum.Material.Fabric)
	end
	for _ = 1, 5 do
		part(booth, "CartaSuelta", Vector3.new(1.2, 0.05, 0.85), cf * CFrame.new(math.random(-50, 50) / 10, 0.05, math.random(-30, 30) / 10) * CFrame.Angles(0, math.random() * 6, 0), Color3.fromRGB(225, 218, 195), Enum.Material.Fabric)
	end
	local model, torso, head = figure("Cartero", cf, {
		scale = 0.95,
		skin = Color3.fromRGB(205, 180, 160),
		cloth = blue,
		pants = Color3.fromRGB(40, 45, 58),
		eyes = 0.12,
	})
	part(model, "Bigote", Vector3.new(0.8, 0.18, 0.12), head.CFrame * CFrame.new(0, -0.25, -0.6), Color3.fromRGB(200, 200, 200))
	local hat = part(model, "Gorra", Vector3.new(1.35, 0.4, 1.4), head.CFrame * CFrame.new(0, 0.75, -0.05), blue, Enum.Material.Fabric)
	part(model, "Visera", Vector3.new(1.2, 0.08, 0.5), head.CFrame * CFrame.new(0, 0.58, -0.8), Color3.fromRGB(25, 25, 30))
	local bag = part(model, "Bolsa", Vector3.new(1.1, 1.2, 0.5), torso.CFrame * CFrame.new(1.1, -0.9, 0.2), Color3.fromRGB(105, 70, 40), Enum.Material.Fabric)
	nameTag(head, "El Cartero", Color3.fromRGB(200, 210, 235))

	local def = questDef("Cartero", {
		speaker = "El Cartero",
		model = model,
		leftover = { hat, bag },
		intro = {
			"Buenas tardes. Correo. Siempre correo.",
			"Tengo una carta para Sol. Destinatario: Sol. Dirección: el campo, la colina, la casa que siempre está lejos.",
			"Treinta años intentando entregarla. Tres. Tres sobres. Siempre tres. Pero es una sola carta.",
			"Sol no abre la puerta. Detrás de la puerta llora. Llora por sus cosas. Llora con todas sus caras a la vez.",
			"Con todo respeto, le advierto: de noche camina el hijo de Sol y la Luna. No tiene matasellos. No tiene cara.",
			"Se lleva lo que no está sellado. Usted no está sellado.",
		},
		need = {
			"Falta la estampilla. Sin estampilla no hay entrega. Reglamento, artículo tres.",
			"La estampilla que falta está en el pasillo. Las puertas del campo llevan a un pasillo. Al final. Siempre al final.",
			"No todas las puertas. Una de cada tres. Tres. Siempre tres.",
			"Si al final del pasillo hay otra puerta, no la abra. Esa no es de mi ruta.",
		},
		waiting = {
			"¿La estampilla? Las puertas del campo. El pasillo. Al final.",
			"Uno, dos, tres. Uno, dos, tres. Disculpe. Cuento cuando espero.",
		},
		hasItem = {
			"Usted huele a pasillo. Usted trae la estampilla.",
		},
		thanks = {
			"Perfecto. Perfecto. Matasellado. Fecha: hoy. Fecha: hace treinta años. Las dos son correctas.",
			"Tome. Ábrala usted. Sol ya no lee. Sol solo llora.",
			"Una cosa más: vi una luz donde enterraron algo de Sol. Vaya antes de que se apague.",
			"Ya terminé mi ruta. ¿Oye eso? Alguien viene a firmar el recibo.",
		},
		onActive = function(player: Player)
			if stamps[player] then
				return
			end
			local ok, pos = pcall(function()
				return Liminal().HALLWAY_ITEM_POS
			end)
			if not ok or typeof(pos) ~= "Vector3" then
				pos = Vector3.new(3000, -197, 3000) -- ponytail: respaldo si el pasillo no existe (sala de bolsillo)
			end
			local stamp = part(folder, "Estampilla_" .. player.Name, Vector3.new(0.9, 0.08, 1.1), CFrame.new(pos + Vector3.new(math.random(-10, 10) / 10, 0, math.random(-10, 10) / 10)) * CFrame.Angles(math.rad(25), math.random() * 6, 0), Color3.fromRGB(220, 60, 80), Enum.Material.Neon)
			local light = Instance.new("PointLight")
			light.Color = stamp.Color
			light.Range = 8
			light.Brightness = 1.5
			light.Parent = stamp
			local prompt = Instance.new("ProximityPrompt")
			prompt.ActionText = "Tomar"
			prompt.ObjectText = Config.QUEST_ITEMS.Cartero.name
			prompt.KeyboardKeyCode = Enum.KeyCode.E
			prompt.RequiresLineOfSight = false
			prompt.MaxActivationDistance = 8
			prompt.Parent = stamp
			prompt.Triggered:Connect(function(who)
				if who ~= player or who:GetAttribute("QuestCartero") ~= "active" then
					return
				end
				who:SetAttribute("QuestCartero", "hasitem")
				stamps[player] = nil
				stamp:Destroy()
				Remotes.Notify:FireClient(who, "Tienes " .. Config.QUEST_ITEMS.Cartero.name .. ". Está tibia.")
			end)
			stamps[player] = stamp
		end,
		afterClose = function(player: Player)
			Remotes.Letter:FireClient(player) -- el cliente muestra la carta al cerrar el diálogo
		end,
		reward = function(player: Player)
			Collection.give(player, Config.QUEST_ITEMS.Cartero.reward)
			local profile = PlayerData.get(player)
			local spot = profile and Digging.randomMissingSpot(profile)
			if spot then
				task.delay(6, function()
					if player.Parent then
						Remotes.Beacon:FireClient(player, spot)
						Remotes.Notify:FireClient(player, "Una luz se encendió a lo lejos... como dijo el Cartero.")
					end
				end)
			end
		end,
	})
	talkPrompt(model, "Cartero")
	return def
end

local function buildOculista()
	local cf = baseCF(Config.NPC_OCULISTA_POS)
	local booth = Instance.new("Model")
	booth.Name = "PuestoOculista"
	booth.Parent = workspace
	local metal = Color3.fromRGB(150, 150, 155)
	-- tabla optométrica en su soporte
	for side = -1, 1, 2 do
		part(booth, "Pata", Vector3.new(0.25, 5, 0.25), cf * CFrame.new(-4 + side * 1.3, 2.5, 0.5), metal, Enum.Material.Metal)
	end
	local chart = part(booth, "Tabla", Vector3.new(3, 4, 0.15), cf * CFrame.new(-4, 4.5, 0.5) * CFrame.Angles(0, math.rad(180), 0), Color3.fromRGB(245, 245, 240))
	local gui = Instance.new("SurfaceGui")
	gui.Face = Enum.NormalId.Front
	gui.PixelsPerStud = 60
	gui.Parent = chart
	local text = Instance.new("TextLabel")
	text.Size = UDim2.fromScale(1, 1)
	text.BackgroundTransparency = 1
	text.Text = "S\nO L\nN O D\nU E R M\nE"
	text.TextColor3 = Color3.new(0, 0, 0)
	text.TextScaled = true
	text.Font = Enum.Font.Arimo
	text.Parent = gui
	-- silla para el paciente
	local seat = cf * CFrame.new(3, 0, -1.5)
	part(booth, "Asiento", Vector3.new(2, 0.3, 2), seat * CFrame.new(0, 1.8, 0), Color3.fromRGB(120, 30, 35), Enum.Material.Fabric)
	part(booth, "Respaldo", Vector3.new(2, 2.2, 0.3), seat * CFrame.new(0, 3, 0.9), Color3.fromRGB(120, 30, 35), Enum.Material.Fabric)
	for x = -1, 1, 2 do
		for z = -1, 1, 2 do
			part(booth, "PataSilla", Vector3.new(0.2, 1.7, 0.2), seat * CFrame.new(0.8 * x, 0.85, 0.8 * z), metal, Enum.Material.Metal)
		end
	end
	local model, torso, head = figure("Oculista", cf, {
		scale = 1.05,
		skin = Color3.fromRGB(225, 210, 200),
		cloth = Color3.fromRGB(235, 238, 240),
		pants = Color3.fromRGB(60, 62, 70),
		eyes = 0.3, -- ojos enormes, nunca parpadean
	})
	part(model, "Pelo", Vector3.new(1.3, 0.5, 1.3), head.CFrame * CFrame.new(0, 0.55, 0.1), Color3.fromRGB(40, 30, 28))
	local glasses = part(model, "Lentes", Vector3.new(1.3, 0.55, 0.12), head.CFrame * CFrame.new(0, 0.12, -0.68), Color3.fromRGB(180, 220, 255), Enum.Material.Glass)
	glasses.Transparency = 0.5
	local mirror = part(model, "Espejo", Vector3.new(0.12, 0.6, 0.6), head.CFrame * CFrame.new(0, 0.75, -0.55) * CFrame.Angles(0, math.rad(90), 0), metal, Enum.Material.Metal, Enum.PartType.Cylinder)
	nameTag(head, "La Oculista", Color3.fromRGB(230, 240, 255))

	local def = questDef("Oculista", {
		speaker = "La Oculista",
		model = model,
		leftover = { glasses, mirror },
		intro = {
			"Siéntese. No parpadee.",
			"Lea la tabla. Primera línea.",
			"S. O. L. N. O. D. U. E. R. M. E. Correcto. Su vista es buena. Lástima.",
			"Usted tiene tres ojos. No. Dos. Dos. Perdón. Conté uno que le mira desde atrás.",
			"Sol ve con muchas caras. Le dio una al hijo. El hijo de Sol y la Luna. Desde entonces Sol ve mal.",
			"Si de noche algo le mira sin cara, no devuelva la mirada. Diagnóstico: se lo lleva.",
		},
		need = {
			"Me falta un ojo. No mío. Del paciente.",
			"Se me cayó donde duerme el hijo. Allá, donde el pasto está negro.",
			"No se quede mucho. Doce segundos. Contados. El hijo despierta con los parpadeos.",
			"No parpadee.",
		},
		waiting = {
			"¿El ojo? Donde el pasto está negro. Doce segundos.",
			"Usted parpadeó. Lo anoté.",
		},
		hasItem = {
			"Lo trae. Lo veo. Me ve.",
		},
		thanks = {
			"Pupila dilatada. Está vivo. Bien.",
			"Quédeselo. Es de la Luna. Ve las luces de Sol mejor que nosotros. Verá el doble.",
			"Graduación terminada.",
			"Ahora cierre los ojos. Yo no puedo cerrarlos. Algo viene por mí y no quiero verlo llegar.",
		},
		reward = function(player: Player)
			Collection.give(player, Config.QUEST_ITEMS.Oculista.reward)
			player:SetAttribute("OjoLuna", true)
		end,
	})
	talkPrompt(model, "Oculista")
	return def
end

------------------------------------------------------------------ EL NIDO

local function buildNest()
	local y = ground(Config.NEST_POS.X, Config.NEST_POS.Z)
	local c = Vector3.new(Config.NEST_POS.X, y, Config.NEST_POS.Z)
	nestCenter = c
	-- pasto negro
	local region = Region3.new(c - Vector3.new(NEST_RADIUS + 6, 30, NEST_RADIUS + 6), c + Vector3.new(NEST_RADIUS + 6, 30, NEST_RADIUS + 6)):ExpandToGrid(4)
	for _, mat in { Enum.Material.Grass, Enum.Material.LeafyGrass } do
		workspace.Terrain:ReplaceMaterial(region, 4, mat, Enum.Material.Basalt)
	end
	local nest = Instance.new("Model")
	nest.Name = "Nido"
	nest.Parent = workspace
	local root = Color3.fromRGB(14, 11, 10)
	local bone = Color3.fromRGB(215, 205, 185)
	-- anillo de raíces retorcidas
	for i = 1, 36 do
		local a = i / 36 * math.pi * 2 + math.random() * 0.2
		local r = 10 + math.random() * 8
		local x, z = c.X + math.cos(a) * r, c.Z + math.sin(a) * r
		local len = 5 + math.random() * 7
		local p = part(nest, "Raiz", Vector3.new(len, 0.6 + math.random(), 0.6 + math.random()), CFrame.new(x, ground(x, z) + 0.8, z) * CFrame.Angles(0, -a + math.rad(90 + math.random(-30, 30)), math.rad(math.random(-40, 40))), root, Enum.Material.Wood, Enum.PartType.Cylinder)
		p.CanCollide = true
	end
	-- huesos y cosas pálidas
	for _ = 1, 22 do
		local a, r = math.random() * math.pi * 2, math.random() * 16
		local x, z = c.X + math.cos(a) * r, c.Z + math.sin(a) * r
		part(nest, "Hueso", Vector3.new(1.5 + math.random() * 1.5, 0.35, 0.35), CFrame.new(x, ground(x, z) + 0.2, z) * CFrame.Angles(0, math.random() * 6, math.rad(math.random(-20, 20))), bone, Enum.Material.SmoothPlastic, Enum.PartType.Cylinder)
	end
	-- ropa rota de los que vinieron antes
	local clothes = { Color3.fromRGB(150, 40, 40), Color3.fromRGB(60, 80, 140), Color3.fromRGB(200, 180, 60), Color3.fromRGB(90, 120, 80), Color3.fromRGB(240, 240, 240) }
	for i = 1, 7 do
		local a, r = math.random() * math.pi * 2, 4 + math.random() * 14
		local x, z = c.X + math.cos(a) * r, c.Z + math.sin(a) * r
		part(nest, "Ropa", Vector3.new(1.5 + math.random(), 0.08, 1.2 + math.random()), CFrame.new(x, ground(x, z) + 0.06, z) * CFrame.Angles(math.rad(math.random(-10, 10)), math.random() * 6, 0), clothes[(i - 1) % #clothes + 1], Enum.Material.Fabric)
	end
	-- el ojo en el centro
	local eye = part(nest, "OjoCaido", Vector3.new(0.9, 0.9, 0.9), CFrame.new(c + Vector3.new(0, 0.5, 0)), Color3.fromRGB(240, 235, 230), Enum.Material.SmoothPlastic, Enum.PartType.Ball)
	part(nest, "Iris", Vector3.new(0.05, 0.45, 0.45), eye.CFrame * CFrame.new(0, 0.1, -0.44) * CFrame.Angles(0, math.rad(90), math.rad(-80)), Color3.fromRGB(150, 20, 30), Enum.Material.Neon, Enum.PartType.Cylinder)
	local glow = Instance.new("PointLight")
	glow.Color = Color3.fromRGB(255, 200, 200)
	glow.Range = 7
	glow.Brightness = 0.8
	glow.Parent = eye
	local prompt = Instance.new("ProximityPrompt")
	prompt.ActionText = "Tomar"
	prompt.ObjectText = Config.QUEST_ITEMS.Oculista.name
	prompt.KeyboardKeyCode = Enum.KeyCode.E
	prompt.HoldDuration = 1.5
	prompt.RequiresLineOfSight = false
	prompt.MaxActivationDistance = 8
	prompt.Parent = eye
	prompt.Triggered:Connect(function(player)
		local state = player:GetAttribute("QuestOculista")
		if state == "active" then
			player:SetAttribute("QuestOculista", "hasitem")
			Remotes.Notify:FireClient(player, "Tienes " .. Config.QUEST_ITEMS.Oculista.name .. ". Parpadeó.")
		elseif state == "hasitem" or state == "done" then
			Remotes.Notify:FireClient(player, "Ya tienes uno. Este también te mira.")
		else
			Remotes.Notify:FireClient(player, "No es tuyo. Todavía no.")
		end
	end)
	-- respiración (3D: más fuerte al acercarse)
	nestSound = sound(eye, "Whisper", 0.5, true, 0.3, 70)
	nestSound:Play()
end

-- Persecución desde el nido: el hijo sale de la tierra y corre tras el jugador.
local function nestChase(player: Player)
	chasing[player] = true
	local root = getRoot(player)
	if not root then
		chasing[player] = nil
		return
	end
	local growl = sound(nestSound.Parent, "Growl", 1, false, nil, 120)
	growl:Play()
	game:GetService("Debris"):AddItem(growl, 6)
	Remotes.Notify:FireClient(player, "Algo despertó.")
	local back = root.Position - root.CFrame.LookVector * 8
	local child = childModel(Vector3.new(back.X, ground(back.X, back.Z), back.Z))
	local rise = child:GetPivot()
	for i = 1, 10 do -- sale del suelo
		child:PivotTo(rise * CFrame.new(0, (i - 10) * 0.7, 0))
		task.wait(0.05)
	end
	sound(child.PrimaryPart, "Growl", 0.8, true, nil, 150):Play()
	local t0 = os.clock()
	while os.clock() - t0 < NEST_CHASE_TIME and player.Parent do
		local r, humanoid = getRoot(player)
		if not r or flatDist(r.Position, nestCenter) > NEST_LEAVE then
			break
		end
		stepChild(child, r.Position, NEST_CHASE_SPEED, 0.1)
		local now = os.clock()
		if flatDist(child:GetPivot().Position, r.Position) <= HIT_DISTANCE and (not lastHit[player] or now - lastHit[player] >= Config.CREATURE_HIT_COOLDOWN) then
			lastHit[player] = now
			player.Character:SetAttribute("LastHit", "Criatura")
			humanoid:TakeDamage(humanoid.MaxHealth * damageFraction(player))
		end
		task.wait(0.1)
	end
	local sink = child:GetPivot()
	for i = 1, 10 do
		child:PivotTo(sink * CFrame.new(0, -i * 0.8, 0))
		task.wait(0.05)
	end
	child:Destroy()
	nestTime[player] = 0
	chasing[player] = nil
end

local function nestTick(dt: number)
	if not nestSound then
		return
	end
	local closest = math.huge
	for _, player in Players:GetPlayers() do
		local root = getRoot(player)
		local d = root and flatDist(root.Position, nestCenter) or math.huge
		closest = math.min(closest, d)
		if d <= NEST_RADIUS then
			nestTime[player] = (nestTime[player] or 0) + dt
			if nestTime[player] >= NEST_TIME and not chasing[player] then
				task.spawn(nestChase, player)
			end
		elseif not chasing[player] then
			nestTime[player] = 0
		end
	end
	-- la respiración se acelera y sube con quien esté dentro más tiempo
	local worst = 0
	for _, t in nestTime do
		worst = math.max(worst, t)
	end
	nestSound.PlaybackSpeed = 0.3 + worst / NEST_TIME * 0.25
	nestSound.Volume = (closest <= NEST_RADIUS and 1.2 or 0.5) * (0.6 + 0.4 * math.sin(os.clock() * (1.5 + worst * 0.3)))
end

------------------------------------------------------------------ LOS OTROS

local OTHER_LINES = {
	"Sol me salvó una vez. Todavía me está salvando. No puedo parar de ser salvado.",
	"¿Tú también eres de Sol?",
	"Sol tiene un hijo. No digas su nombre, no tiene.",
	"Sol llora cuando no le miras. Sol llora cuando le miras.",
	"Perdí algo. Sol también. Somos parecidos.",
	"Las cosas de Sol no se perdieron. Se las llevaron.",
	"La Luna y Sol se querían. Por eso pasó lo que pasó.",
	"Sol le dio una cara al bebé. Era la cara que usaba para sonreír.",
	"No camino hacia la casa. La casa camina hacia mí.",
	"¿Qué día es? No contestes. Siempre aciertan y me da miedo.",
	"Eco te sigue porque le debe algo a Sol. Tú también le debes algo.",
	"Antes tenía cara. Se la presté a alguien.",
	"Si oyes llorar de noche, es la Luna. Si oyes reír, no es nadie.",
	"Sol cuenta sus cosas: siete, siete, siete. Siempre le falta una.",
	"No me mires tanto. Me gastas.",
	"Me llamo... me llamaba... ¿cómo te llamabas tú? Ese.",
	"El hijo no tiene hambre. Solo quiere que lo carguen.",
	"Sol me dijo que esperara aquí. Hace mucho.",
	"Hay más de nosotros. Siempre uno menos que ayer.",
	"Encuentra lo de Sol. Si no, Sol vendrá a buscarlo. Y Sol no sabe qué es suyo y qué no.",
	"Cuando el hijo corre no hace ruido con los pies. Hace ruido con la boca.",
	"La hierba sabe tu nombre. Pisa suave.",
	"El Cartero sigue esperando. El Cartero siempre espera.",
	"La de los ojos no parpadea desde que vio al hijo.",
	"Sol no está triste. Sol se desespera. Es distinto: lo triste se queda quieto.",
	"Shhh. Está durmiendo. Donde el pasto está negro.",
	"Yo también me perdí. Nadie me buscó con pala.",
	"Te pareces a alguien que se llevaron.",
	"Sol brilla tanto para no ver lo que hizo.",
	"Sol me salvó del frío. Ahora no siento nada. Gracias, Sol.",
	"No eres el primero que viene a cavar. Eres el primero que todavía tiene cara.",
	"Sol no es alguien. Sol es algo. No le digas señor.",
}

local function randomPoint(): Vector3
	local h = HALF - Config.MAP_MARGIN
	while true do
		local p = Vector3.new(math.random(-h, h), 0, math.random(-h, h))
		if p.Magnitude > Config.REFUGE_RADIUS + 15 then
			return p
		end
	end
end

local function spawnOthers()
	for i = 1, Config.OTHERS_COUNT do
		local id = "Otro" .. i
		if not folder:FindFirstChild(id) then
			local p = randomPoint()
			local grey = math.random(205, 235)
			local model, _, head = figure(id, CFrame.new(p.X, ground(p.X, p.Z), p.Z), {
				scale = 0.9 + math.random() * 0.35,
				skin = Color3.fromRGB(grey, grey - 5, grey - 10),
				cloth = Color3.fromHSV(math.random(), 0.12, 0.55 + math.random() * 0.3),
				pants = Color3.fromRGB(grey - 120, grey - 120, grey - 115),
				faceless = true,
			})
			nameTag(head, "Alguien", Color3.fromRGB(200, 200, 200))
			defs[id] = {
				speaker = "Alguien",
				talk = function(player: Player)
					local st = sway[model] and sway[model].other
					local r = getRoot(player)
					if st and r then
						st.pauseUntil = os.clock() + 8
						st.faceTo = r.Position
					end
					send(player, id, { OTHER_LINES[math.random(#OTHER_LINES)] }, { { id = "bye", label = "Adiós" } })
				end,
				choose = function(player: Player)
					close(player)
				end,
			}
			local st = { model = model, target = randomPoint(), pauseUntil = 0, speed = 3 + math.random() * 2, height = model:GetPivot().Position.Y - ground(p.X, p.Z) }
			sway[model].other = st
			table.insert(others, st)
			talkPrompt(model, id)
		end
	end
end

local function despawnOthers()
	for _, st in others do
		closeFor(st.model.Name)
		sway[st.model] = nil
		defs[st.model.Name] = nil
		st.model:Destroy()
	end
	table.clear(others)
end

-- Movimiento anclado: caminan lento, a veces se detienen y miran fijo al jugador más cercano.
local function othersTick(dt: number)
	local now = os.clock()
	for _, st in others do
		local s = sway[st.model]
		local pos = s.base.Position
		if now < st.pauseUntil then
			if st.faceTo then
				s.base = CFrame.lookAt(pos, Vector3.new(st.faceTo.X, pos.Y, st.faceTo.Z))
			end
		else
			st.faceTo = nil
			local delta = flat(st.target) - flat(pos)
			if delta.Magnitude < 2 then
				st.target = randomPoint()
				st.pauseUntil = now + math.random(2, 6)
				if math.random() < 0.4 then -- se queda mirando a alguien
					for _, player in Players:GetPlayers() do
						local r = getRoot(player)
						if r and flatDist(r.Position, pos) < 60 then
							st.faceTo = r.Position
							st.pauseUntil = now + math.random(5, 9)
							break
						end
					end
				end
			else
				local nextPos = flat(pos) + delta.Unit * math.min(delta.Magnitude, st.speed * dt)
				nextPos = Vector3.new(nextPos.X, ground(nextPos.X, nextPos.Z) + st.height, nextPos.Z)
				s.base = CFrame.lookAt(nextPos, nextPos + delta.Unit)
			end
		end
	end
end

------------------------------------------------------------------ EL VISITANTE

local VISITOR_EXTRA = {
	"Hacía frío afuera y el frío tenía ojos. Por eso entré.",
	"No me mires la cara. También está llorando.",
	"Tu Eco no quiso entrar. Me miró como si me conociera.",
	"Sol también llora. Pero Sol llora por cosas. La Luna llora por alguien.",
	"Me dejaron entrar. No. Entré solo. No. No me acuerdo.",
}

local function spawnVisitor()
	if visitor then
		return
	end
	local c = Config.REFUGE_CENTER
	local p = Vector3.new(c.X + 10, 0, c.Z + 9) -- junto a la mesa de la nota
	local y = ground(p.X, p.Z)
	local cf = CFrame.lookAt(Vector3.new(p.X, y, p.Z), Vector3.new(c.X, y, c.Z))
	local m = Instance.new("Model")
	m.Name = "Visitante"
	local blanket = Color3.fromRGB(92, 84, 76)
	local body = part(m, "Manta", Vector3.new(2.6, 2.8, 2.4), cf * CFrame.new(0, 1.4, 0) * CFrame.Angles(math.rad(-18), 0, 0), blanket, Enum.Material.Fabric)
	part(m, "Capucha", Vector3.new(1.8, 1.6, 1.8), cf * CFrame.new(0, 2.9, -0.7) * CFrame.Angles(math.rad(-35), 0, 0), blanket, Enum.Material.Fabric, Enum.PartType.Ball)
	part(m, "Cara", Vector3.new(0.9, 0.9, 0.4), cf * CFrame.new(0, 2.6, -1.4) * CFrame.Angles(math.rad(-35), 0, 0), Color3.fromRGB(210, 205, 200))
	for side = -1, 1, 2 do
		part(m, "Mano", Vector3.new(0.4, 0.5, 0.4), cf * CFrame.new(0.5 * side, 1.9, -1.3), Color3.fromRGB(210, 205, 200))
	end
	m.PrimaryPart = body
	m.Parent = folder
	nameTag(body, "Alguien con una manta", Color3.fromRGB(190, 190, 210))
	sway[m] = { base = body.CFrame, t = 0 }
	visitor = m
	defs.Visitante = {
		speaker = "Alguien con una manta",
		talk = function(player: Player)
			send(player, "Visitante", {
				"...",
				"La Luna está llorando. ¿No la oyes? Llora por el hijo.",
				VISITOR_EXTRA[math.random(#VISITOR_EXTRA)],
			}, { { id = "why", label = "¿Por qué llora?" }, { id = "bye", label = "Adiós" } })
		end,
		choose = function(player: Player, option: string)
			if option ~= "why" then
				close(player)
				return
			end
			send(player, "Visitante", {
				"Tuvo un bebé con Sol. Nació sin cara.",
				"Sol le dio una de las suyas. La Luna lo lloró hasta que existió.",
				"Ahora el bebé camina de noche buscando a sus padres. Se lleva todo lo que se les parece.",
				"Cuando la Luna se pone roja es que lo vio.",
				"Quédate adentro. Me voy al amanecer. Si sigo aquí cuando amanezca, no me mires.",
			}, { { id = "bye", label = "..." } })
		end,
	}
	talkPrompt(m, "Visitante")
	local cry = sound(body, "Cry", 0.25, true, nil, 45)
	cry:Play()
	task.spawn(function() -- a veces un sollozo más fuerte
		while visitor == m and m.Parent do
			task.wait(math.random(8, 18))
			if visitor ~= m then
				break
			end
			cry.Volume = 0.8
			cry.PlaybackSpeed *= 0.92
			task.wait(2.5)
			cry.Volume = 0.25
			cry.PlaybackSpeed /= 0.92
		end
	end)
end

local function despawnVisitor()
	if visitor then
		closeFor("Visitante")
		sway[visitor] = nil
		defs.Visitante = nil
		visitor:Destroy()
		visitor = nil
	end
end

------------------------------------------------------------------ ARRANQUE

local function onChoice(player: Player, npc, option)
	if type(npc) ~= "string" or type(option) ~= "string" then
		return
	end
	local now = os.clock()
	if lastAct[player] and now - lastAct[player] < CHOICE_COOLDOWN then
		return
	end
	lastAct[player] = now
	local o = offered[player]
	local def = defs[npc]
	local model = folder:FindFirstChild(npc)
	if not o or o.npc ~= npc or not o.options[option] or not def or not model then
		return
	end
	local root = getRoot(player)
	if not root or (root.Position - model:GetPivot().Position).Magnitude > TALK_RANGE then
		close(player)
		return
	end
	offered[player] = nil
	def.choose(player, option)
end

function Npcs.start()
	task.spawn(function()
		buildCartero()
		buildOculista()
		buildNest()
	end)

	Remotes.DialogueChoice.OnServerEvent:Connect(onChoice)

	local function onAdded(player: Player)
		player:SetAttribute("QuestCartero", "none")
		player:SetAttribute("QuestOculista", "none")
	end
	Players.PlayerAdded:Connect(onAdded)
	for _, p in Players:GetPlayers() do
		onAdded(p)
	end
	Players.PlayerRemoving:Connect(function(player)
		offered[player], lastAct[player], nestTime[player], lastHit[player] = nil, nil, nil, nil
		if stamps[player] then
			stamps[player]:Destroy()
			stamps[player] = nil
		end
	end)

	DayNight.DayStarted.Event:Connect(function()
		despawnVisitor()
		spawnOthers()
	end)
	DayNight.NightStarted.Event:Connect(function()
		despawnOthers()
		if math.random() < Config.VISITOR_CHANCE then
			spawnVisitor()
		end
	end)
	if DayNight.getPhase() == "Day" then
		task.defer(spawnOthers)
	end

	-- vaivén (todos), caminar (los otros) y el nido
	task.spawn(function()
		local dt = 0.1
		while true do
			task.wait(dt)
			othersTick(dt)
			for m, s in sway do
				s.t += dt
				if m.Parent then
					m:PivotTo(s.base * CFrame.Angles(math.sin(s.t * 0.9) * 0.02, 0, math.sin(s.t * 1.3) * 0.03))
				end
			end
			nestTick(dt)
		end
	end)
end

return Npcs
