-- npm run build && lune run tools/test-trips
-- La cola del lobby empaqueta un viaje. El servidor del otro place recibe exactamente esos datos.
local r = require("@lune/roblox")
local serde = require("@lune/serde")
local open = require("./chapter-runtime")
local payloads, joined = {}, {}
local lastTrip
r.implementMethod("Players", "GetPlayers", function(players)
	return players:GetChildren()
end)
r.implementMethod("Player", "GetJoinData", function(player)
	return { TeleportData = joined[player] }
end)
r.implementMethod("HttpService", "JSONEncode", function(_, data)
	return serde.encode("json", data)
end)
r.implementMethod("RemoteEvent", "FireClient", function() end)
r.implementMethod("TeleportOptions", "SetTeleportData", function(options, data)
	payloads[options] = data
end)
r.implementMethod("TeleportService", "TeleportAsync", function(_, id, group, options)
	lastTrip = { id = id, group = group, reserved = options.ShouldReserveServer, data = payloads[options] }
end)

local function player(game, id)
	local p = r.Instance.new("Player")
	p.Name = "P" .. id
	p.UserId = id
	p.Parent = game:GetService("Players")
	return p
end

local lobby = open("lobby.rbxlx", true)
local game, req = lobby.game, lobby.req
local server = game.ServerScriptService
local won = false
lobby.test.provide(
	server.Common.Collection,
	{ Collection = {
		has = function(_, _, _, id)
			return won and id == "eco_hueco"
		end,
	} }
)
lobby.test.provide(server.Common.Records, { Records = {} })
lobby.test.provide(server.Common.HardTables, { HardTables = {}, HARD_TABLE_KINDS = {} })
-- El reloj de la prueba avanza por turnos. Evitar los bucles de refresco de las tablas y de la cola.
lobby.task.spawn = function() end
local bedrooms = {}
for _, config in req(game.ReplicatedStorage.Lobby.Config).BEDROOMS do
	local zone = r.Instance.new("Part")
	zone.Size = r.Vector3.new(8, 6, 8)
	table.insert(bedrooms, { size = config.size, countdown = config.countdown, zone = zone })
end
lobby.test.provide(server.Lobby.Room, { Room = { bedrooms = bedrooms } })
local boards = req(server.Lobby.Boards).Boards
local queue = req(server.Lobby.Queue).Queue
local placeId = req(game.ReplicatedStorage.Common.Places).Places.GAME
boards:start()
queue:start()
assert(#game.Workspace.Boards:GetChildren() > 0)
local net = game.ReplicatedStorage.Remotes
local function choose(who, mode)
	net.SetMode.OnServerEvent:Fire(who, mode)
end
local function visitor(id)
	local p = player(game, id)
	local model = r.Instance.new("Model")
	model.Parent = game.Workspace
	local root = r.Instance.new("Part")
	root.Name = "HumanoidRootPart"
	root.Position = r.Vector3.zero
	root.Parent = model
	p.Character = model
	return p
end

local function depart(index, mode)
	lastTrip = nil
	local q = queue.queues[index]
	local leader = visitor(1)
	for _, bad in { true, {}, 0 / 0, "NORMAL" } do
		choose(leader, bad)
	end
	assert(boards:mode(leader) == "dream")
	choose(leader, "hard")
	net.SetMods.OnServerEvent:Fire(leader, { "SinEco", "SinEco", "NochesLargas", 4, "desconocido" })
	choose(leader, mode)
	queue:tick(q)
	local second = visitor(2)
	choose(second, if mode == "dream" then "hard" else "dream")
	queue:tick(q)
	local state = queue:stateFor(second)
	assert(state.mode == mode and state.waiting == (q.room.size == 1))
	assert(not lastTrip)
	lobby.task.wait(q.room.countdown)
	queue:tick(q)
	assert(lastTrip and lastTrip.id == placeId and lastTrip.reserved)
	assert(#lastTrip.group == math.min(2, q.room.size) and lastTrip.group[1] == leader)
	assert(lastTrip.data.mode == mode)
	for _, p in { leader, second } do
		game.Players.PlayerRemoving:Fire(p)
		p.Character:Destroy()
		p:Destroy()
	end
	queue:tick(q)
	return lastTrip.data
end

local dream
for i, size in { 1, 2, 4, 6 } do
	dream = depart(i, "dream")
	assert(dream.beds == size and not dream.mods)
end
local normal = depart(2, "normal")
assert(#normal.mods == 0)
local hard = depart(3, "hard")
assert(#hard.mods == 1 and hard.mods[1] == "SinEco")
won = true
local unlocked = depart(4, "normal")
assert(#unlocked.mods == 1 and unlocked.mods[1] == "SinEco")
print("Vestíbulo compilado, cuatro aforos, espera, selección del primer jugador y modificadores.")

-- Se ejecutan main y Run. De los demás sistemas solo nos interesa qué arranca y en qué orden.
local function arrive(mode, data, studioMode)
	local dest = open("game.rbxlx", studioMode == nil)
	local world = dest.game.Workspace
	-- La espera del vestíbulo no adelanta las fases del Vigía en destino.
	assert(game.Workspace:GetServerTimeNow() > world:GetServerTimeNow())
	assert(world:GetServerTimeNow() == dest.test.overrides.os.clock())
	joined[player(dest.game, 1)] = data
	if studioMode and studioMode ~= "default" then
		world:SetAttribute("StudioMode", studioMode)
	end
	local scripts = dest.game.ServerScriptService
	local main = scripts.Game.main
	dest.test.provide(scripts.Common.Avatar, { startAvatar = function() end })
	local ts = dest.req(dest.game.ReplicatedStorage.rbxts_include.RuntimeLib)
	local import = ts.import
	local started, last, received = {}, nil, nil
	function ts.import(caller, parent, ...)
		local pack = import(caller, parent, ...)
		if caller == main then
			for id, value in pack do
				if type(value) == "table" and type(value.start) == "function" then
					local start = value.start
					value.start = function(self, ...)
						started[id] = (started[id] or 0) + 1
						last = id
						if id == "Run" then
							return start(self, ...)
						end
						if id == "DreamServer" then
							received = ...
						end
					end
				end
			end
		end
		return pack
	end
	dest.req(main)
	-- Una llegada posterior con otro destino no debe cambiar la partida del primer jugador.
	local late = player(dest.game, 2)
	joined[late] = { mode = if mode == "dream" then "hard" else "dream" }
	dest.game.Players.PlayerAdded:Fire(late)
	assert(world:GetAttribute("Mode") == mode)
	for id, n in started do
		assert(n == 1, id)
	end
	if mode == "dream" then
		assert(received == (if data then data.beds else 1))
		assert(not started.Run and not started.DayNight and not started.HardServer and not started.Creature)
		return
	end
	assert(started.Run and started.World and started.TerrainGen and started.Death and last == "DayNight")
	assert(not started.DreamServer and not world:FindFirstChild("Dream"))
	local isHard = mode == "hard"
	assert(started[if isHard then "HardServer" else "Creature"])
	assert(not started[if isHard then "Creature" else "HardServer"])
	local run = dest.req(scripts.Game.run.Run).Run
	assert(run:mode() == mode and run:rules().storyOn == not isHard)
	local mods = world:GetAttribute("HardMods")
	local active = serde.decode("json", mods)
	if data and #data.mods > 0 then
		assert(#active == 1 and active[1] == "SinEco")
	else
		assert(next(active) == nil)
	end
	if isHard then
		run:restart()
		assert(run:isHard() and run:hardPhase() == 1)
		assert(world:GetAttribute("Mode") == mode and world:GetAttribute("HardMods") == mods)
	end
end
arrive("dream", dream)
arrive("normal", normal)
arrive("normal", unlocked)
arrive("hard", hard)
arrive("normal", nil)
arrive("dream", nil, "default")
for _, mode in { "dream", "normal", "hard" } do
	arrive(mode, nil, mode)
end
print("Arranque de los tres destinos, entrada directa, Studio y reintento difícil.")
