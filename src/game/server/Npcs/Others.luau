-- Los Otros: figuras sin cara que deambulan de día (Config.OTHERS_COUNT) y te dicen una frase.
-- También la fila de la Batida (evento "Batida": dejarlos cavar o llevarlos lejos) y, con la
-- pala del cobertizo (evento "Pala"), se detienen a mirarte cada vez que cavas.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerScriptService = game:GetService("ServerScriptService")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Dialogues = require(ReplicatedStorage.Shared.Story.NpcDialogues)
local Collection = require(ServerScriptService.Common.Collection)

local Others = {}

local Npcs
local walkers = {} -- { model, target, pauseUntil, speed, height, faceTo }
local line = nil -- la Batida: { members = {state}, dir, answered = {[Player]=true}, done }

local function server(name: string)
	return require(script.Parent.Parent[name])
end

local function randomPoint(): Vector3
	local h = Config.MAP_SIZE / 2 - Config.MAP_MARGIN
	while true do
		local p = Vector3.new(math.random(-h, h), 0, math.random(-h, h))
		if p.Magnitude > Config.REFUGE_RADIUS + 15 then
			return p
		end
	end
end

local function makeOther(id: string, p: Vector3, scaleBonus: number?)
	local grey = math.random(205, 235)
	local model, _, head = Npcs.figure(id, CFrame.new(p.X, Npcs.ground(p.X, p.Z), p.Z), {
		scale = 0.9 + math.random() * 0.35 + (scaleBonus or 0),
		skin = Color3.fromRGB(grey, grey - 5, grey - 10),
		cloth = Color3.fromHSV(math.random(), 0.12, 0.55 + math.random() * 0.3),
		pants = Color3.fromRGB(grey - 120, grey - 120, grey - 115),
		faceless = true,
		arms = 1.15, -- un poco más largos de lo normal
	}, "otro")
	Npcs.nameTag(head, Dialogues.others.speaker, Color3.fromRGB(200, 200, 200))
	return model
end

---------------------------------------------------------------------------------------------
-- Los que deambulan
---------------------------------------------------------------------------------------------

function Others.spawnDaily()
	for i = 1, Config.OTHERS_COUNT do
		local id = "Otro" .. i
		if not Npcs.folder:FindFirstChild(id) then
			local p = randomPoint()
			local model = makeOther(id, p)
			local st = { model = model, target = randomPoint(), pauseUntil = 0, speed = 3 + math.random() * 2, height = model:GetPivot().Position.Y - Npcs.ground(p.X, p.Z) }
			Npcs.define(id, {
				speaker = Dialogues.others.speaker,
				talk = function(player: Player)
					local r = Npcs.getRoot(player)
					if r then
						st.pauseUntil = os.clock() + 8
						st.faceTo = r.Position
					end
					Npcs.send(player, id, { Dialogues.others.lines[math.random(#Dialogues.others.lines)] }, Dialogues.others.bye)
				end,
				choose = function(player: Player)
					Npcs.close(player)
				end,
			})
			table.insert(walkers, st)
			Npcs.talkPrompt(model, id)
		end
	end
end

function Others.despawnDaily()
	for _, st in walkers do
		Npcs.undefine(st.model.Name)
		Npcs.unsway(st.model)
		st.model:Destroy()
	end
	table.clear(walkers)
end

-- La pala del cobertizo: los que te ven se detienen a mirarte.
function Others.stareAt(player: Player, pos: Vector3)
	for _, st in walkers do
		local s = Npcs.sway(st.model)
		if s and Npcs.flatDist(s.base.Position, pos) < 90 then
			st.faceTo = pos
			st.pauseUntil = os.clock() + 6
		end
	end
	if line then
		for _, st in line.members do
			st.faceTo, st.pauseUntil = pos, os.clock() + 6
		end
	end
	if math.random() < 0.2 then
		local stare = Dialogues.others.shovelStare
		Remotes.Notify:FireClient(player, stare[math.random(#stare)])
	end
end

---------------------------------------------------------------------------------------------
-- La Batida
---------------------------------------------------------------------------------------------

local function batidaChoose(player: Player, option: string)
	if not line or line.answered[player] or line.done then
		Npcs.send(player, "Batida", Dialogues.batida.done, Dialogues.others.bye)
		return
	end
	local Run = server("Run")
	line.answered[player] = true
	Collection.skin(player, "gorro_batida")
	if option == "let" then
		-- Te dan 2–3 cosas que encuentren
		local gifts = Config.EVENT.Batida.gifts
		for _ = 1, math.random(gifts[1], gifts[2]) do
			server("Digging").giveItem(player, if math.random() < 0.3 then "uncommon" else "common", nil)
		end
		Run.addMeter(10)
		Npcs.send(player, "Batida", Dialogues.batida.let, Dialogues.others.bye)
	elseif option == "distract" then
		local n = server("DayNight").getDay()
		local cfg = Config.EVENT.Batida
		local gift = (cfg.donateBase + cfg.donatePerNight * n) * (if Run.isVictim() then 1 + Config.VICTIM_DONATION_BONUS else 1)
		server("PlayerData").addMoney(player, gift)
		Run.addMeter(-10)
		Npcs.send(player, "Batida", Dialogues.batida.distract, Dialogues.others.bye)
		-- Se los lleva lejos: la fila da la vuelta y se va
		line.dir = -line.dir
		line.leaving = true
	else
		Npcs.close(player)
		return
	end
	Run.fragment("la_batida")
end

-- Una fila de Los Otros barre el campo de lado a lado.
function Others.startBatida()
	if line then
		return
	end
	local cfg = Config.EVENT.Batida
	local half = Config.MAP_SIZE / 2 - 40
	local angle = math.random() * math.pi * 2
	local dir = Vector3.new(math.cos(angle), 0, math.sin(angle))
	local side = Vector3.new(-dir.Z, 0, dir.X)
	local start = -dir * half
	line = { members = {}, dir = dir, answered = {}, done = false }
	for i = 1, cfg.count do
		local p = start + side * ((i - (cfg.count + 1) / 2) * 7)
		local id = "Batida" .. i
		local model = makeOther(id, p, 0.1)
		table.insert(line.members, { model = model, pauseUntil = 0, height = model:GetPivot().Position.Y - Npcs.ground(p.X, p.Z) })
		Npcs.talkPrompt(model, "Batida", "Hablar")
	end
	Npcs.define("Batida", {
		speaker = Dialogues.batida.speaker,
		talk = function(player: Player)
			if line and not line.answered[player] and not line.done then
				Npcs.send(player, "Batida", Dialogues.batida.ask, Dialogues.batida.options)
			else
				Npcs.send(player, "Batida", Dialogues.batida.done, Dialogues.others.bye)
			end
		end,
		choose = batidaChoose,
		position = function()
			local m = line and line.members[1] and line.members[1].model
			return m and m:GetPivot().Position
		end,
	})
end

function Others.stopBatida()
	if not line then
		return
	end
	for _, st in line.members do
		Npcs.unsway(st.model)
		st.model:Destroy()
	end
	line = nil
	Npcs.undefine("Batida")
end

---------------------------------------------------------------------------------------------
-- Movimiento (lo llama el bucle de Npcs)
---------------------------------------------------------------------------------------------

function Others.tick(dt: number)
	local now = os.clock()
	for _, st in walkers do
		local s = Npcs.sway(st.model)
		if not s then
			continue
		end
		local pos = s.base.Position
		if now < st.pauseUntil then
			if st.faceTo then
				s.base = CFrame.lookAt(pos, Vector3.new(st.faceTo.X, pos.Y, st.faceTo.Z))
			end
		else
			st.faceTo = nil
			local delta = Npcs.flat(st.target) - Npcs.flat(pos)
			if delta.Magnitude < 2 then
				st.target = randomPoint()
				st.pauseUntil = now + math.random(2, 6)
				if math.random() < 0.4 then -- se queda mirando a alguien
					for _, player in Players:GetPlayers() do
						local r = Npcs.getRoot(player)
						if r and Npcs.flatDist(r.Position, pos) < 60 then
							st.faceTo = r.Position
							st.pauseUntil = now + math.random(5, 9)
							break
						end
					end
				end
			else
				local nextPos = Npcs.flat(pos) + delta.Unit * math.min(delta.Magnitude, st.speed * dt)
				nextPos = Vector3.new(nextPos.X, Npcs.ground(nextPos.X, nextPos.Z) + st.height, nextPos.Z)
				s.base = CFrame.lookAt(nextPos, nextPos + delta.Unit)
			end
		end
	end
	if line then
		local half = Config.MAP_SIZE / 2 - 10
		local speed = if line.leaving then 6 else 2.5
		for _, st in line.members do
			local s = Npcs.sway(st.model)
			if s then
				local pos = s.base.Position
				if now < st.pauseUntil and st.faceTo then
					s.base = CFrame.lookAt(pos, Vector3.new(st.faceTo.X, pos.Y, st.faceTo.Z))
				else
					local nextPos = Npcs.flat(pos) + line.dir * speed * dt
					if math.max(math.abs(nextPos.X), math.abs(nextPos.Z)) > half then
						line.done = true
					else
						nextPos = Vector3.new(nextPos.X, Npcs.ground(nextPos.X, nextPos.Z) + st.height, nextPos.Z)
						s.base = CFrame.lookAt(nextPos, nextPos + line.dir)
					end
				end
			end
		end
		if line.done and line.leaving then
			Others.stopBatida()
		end
	end
end

function Others.init(core)
	Npcs = core
	local DayNight = server("DayNight")
	DayNight.DayStarted.Event:Connect(Others.spawnDaily)
	DayNight.NightStarted.Event:Connect(function()
		Others.despawnDaily()
		Others.stopBatida()
	end)
	if DayNight.getPhase() == "Day" then
		task.defer(Others.spawnDaily)
	end
end

return Others
