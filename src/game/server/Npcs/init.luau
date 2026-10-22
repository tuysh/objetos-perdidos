-- NPCs: núcleo compartido. Cada personaje vive en su archivo (docs/arquitectura.md):
--   Cartero.luau   encargos y la Carta (evento del mazo "Cartero")
--   Oculista.luau  prueba de la vista y el Ojo de la Luna (evento "Oculista")
--   Visitor.luau   la manta del refugio: "¿no la oyes?", peticiones y el Final 3 (evento "Visitante")
--   Others.luau    Los Otros que deambulan de día y la fila de la Batida
--   Nest.luau      el Nido (se abre con el evento "Nido")
-- Aquí: registro de diálogos (Remotes.Dialogue / DialogueChoice), figuras con vaivén, y la
-- escena en que el hijo de Sol y la Luna viene corriendo y se lleva a alguien.
--
-- Cualquier sistema puede hablar con el jugador por la caja de diálogo con Npcs.define(id, def):
--   def = { speaker, talk(player)?, choose(player, option), position: () -> Vector3? }
-- `position` limita la distancia (TALK_RANGE); sin ella vale el modelo en workspace.Npcs[id].
-- Textos: shared/Story/NpcDialogues.luau · Maniquí: shared/Appearances/NpcFigure.luau
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerScriptService = game:GetService("ServerScriptService")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Collection = require(ServerScriptService.Common.Collection)
local NpcFigure = require(ReplicatedStorage.Shared.Appearances.NpcFigure)
local MapIcons = require(ReplicatedStorage.Shared.MapIcons)
local Sfx = require(ReplicatedStorage.Common.Sfx)
local Theme = require(ReplicatedStorage.Common.Theme)
local TerrainGen = require(script.Parent.TerrainGen)

local Npcs = {}

local TALK_RANGE = 16
local CHOICE_COOLDOWN = 0.3
local HALF = Config.MAP_SIZE / 2

local folder = Instance.new("Folder")
folder.Name = "Npcs"
folder.Parent = workspace
Npcs.folder = folder

local defs = {} -- [id] = def (ver arriba)
local sway = {} -- [Model] = { base = CFrame, t = number }
local offered = {} -- [Player] = { npc = id, options = { [optionId] = true } }
local lastAct = {} -- [Player] = os.clock()
local taken = {} -- [id] = true: el hijo se lo llevó (resto de la partida)

---------------------------------------------------------------------------------------------
-- Utilidades
---------------------------------------------------------------------------------------------

function Npcs.flat(v: Vector3): Vector3
	return Vector3.new(v.X, 0, v.Z)
end

function Npcs.flatDist(a: Vector3, b: Vector3): number
	return (Npcs.flat(a) - Npcs.flat(b)).Magnitude
end

function Npcs.ground(x: number, z: number): number
	return TerrainGen.groundAt(x, z) or 0
end

function Npcs.getRoot(player: Player): (BasePart?, Humanoid?)
	local character = player.Character
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	local root = character and character:FindFirstChild("HumanoidRootPart")
	if humanoid and root and humanoid.Health > 0 then
		return root :: BasePart, humanoid
	end
	return nil, nil
end

function Npcs.part(parent: Instance, name: string, size: Vector3, cf: CFrame, color: Color3, material: Enum.Material?, shape: Enum.PartType?): Part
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

-- Sonido 3D de un NPC o de la escena (`name` es un nombre de Common.Sfx: "son.growl", "cry.sob"…).
function Npcs.sound(parent: Instance, name: string, volume: number, looped: boolean, speed: number?, range: number?): Sound
	return (Sfx.make(name, parent, { volume = volume, looped = looped, speed = speed, min = 6, max = range or 80 }))
end

-- Nombre flotando sobre la cabeza: letra del tema, del color de cada quien, con contorno de tinta.
function Npcs.nameTag(head: BasePart, text: string, color: Color3)
	local gui = Instance.new("BillboardGui")
	gui.Name = "Tag"
	gui.Size = UDim2.fromOffset(170, 28)
	gui.StudsOffset = Vector3.new(0, head.Size.Y / 2 + 1, 0)
	gui.MaxDistance = 45
	gui.LightInfluence = 0
	local label = Instance.new("TextLabel")
	label.Size = UDim2.fromScale(1, 1)
	label.BackgroundTransparency = 1
	label.Text = text
	label.TextColor3 = color
	label.TextStrokeColor3 = Theme.color.ink
	label.TextStrokeTransparency = 0.15
	label.TextScaled = true
	label.FontFace = Theme.font.title
	label.Parent = gui
	gui.Parent = head
end

-- Figura humanoide anclada. `cf` = pies en el suelo. El cuerpo está en NpcFigure; respirar,
-- caminar y mirar lo anima cada cliente (Common.Animator). `style` = cómo se mueve (atributo Style).
function Npcs.figure(id: string, cf: CFrame, o, style: string?): (Model, Part, Part)
	local m, torso, head = NpcFigure.create(id, cf, o)
	m:SetAttribute("Style", style or "otro")
	if MapIcons.KINDS[id] then
		MapIcons.add(m, id) -- el Cartero y la Oculista salen en el mapa (Los Otros no)
	end
	m.Parent = folder
	sway[m] = { base = torso.CFrame }
	return m, torso, head
end

-- Dónde está la raíz de un modelo (Others mueve `base` para caminar; el bucle lo aplica).
function Npcs.sway(m: Model)
	return sway[m]
end

function Npcs.addSway(m: Model, base: CFrame)
	sway[m] = { base = base }
end

-- Suelda accesorios (gorra, lentes, bigote) a un hueso para que se muevan con él.
function Npcs.wear(bone: BasePart, parts: { BasePart })
	for _, p in parts do
		p.Anchored = false
		p.Massless = true
		p.CanCollide = false
		local weld = Instance.new("WeldConstraint")
		weld.Part0, weld.Part1 = bone, p
		weld.Parent = p
	end
end

function Npcs.unsway(m: Model)
	sway[m] = nil
end

---------------------------------------------------------------------------------------------
-- Diálogos
---------------------------------------------------------------------------------------------

function Npcs.define(id: string, def)
	defs[id] = def
end

function Npcs.undefine(id: string)
	defs[id] = nil
	Npcs.closeFor(id)
end

function Npcs.send(player: Player, npc: string, lines: { string }, options)
	local set = {}
	for _, o in options do
		set[o.id] = true
	end
	offered[player] = { npc = npc, options = set }
	Remotes.Dialogue:FireClient(player, { npc = npc, speaker = defs[npc] and defs[npc].speaker or "?", lines = lines, options = options })
end

function Npcs.close(player: Player)
	offered[player] = nil
	Remotes.Dialogue:FireClient(player, nil)
end

function Npcs.closeFor(npc: string)
	for _, p in Players:GetPlayers() do
		if offered[p] and offered[p].npc == npc then
			Npcs.close(p)
		end
	end
end

function Npcs.talkPrompt(model: Model, id: string, action: string?)
	local prompt = Instance.new("ProximityPrompt")
	prompt.ActionText = action or "Hablar"
	prompt.ObjectText = defs[id] and defs[id].speaker or ""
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
		if defs[id] and defs[id].talk and model.Parent then
			defs[id].talk(player)
		end
	end)
	return prompt
end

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
	if not o or o.npc ~= npc or not o.options[option] or not def then
		return
	end
	local where = if def.position then def.position() else (folder:FindFirstChild(npc) and (folder:FindFirstChild(npc) :: Model):GetPivot().Position)
	local root = Npcs.getRoot(player)
	if not root or (where and (root.Position - where).Magnitude > TALK_RANGE) then
		Npcs.close(player)
		return
	end
	offered[player] = nil
	def.choose(player, option)
end

---------------------------------------------------------------------------------------------
-- El hijo se lleva a alguien
---------------------------------------------------------------------------------------------

local function Creature()
	return require(script.Parent.Creature)
end

-- Modelo del hijo, anclado y sin colisión (Creature.buildModel; respaldo: bulto negro).
function Npcs.childModel(pos: Vector3): Model
	local ok, m = pcall(function()
		return Creature().buildModel(pos)
	end)
	if not ok or typeof(m) ~= "Instance" then
		m = Instance.new("Model")
		m.Name = "Hijo"
		m.PrimaryPart = Npcs.part(m, "Body", Vector3.new(3, 7, 2), CFrame.new(pos + Vector3.new(0, 3.5, 0)), Color3.new(0, 0, 0))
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
function Npcs.stepChild(m: Model, goal: Vector3, speed: number, dt: number): number
	local pos = m:GetPivot().Position
	local offset = pos.Y - Npcs.ground(pos.X, pos.Z)
	local delta = Npcs.flat(goal) - Npcs.flat(pos)
	local dist = delta.Magnitude
	if dist < 0.1 then
		return 0
	end
	local nextPos = Npcs.flat(pos) + delta.Unit * math.min(dist, speed * dt)
	nextPos = Vector3.new(nextPos.X, Npcs.ground(nextPos.X, nextPos.Z) + math.max(offset, 0), nextPos.Z)
	local jitter = CFrame.Angles(math.rad(math.random(-12, 12)), math.rad(math.random(-8, 8)), math.rad(math.random(-15, 15)))
	m:PivotTo(CFrame.lookAt(nextPos, nextPos + delta.Unit) * jitter)
	return dist - speed * dt
end

function Npcs.isTaken(id: string): boolean
	return taken[id] == true
end

-- El hijo viene corriendo, agarra al NPC (suelta lo que llevaba) y se va con él para siempre.
function Npcs.takeNpc(id: string, model: Model, leftover: { BasePart }, notice: string)
	if taken[id] or not model.Parent then
		return
	end
	taken[id] = true
	sway[model] = nil
	local prompt = model.PrimaryPart and model.PrimaryPart:FindFirstChildOfClass("ProximityPrompt")
	if prompt then
		prompt:Destroy()
	end
	Npcs.closeFor(id)
	local npcPos = model:GetPivot().Position
	local a = math.random() * math.pi * 2
	local start = npcPos + Vector3.new(math.cos(a), 0, math.sin(a)) * 120
	start = Vector3.new(math.clamp(start.X, -HALF + 10, HALF - 10), 0, math.clamp(start.Z, -HALF + 10, HALF - 10))
	local child = Npcs.childModel(Vector3.new(start.X, Npcs.ground(start.X, start.Z), start.Z))
	local growl = Npcs.sound(child.PrimaryPart, "son.growl", 1, true, nil, 200)
	growl:Play()
	local deadline = os.clock() + 12
	while Npcs.stepChild(child, npcPos, 48, 0.05) > 3 and os.clock() < deadline do
		task.wait(0.05)
	end
	for _, p in leftover do
		if p and p.Parent then
			for _, w in p:GetChildren() do -- lo que llevaba puesto (Npcs.wear) cae suelto
				if w:IsA("WeldConstraint") then
					w:Destroy()
				end
			end
			p.Anchored = true
			p.Parent = workspace
			local pos = p.Position
			p.CFrame = CFrame.new(pos.X + math.random(-2, 2), Npcs.ground(pos.X, pos.Z) + p.Size.Y / 2, pos.Z + math.random(-2, 2)) * CFrame.Angles(math.rad(math.random(-30, 30)), math.random() * 6, math.rad(80))
		end
	end
	if model.PrimaryPart then
		Npcs.sound(model.PrimaryPart, "son.scream", 1, true, nil, 220):Play()
	end
	for _, p in Players:GetPlayers() do
		local root = Npcs.getRoot(p)
		if root and Npcs.flatDist(root.Position, npcPos) <= 100 then
			Collection.award(p, "testigo")
		end
	end
	Remotes.Notify:FireAllClients(notice)
	local out = Npcs.flat(npcPos).Magnitude > 1 and Npcs.flat(npcPos).Unit or Vector3.new(1, 0, 0)
	local goal = out * (HALF + 220)
	local carry = CFrame.new(0, 1.5, -1.5) * CFrame.Angles(0, 0, math.rad(90))
	deadline = os.clock() + 20
	while Npcs.stepChild(child, goal, 42, 0.05) > 2 and os.clock() < deadline do
		model:PivotTo(child:GetPivot() * carry * CFrame.Angles(math.rad(math.random(-25, 25)), 0, 0))
		task.wait(0.05)
	end
	child:Destroy()
	model:Destroy()
end

---------------------------------------------------------------------------------------------
-- Arranque
---------------------------------------------------------------------------------------------

Npcs.Cartero = require(script.Cartero)
Npcs.Oculista = require(script.Oculista)
Npcs.Visitor = require(script.Visitor)
Npcs.Others = require(script.Others)
Npcs.Nest = require(script.Nest)

function Npcs.start()
	for _, sub in { Npcs.Cartero, Npcs.Oculista, Npcs.Visitor, Npcs.Others, Npcs.Nest } do
		sub.init(Npcs)
	end
	Remotes.DialogueChoice.OnServerEvent:Connect(onChoice)
	Players.PlayerRemoving:Connect(function(player)
		offered[player], lastAct[player] = nil, nil
	end)
	-- Los Otros caminan moviendo su `base`; aquí se aplica cada cuadro (el vaivén lo pone el cliente)
	RunService.Heartbeat:Connect(function(dt)
		dt = math.min(dt, 0.1)
		Npcs.Others.tick(dt)
		Npcs.Nest.tick(dt)
		for m, s in sway do
			if not m.Parent then
				sway[m] = nil
			elseif s.applied ~= s.base then
				s.applied = s.base
				m:PivotTo(s.base)
			end
		end
	end)
	require(script.Parent.Run).Restarted.Event:Connect(function()
		table.clear(taken)
	end)
end

return Npcs
