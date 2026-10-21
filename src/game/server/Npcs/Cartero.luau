-- El Cartero (evento del mazo "Cartero", docs/diseno-loop.md 6.1). Aparece en su puesto con un
-- encargo: llevar un sobre a un marco de puerta del campo antes del atardecer (60–120).
-- Si traes la Estampilla del Pasillo, te da la Carta (fragmento "carta") y el hijo se lo lleva.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerScriptService = game:GetService("ServerScriptService")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Dialogues = require(ReplicatedStorage.Shared.Story.NpcDialogues)
local ItemsLook = require(ReplicatedStorage.Shared.Appearances.Items)
local Collection = require(ServerScriptService.Common.Collection)

local Cartero = {}

local ID = "Cartero"
local COPY = Dialogues.cartero
local OPT = COPY.options

local Npcs -- núcleo (lo pasa init)
local booth: Model? = nil
local model: Model? = nil
local leftover = {}
local envelopes = {} -- [Player] = { drop: Model, done: boolean }
local doneToday = {} -- [Player] = true: ya hizo su encargo hoy

local function server(name: string)
	return require(script.Parent.Parent[name])
end

local function clearEnvelope(player: Player)
	local e = envelopes[player]
	if e then
		if e.drop then
			e.drop:Destroy()
		end
		Remotes.Marker:FireClient(player, "envelope", nil)
		envelopes[player] = nil
	end
	player:SetAttribute("Sobre", nil)
end

-- El sobre va a un marco de puerta del campo (Liminal): aparece ahí un buzón que solo usa su dueño.
local function giveEnvelope(player: Player)
	local doors = server("Liminal").doorFrames()
	if #doors == 0 then
		return
	end
	local cf = doors[math.random(#doors)]
	local drop = ItemsLook.build("Sobre", cf * CFrame.new(0, 3.2, -0.6) * CFrame.Angles(math.rad(-80), 0, 0), 1.6, nil)
	local hit = Instance.new("Part")
	hit.Anchored, hit.CanCollide, hit.Transparency = true, false, 1
	hit.Size = Vector3.new(4, 6, 2)
	hit.CFrame = cf * CFrame.new(0, 3, 0)
	hit.Parent = drop
	local glow = Instance.new("PointLight")
	glow.Color, glow.Range, glow.Brightness = Color3.fromRGB(255, 220, 240), 12, 1.2
	glow.Parent = hit
	local prompt = Instance.new("ProximityPrompt")
	prompt.ActionText = "Entregar sobre"
	prompt.ObjectText = COPY.speaker
	prompt.RequiresLineOfSight = false
	prompt.MaxActivationDistance = 9
	prompt.Parent = hit
	prompt.Triggered:Connect(function(who)
		if who ~= player or not envelopes[player] then
			return
		end
		local reward = math.random(Config.EVENT.Cartero.reward[1], Config.EVENT.Cartero.reward[2])
		server("PlayerData").addMoney(player, reward)
		Remotes.Notify:FireClient(player, string.format(COPY.delivered, reward))
		clearEnvelope(player)
		doneToday[player] = true
	end)
	drop.Parent = workspace
	envelopes[player] = { drop = drop }
	player:SetAttribute("Sobre", true)
	Remotes.Marker:FireClient(player, "envelope", hit.Position, "Sobre")
	Remotes.Notify:FireClient(player, Dialogues.notifies.envelope)
end

local function giveLetter(player: Player)
	player:SetAttribute("Estampilla", nil)
	Collection.give(player, Config.QUEST_ITEMS.Cartero.reward)
	server("Run").fragment(Config.QUEST_ITEMS.Cartero.fragment)
	Collection.award(player, "cartero")
	-- El Cartero vio dónde enterraron algo: un destello perfecto
	task.delay(6, function()
		if player.Parent then
			server("Digging").flash(player, { perfect = true })
			Remotes.Notify:FireClient(player, Dialogues.notifies.beacon)
		end
	end)
end

local function talk(player: Player)
	if Npcs.isTaken(ID) or not model then
		return
	end
	local options = {}
	local lines
	if envelopes[player] then
		lines, options = COPY.waiting, table.clone(OPT.waiting)
	elseif doneToday[player] then
		lines, options = COPY.done, table.clone(OPT.done)
	else
		lines, options = COPY.intro, table.clone(OPT.intro)
	end
	if player:GetAttribute("Estampilla") then
		lines = table.clone(lines)
		table.insert(lines, COPY.stampAsk)
		table.insert(options, 1, OPT.stamp)
	end
	Npcs.send(player, ID, lines, options)
end

local pending = false -- ya entregó la Carta: esperando para llevárselo
local function choose(player: Player, option: string)
	if option == "need" and not envelopes[player] and not doneToday[player] then
		giveEnvelope(player)
		Npcs.send(player, ID, COPY.need, OPT.afterNeed)
	elseif option == "stamp" and player:GetAttribute("Estampilla") and not pending then
		pending = true
		giveLetter(player)
		Npcs.send(player, ID, COPY.thanks, OPT.thanks)
		local fired = false
		local function take()
			if fired then
				return
			end
			fired = true
			if player.Parent then
				Remotes.Letter:FireClient(player)
			end
			task.delay(4, function()
				if model then
					local m = model
					model = nil
					Npcs.takeNpc(ID, m, leftover, Dialogues.notifies.takenCartero)
				end
			end)
		end
		Cartero.onEnd = take
		task.delay(25, take)
	elseif option == "end" and Cartero.onEnd then
		Npcs.close(player)
		Cartero.onEnd()
	else
		Npcs.close(player)
	end
end

local function baseCF(pos: Vector3): CFrame
	local y = Npcs.ground(pos.X, pos.Z)
	local p = Vector3.new(pos.X, y, pos.Z)
	return CFrame.lookAt(p, Vector3.new(0, y, 0))
end

-- Aparece el día de su carta (Events/Cartero).
function Cartero.spawn()
	if model or Npcs.isTaken(ID) then
		return
	end
	table.clear(doneToday)
	local cf = baseCF(Config.NPC_CARTERO_POS)
	local part = Npcs.part
	booth = Instance.new("Model")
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
	local m, torso, head = Npcs.figure(ID, cf, {
		scale = 0.95,
		skin = Color3.fromRGB(205, 180, 160),
		cloth = blue,
		pants = Color3.fromRGB(40, 45, 58),
		eyes = 0.12,
	}, "cartero")
	local mustache = part(m, "Bigote", Vector3.new(0.8, 0.18, 0.12), head.CFrame * CFrame.new(0, -0.25, -0.6), Color3.fromRGB(200, 200, 200))
	local hat = part(m, "Gorra", Vector3.new(1.35, 0.4, 1.4), head.CFrame * CFrame.new(0, 0.75, -0.05), blue, Enum.Material.Fabric)
	local visor = part(m, "Visera", Vector3.new(1.2, 0.08, 0.5), head.CFrame * CFrame.new(0, 0.58, -0.8), Color3.fromRGB(25, 25, 30))
	Npcs.wear(head, { mustache, hat, visor })
	local bag = part(m, "Bolsa", Vector3.new(1.1, 1.2, 0.5), torso.CFrame * CFrame.new(1.1, -0.9, 0.2), Color3.fromRGB(105, 70, 40), Enum.Material.Fabric)
	Npcs.nameTag(head, COPY.speaker, Color3.fromRGB(200, 210, 235))
	leftover = { hat, bag }
	model = m
	Npcs.talkPrompt(m, ID)
end

-- Al anochecer se va (y los sobres sin entregar ya no valen).
function Cartero.despawn()
	for player in table.clone(envelopes) do
		clearEnvelope(player)
		Remotes.Notify:FireClient(player, COPY.late)
	end
	Npcs.closeFor(ID)
	if model and not Npcs.isTaken(ID) then
		Npcs.unsway(model)
		model:Destroy()
	end
	model = nil
	if booth then
		booth:Destroy()
		booth = nil
	end
end

function Cartero.init(core)
	Npcs = core
	Npcs.define(ID, { speaker = COPY.speaker, talk = talk, choose = choose })
	Players.PlayerRemoving:Connect(function(player)
		clearEnvelope(player)
		doneToday[player] = nil
	end)
end

return Cartero
