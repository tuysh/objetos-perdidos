-- La Oculista (evento del mazo "Oculista", docs/diseno-loop.md 6.1). Aparece en su puesto:
--   · Prueba de la vista: leer la 3.ª línea de la tabla en 20 s → esta noche tus destellos tienen
--     EVENT.Oculista.beaconErr grados menos de error.
--   · El ojo: se le cayó en el Nido. Con el encargo activo, el ojo aparece cuando el Nido se abre
--     (Nest.luau). Si se lo traes: Ojo de la Luna (destellos ×2, fragmento "ojo") y el hijo se la lleva.
-- Estado del encargo en el atributo del jugador QuestOculista: nil | "active" | "hasitem" | "done".
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerScriptService = game:GetService("ServerScriptService")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Dialogues = require(ReplicatedStorage.Shared.Story.NpcDialogues)
local Collection = require(ServerScriptService.Common.Collection)

local Oculista = {}

local ID = "Oculista"
local COPY = Dialogues.oculista
local OPT = COPY.options

local Npcs
local booth: Model? = nil
local model: Model? = nil
local leftover = {}
local testing = {} -- [Player] = os.clock() de inicio de la prueba
local tested = {} -- [Player] = true: ya hizo la prueba hoy
local pending = false

local function server(name: string)
	return require(script.Parent.Parent[name])
end

local function talk(player: Player)
	if Npcs.isTaken(ID) or not model then
		return
	end
	local state = player:GetAttribute("QuestOculista")
	local options = if state == nil then table.clone(OPT.intro) else table.clone(OPT.introDone)
	local lines = COPY.intro
	if state == "hasitem" then
		lines = COPY.hasItem
		table.insert(options, 1, OPT.give)
	elseif state == "active" then
		lines = COPY.waiting
	end
	Npcs.send(player, ID, lines, options)
end

local function choose(player: Player, option: string)
	if option == "test" then
		if tested[player] then
			Npcs.send(player, ID, COPY.testDone, OPT.bye)
			return
		end
		testing[player] = os.clock()
		Npcs.send(player, ID, COPY.test, COPY.testOptions)
	elseif option == "a1" or option == "a2" or option == "a3" then
		local started = testing[player]
		testing[player] = nil
		tested[player] = true
		if not started then
			Npcs.close(player)
		elseif os.clock() - started > Config.EVENT.Oculista.testTime then
			Npcs.send(player, ID, COPY.testLate, OPT.bye)
		elseif option == COPY.testAnswer then
			local Run = server("Run")
			local key = "beaconErr_" .. player.UserId
			Run.nightFlag(key, (Run.nightFlag(key) or 0) + Config.EVENT.Oculista.beaconErr)
			Npcs.send(player, ID, COPY.testPass, OPT.bye)
		else
			Npcs.send(player, ID, COPY.testFail, OPT.bye)
		end
	elseif option == "need" and player:GetAttribute("QuestOculista") == nil then
		player:SetAttribute("QuestOculista", "active")
		Npcs.send(player, ID, COPY.need, OPT.afterNeed)
	elseif option == "give" and player:GetAttribute("QuestOculista") == "hasitem" and not pending then
		pending = true
		player:SetAttribute("QuestOculista", "done")
		player:SetAttribute("OjoLuna", true)
		Collection.give(player, Config.QUEST_ITEMS.Oculista.reward)
		Collection.award(player, "oculista")
		server("Run").fragment(Config.QUEST_ITEMS.Oculista.fragment)
		Npcs.send(player, ID, COPY.thanks, OPT.thanks)
		local fired = false
		local function take()
			if fired then
				return
			end
			fired = true
			task.delay(4, function()
				if model then
					local m = model
					model = nil
					Npcs.takeNpc(ID, m, leftover, Dialogues.notifies.takenOculista)
				end
			end)
		end
		Oculista.onEnd = take
		task.delay(25, take)
	elseif option == "end" and Oculista.onEnd then
		Npcs.close(player)
		Oculista.onEnd()
	else
		Npcs.close(player)
	end
end

local function baseCF(pos: Vector3): CFrame
	local y = Npcs.ground(pos.X, pos.Z)
	local p = Vector3.new(pos.X, y, pos.Z)
	return CFrame.lookAt(p, Vector3.new(0, y, 0))
end

function Oculista.spawn()
	if model or Npcs.isTaken(ID) then
		return
	end
	table.clear(tested)
	local part = Npcs.part
	local cf = baseCF(Config.NPC_OCULISTA_POS)
	booth = Instance.new("Model")
	booth.Name = "PuestoOculista"
	booth.Parent = workspace
	local metal = Color3.fromRGB(150, 150, 155)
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
	text.Text = COPY.eyeChart
	text.TextColor3 = Color3.new(0, 0, 0)
	text.TextScaled = true
	text.Font = Enum.Font.Arimo
	text.Parent = gui
	local seat = cf * CFrame.new(3, 0, -1.5)
	part(booth, "Asiento", Vector3.new(2, 0.3, 2), seat * CFrame.new(0, 1.8, 0), Color3.fromRGB(120, 30, 35), Enum.Material.Fabric)
	part(booth, "Respaldo", Vector3.new(2, 2.2, 0.3), seat * CFrame.new(0, 3, 0.9), Color3.fromRGB(120, 30, 35), Enum.Material.Fabric)
	for x = -1, 1, 2 do
		for z = -1, 1, 2 do
			part(booth, "PataSilla", Vector3.new(0.2, 1.7, 0.2), seat * CFrame.new(0.8 * x, 0.85, 0.8 * z), metal, Enum.Material.Metal)
		end
	end
	local m, _, head = Npcs.figure(ID, cf, {
		scale = 1.05,
		skin = Color3.fromRGB(225, 210, 200),
		cloth = Color3.fromRGB(235, 238, 240),
		pants = Color3.fromRGB(60, 62, 70),
		eyes = 0.3, -- ojos enormes, nunca parpadean
	}, "oculista")
	local hair = part(m, "Pelo", Vector3.new(1.3, 0.5, 1.3), head.CFrame * CFrame.new(0, 0.55, 0.1), Color3.fromRGB(40, 30, 28))
	local glasses = part(m, "Lentes", Vector3.new(1.3, 0.55, 0.12), head.CFrame * CFrame.new(0, 0.12, -0.68), Color3.fromRGB(180, 220, 255), Enum.Material.Glass)
	glasses.Transparency = 0.5
	local mirror = part(m, "Espejo", Vector3.new(0.12, 0.6, 0.6), head.CFrame * CFrame.new(0, 0.75, -0.55) * CFrame.Angles(0, math.rad(90), 0), metal, Enum.Material.Metal, Enum.PartType.Cylinder)
	Npcs.wear(head, { hair, glasses, mirror })
	Npcs.nameTag(head, COPY.speaker, Color3.fromRGB(230, 240, 255))
	leftover = { glasses, mirror }
	model = m
	Npcs.talkPrompt(m, ID)
end

function Oculista.despawn()
	Npcs.closeFor(ID)
	table.clear(testing)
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

-- Recoger el ojo en el Nido (Nest.luau lo llama).
function Oculista.takeEye(player: Player)
	local state = player:GetAttribute("QuestOculista")
	if state == "active" then
		player:SetAttribute("QuestOculista", "hasitem")
		Remotes.Notify:FireClient(player, string.format(Dialogues.notifies.eyeHas, Config.QUEST_ITEMS.Oculista.name))
	elseif state == "hasitem" or state == "done" then
		Remotes.Notify:FireClient(player, Dialogues.notifies.eyeDuplicate)
	else
		Remotes.Notify:FireClient(player, Dialogues.notifies.eyeNotYours)
	end
end

-- ¿Alguien tiene el encargo activo? (el Nido pone el ojo solo entonces)
function Oculista.questActive(): boolean
	for _, p in Players:GetPlayers() do
		if p:GetAttribute("QuestOculista") == "active" then
			return true
		end
	end
	return false
end

function Oculista.init(core)
	Npcs = core
	Npcs.define(ID, { speaker = COPY.speaker, talk = talk, choose = choose })
	Players.PlayerRemoving:Connect(function(player)
		testing[player], tested[player] = nil, nil
	end)
end

return Oculista
