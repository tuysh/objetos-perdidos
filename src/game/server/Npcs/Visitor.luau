-- El visitante de la manta (evento de noche "Visitante", docs/diseno-loop.md 6.1 y 10).
--   "¿No la oyes?" Sí/No: decir que sí suma al contador "le creíste" (se guarda entre partidas,
--   Collection counter "visitorBelieved") y esa noche el hijo va EVENT.Visitante.sonSlow más lento.
--   Con VISITOR_BELIEVE_TO_UNLOCK sí, da el fragmento "manta" y empieza a pedir cosas.
--   Peticiones: cada una cuenta una vez para siempre (Collection set "requests"). Con
--   VISITOR_REQUESTS_NEEDED cumplidas, la siguiente Noche Roja con el visitante presente es el Final 3.
-- Cómo se cumple cada petición (ventana = el día o la noche siguiente a pedirla):
--   NoDeliver  no entregar nada a Sol en todo el día   NoNote   no leer la nota ese día
--   NoSniff    no usar F (olfato de Eco) ese día       LightsOff dejar las Luces apagadas toda la noche
--   NoGreen    el siguiente día de Lugar verde, no cavar ahí
--   HangUp     colgar la Llamada de las 3:17           LastCandle darle tu última Vela (diálogo)
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerScriptService = game:GetService("ServerScriptService")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Dialogues = require(ReplicatedStorage.Shared.Story.NpcDialogues)
local Collection = require(ServerScriptService.Common.Collection)
local LowPoly = require(ReplicatedStorage.Common.LowPoly)
local Rig = require(ReplicatedStorage.Common.Rig)

local Visitor = {}

local ID = "Visitante"
local COPY = Dialogues.visitor
local OPT = COPY.options

local Npcs
local model: Model? = nil
local answered = {} -- [Player] = true: ya contestó "¿no la oyes?" esta vez
-- [Player] = { id, stage = "wait"|"open", broke = bool } petición en curso
local pending = {}

local function server(name: string)
	return require(script.Parent.Parent[name])
end

local function believed(player: Player): number
	return Collection.counter(player, "visitorBelieved")
end

local function unlocked(player: Player): boolean
	return believed(player) >= Config.VISITOR_BELIEVE_TO_UNLOCK
end

-- Siguiente petición sin cumplir de este jugador (o nil si ya cumplió todas).
local function nextRequest(player: Player): string?
	for _, id in COPY.requestOrder do
		if not Collection.has(player, "requests", id) then
			return id
		end
	end
	return nil
end

-- Una petición cumplida cuenta para todos los presentes (docs/diseno-loop.md, sección 12).
function Visitor.fulfill(player: Player, id: string)
	local p = pending[player]
	if not p or p.id ~= id then
		return
	end
	for _, other in Players:GetPlayers() do
		Collection.request(other, id)
		if pending[other] and pending[other].id == id then
			pending[other] = nil
		end
		Remotes.Notify:FireClient(other, COPY.requestDone)
	end
end

-- Algo rompió la petición en curso (entregó, leyó la nota, usó F, prendió las luces, cavó ahí).
function Visitor.broke(player: Player, id: string)
	local p = pending[player]
	if p and p.id == id and p.stage == "open" then
		p.broke = true
	end
end

function Visitor.pending(player: Player): string?
	return pending[player] and pending[player].id or nil
end

function Visitor.present(): boolean
	return model ~= nil
end

local function talk(player: Player)
	if not model then
		return
	end
	local lines = { COPY.open[1], COPY.open[2], COPY.extra[math.random(#COPY.extra)] }
	local options = if answered[player] then table.clone(OPT.bye) else table.clone(OPT.open)
	if unlocked(player) then
		if not pending[player] then
			local req = nextRequest(player)
			if req then
				pending[player] = { id = req, stage = "wait", broke = false }
			end
		end
		local p = pending[player]
		if p then
			table.insert(lines, COPY.requests[p.id])
			if p.id == "LastCandle" and (player:GetAttribute("Item_Vela") or 0) >= 1 then
				table.insert(options, 1, OPT.candle)
			end
		end
	end
	Npcs.send(player, ID, lines, options)
end

local function choose(player: Player, option: string)
	if option == "yes" and not answered[player] then
		answered[player] = true
		server("Run").nightFlag("sonSlow", Config.EVENT.Visitante.sonSlow)
		local before = believed(player)
		Collection.addCounter(player, "visitorBelieved", 1)
		local lines = table.clone(COPY.yes)
		if before + 1 == Config.VISITOR_BELIEVE_TO_UNLOCK then
			for _, l in COPY.unlocked do
				table.insert(lines, l)
			end
			server("Run").fragment("manta")
		end
		Npcs.send(player, ID, lines, OPT.bye)
	elseif option == "no" and not answered[player] then
		answered[player] = true
		Npcs.send(player, ID, COPY.no, OPT.bye)
	elseif option == "why" then
		Npcs.send(player, ID, COPY.why, if answered[player] then OPT.bye else OPT.open)
	elseif option == "candle" then
		local Consumables = server("Consumables")
		if Consumables.take(player, "Vela") then
			if (player:GetAttribute("Item_Vela") or 0) == 0 then
				Visitor.fulfill(player, "LastCandle")
				Remotes.Notify:FireClient(player, Dialogues.notifies.candleGone)
			end
			Npcs.send(player, ID, COPY.candleThanks, OPT.bye)
		else
			Npcs.close(player)
		end
	else
		Npcs.close(player)
	end
end

function Visitor.spawn()
	if model then
		return
	end
	table.clear(answered)
	local c = Config.REFUGE_CENTER
	local p = Vector3.new(c.X + 11, 0, c.Z + 9) -- junto a la mesa de Sol
	local y = Npcs.ground(p.X, p.Z) + 0.4
	local cf = CFrame.lookAt(Vector3.new(p.X, y, p.Z), Vector3.new(c.X, y, c.Z))
	-- No usa NpcFigure: es alguien encogido bajo una manta. Esqueleto "npc" con estilo
	-- "visitante": cada cliente lo hace sollozar (Common.Animator).
	local m = Instance.new("Model")
	m.Name = ID
	m:SetAttribute("Rig", "npc")
	m:SetAttribute("Style", "visitante")
	local blanket = Color3.fromRGB(104, 94, 110)
	local pale = Color3.fromRGB(214, 208, 204)
	local body = LowPoly.part({ Name = "Manta", Transparency = 1, Parent = m }, { Size = Vector3.new(2.6, 2.8, 2.4), CFrame = cf * CFrame.new(0, 1.4, 0) })
	m.PrimaryPart = body
	local function dressed(bone: BasePart, build: (Model) -> ())
		local look = Instance.new("Model")
		look.Name = "Look" .. bone.Name
		look.Parent = m
		build(look)
		Rig.dress(look, bone)
	end
	local fabric = { Color = blanket, Material = Enum.Material.Fabric }
	local mound = Rig.bone(m, "Bulto", body, CFrame.new(0, -1.2, 0), nil, "Body")
	dressed(mound, function(look)
		fabric.Parent = look
		LowPoly.blob(cf * CFrame.new(0, 1.3, 0.1), Vector3.new(2.8, 2.7, 2.5), fabric, { jitter = 0.18, seed = 5 })
		LowPoly.blob(cf * CFrame.new(0, 0.35, 0.2), Vector3.new(3.2, 0.8, 2.9), fabric, { jitter = 0.2, seed = 9 })
	end)
	local head = Rig.bone(m, "Head", mound, CFrame.new(0, 2.05, -0.45) * CFrame.Angles(math.rad(-25), 0, 0), Vector3.new(1.6, 1.6, 1.6), "Neck")
	dressed(head, function(look)
		fabric.Parent = look
		LowPoly.blob(head.CFrame * CFrame.new(0, 0.1, 0.15), Vector3.new(1.9, 1.75, 1.9), fabric, { jitter = 0.12, seed = 3 }) -- capucha
		local face = head.CFrame * CFrame.new(0, -0.05, -0.72)
		LowPoly.blob(face, Vector3.new(0.75, 0.88, 0.3), { Color = pale, Parent = look }, { detail = "octa" })
		for side = -1, 1, 2 do
			LowPoly.part({ Color = Color3.fromRGB(40, 30, 40), Parent = look }, { Size = Vector3.new(0.1, 0.06, 0.04), CFrame = face * CFrame.new(side * 0.15, 0.1, -0.15) * CFrame.Angles(0, 0, math.rad(side * -18)) })
			LowPoly.part({ Color = Color3.fromRGB(150, 170, 200), Material = Enum.Material.Glass, Parent = look }, { Size = Vector3.new(0.04, 0.3, 0.03), CFrame = face * CFrame.new(side * 0.15, -0.1, -0.16) })
		end
	end)
	for side = -1, 1, 2 do -- manos que aprietan la manta
		local tag = if side < 0 then "L" else "R"
		local hand = Rig.bone(m, "Mano" .. tag, mound, CFrame.new(0.5 * side, 0.7, -1.25), nil, "Shoulder" .. tag)
		dressed(hand, function(look)
			LowPoly.blob(hand.CFrame, Vector3.new(0.42, 0.5, 0.4), { Color = pale, Parent = look }, { detail = "octa", jitter = 0.15, seed = side + 2 })
		end)
	end
	m.Parent = Npcs.folder
	Npcs.nameTag(body, COPY.speaker, Color3.fromRGB(190, 190, 210))
	Npcs.addSway(m, body.CFrame) -- la manta no viene de Npcs.figure
	model = m
	Npcs.talkPrompt(m, ID)
	local cry = Npcs.sound(body, "cry.sob", 0.35, true, nil, 45)
	cry:Play()
	task.spawn(function() -- a veces un sollozo más fuerte
		while model == m and m.Parent do
			task.wait(math.random(8, 18))
			if model ~= m then
				break
			end
			cry.Volume = 0.8
			cry.PlaybackSpeed *= 0.92
			task.wait(2.5)
			cry.Volume = 0.25
			cry.PlaybackSpeed /= 0.92
		end
	end)
	-- Final 3: con todo cumplido, la siguiente Noche Roja con el visitante presente
	task.delay(8, function()
		if model ~= m or not server("Nights").has("Roja") then
			return
		end
		for _, player in Players:GetPlayers() do
			if unlocked(player) and Collection.count(player, "requests") >= Config.VISITOR_REQUESTS_NEEDED then
				server("Endings").final3(player, m)
				return
			end
		end
	end)
end

function Visitor.despawn()
	Npcs.closeFor(ID)
	if model then
		model:Destroy()
		model = nil
	end
end

function Visitor.model(): Model?
	return model
end

function Visitor.init(core)
	Npcs = core
	Npcs.define(ID, { speaker = COPY.speaker, talk = talk, choose = choose })
	local DayNight = server("DayNight")
	local World = server("World")
	-- Ventanas de las peticiones: abren al día/noche siguiente y se cumplen al cerrarse sin romperse.
	DayNight.DayStarted.Event:Connect(function()
		for player, p in pending do
			if p.id == "LightsOff" and p.stage == "open" then
				if not p.broke and World.has("Luces") then
					Visitor.fulfill(player, p.id)
				else
					p.stage, p.broke = "wait", false
				end
			elseif p.stage == "wait" and (p.id == "NoDeliver" or p.id == "NoNote" or p.id == "NoSniff") then
				p.stage, p.broke = "open", false
			end
		end
	end)
	DayNight.DuskStarted.Event:Connect(function()
		for player, p in pending do
			if p.stage == "open" and (p.id == "NoDeliver" or p.id == "NoNote" or p.id == "NoSniff") then
				if p.broke then
					p.stage, p.broke = "wait", false
				else
					Visitor.fulfill(player, p.id)
				end
			end
		end
	end)
	DayNight.NightStarted.Event:Connect(function()
		for _, p in pending do
			if p.id == "LightsOff" and p.stage == "wait" then
				p.stage, p.broke = "open", World.lightsOn()
			end
		end
	end)
	World.Changed.Event:Connect(function()
		if World.lightsOn() then
			for player in pending do
				Visitor.broke(player, "LightsOff")
			end
		end
	end)
	World.Delivered.Event:Connect(function(player)
		Visitor.broke(player, "NoDeliver")
	end)
	World.NoteRead.Event:Connect(function(player)
		Visitor.broke(player, "NoNote")
	end)
	Players.PlayerRemoving:Connect(function(player)
		answered[player], pending[player] = nil, nil
	end)
end

return Visitor
