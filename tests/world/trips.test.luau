-- La cama de la parada abre un billete individual. El servidor del otro place recibe exactamente esos datos.
local r = require("@lune/roblox")
local serde = require("@lune/serde")
local open = require("../support/chapter-runtime")
local payloads, joined = {}, {}
local lastTrip, failNext
local notices, tickets = {}, {}
r.implementMethod("Players", "GetPlayers", function(players)
	return players:GetChildren()
end)
r.implementMethod("Player", "GetJoinData", function(player)
	return { TeleportData = joined[player] }
end)
r.implementMethod("HttpService", "JSONEncode", function(_, data)
	return serde.encode("json", data)
end)
r.implementMethod("RemoteEvent", "FireClient", function(event, who, value)
	if event.Name == "OpenTicket" then tickets[who] = true end
	if event.Name == "Notice" then notices[who] = value end
end)
r.implementMethod("TeleportOptions", "SetTeleportData", function(options, data)
	payloads[options] = data
end)
r.implementMethod("TeleportService", "TeleportAsync", function(_, id, group, options)
	if failNext then
		failNext = false
		error("fallo simulado")
	end
	assert(#group == 1 and options.ShouldReserveServer)
	lastTrip = { id = id, player = group[1], data = payloads[options], options = options }
end)

local function player(game, id)
	local p = r.Instance.new("Player")
	p.Name = "P" .. id
	p.UserId = id
	p.Parent = game:GetService("Players")
	return p
end

local lobby = open("lobby", true)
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
-- Solo se omite el refresco periódico de récords. El montaje y el aviso son los de la parada real.
lobby.task.spawn = function() end
lobby.test.overrides.warn = function() end
local room = req(server.Lobby.Room).Room
local boards = req(server.Lobby.Boards).Boards
local departure = req(server.Lobby.Departure).Departure
local places = req(game.ReplicatedStorage.Common.Places).Places
local placeId = places.GAME
local story = req(game.ReplicatedStorage.Lobby.Story).Story
room:start()
boards:start()
departure:start()
local net = game.ReplicatedStorage.Remotes
local stop = game.Workspace.Lobby
local bed = stop.Bed.Ticket
local prompt = bed.ProximityPrompt
local point = bed.CFrame.Position + r.Vector3.new(0, -1, 4)
local spawn = stop.Spawn.CFrame.Position
local highway = stop.Highway
assert(game.StarterPlayer.CameraMode == r.Enum.CameraMode.LockFirstPerson)
assert(stop.Bed.Footboard.CanCollide and not bed.CanCollide)
assert(bed.CFrame.Y > stop.Bed.Footboard.CFrame.Y and bed.CFrame.Z < stop.Bed.Footboard.CFrame.Z)
assert((bed.CFrame.Position - spawn).Magnitude > prompt.MaxActivationDistance)
assert((bed.CFrame.Position - stop.Parada07.Pane.CFrame.Position).Magnitude > prompt.MaxActivationDistance)
assert(highway.Road.CanCollide and stop.Parada07.Platform.CanCollide and not stop.Spawn.CanCollide)
assert(stop.Bed.Alarm and stop.Parada07.Route.SurfaceGui.TextLabel.Text == story.route)
assert(game.Workspace.Boards.Hard.Sheet.ProximityPrompt and game.Workspace.Boards.Daily.Sheet)
assert(not net:FindFirstChild("QueueState"))
local function visitor(id, place)
	place = place or game
	local p = player(place, id)
	local model = r.Instance.new("Model")
	model.Parent = place.Workspace
	local root = r.Instance.new("Part")
	root.Name = "HumanoidRootPart"
	root.Position = point
	root.Parent = model
	local hp = r.Instance.new("Humanoid")
	hp.Health = 100
	hp.Parent = model
	p.Character = model
	return p, root, hp
end
local function send(who, mode, mods)
	lastTrip = nil
	net.Depart.OnServerEvent:Fire(who, mode, mods)
	return lastTrip
end
local a, root, hp = visitor(1)
local b = visitor(2)
root.Position = spawn
prompt.Triggered:Fire(a)
assert(not tickets[a] and not send(a, "dream", {}) and notices[a] == story.doorFar)
root.Position = point
prompt.Triggered:Fire(a)
assert(tickets[a] and not tickets[b])
for _, bad in { true, {}, 0 / 0, "NORMAL", "duo" } do
	assert(not send(a, bad, {}))
end
assert(not send(a, "dream", false))
places.GAME = 0
assert(not send(a, "dream", {}) and notices[a] == story.doorNotConfigured)
places.GAME = placeId
hp.Health = 0
assert(not send(a, "dream", {}))
hp.Health = 100
root.Position = spawn
assert(not send(a, "dream", {}))
root.Position = point
prompt.Triggered:Fire(a)
prompt.Triggered:Fire(b)
lobby.task.wait(25)
assert(tickets[b] and not lastTrip)
local mods = { "SinEco", "SinEco", "NochesLargas", 4, "desconocido" }
local first = assert(send(a, "dream", mods))
local second = assert(send(b, "hard", mods))
assert(first.player == a and second.player == b and first.options ~= second.options)
assert(first.id == placeId and second.id == placeId)
local dream, hard = first.data, second.data
assert(dream.mode == "dream" and dream.beds == 1 and not dream.mods)
assert(hard.mode == "hard" and #hard.mods == 1 and hard.mods[1] == "SinEco")
assert(not send(a, "normal", {}) and not send(b, "normal", {}))

-- Fallo asíncrono y fallo inmediato. Solo queda libre el billete afectado.
game:GetService("TeleportService").TeleportInitFailed:Fire(a, nil, "simulado", placeId)
assert(notices[a] == story.doorFailed and not send(b, "hard", {}))
failNext = true
assert(not send(a, "normal", {}) and notices[a] == story.doorFailed)
local normal = assert(send(a, "normal", { "SinEco" })).data
assert(normal.mode == "normal" and #normal.mods == 0)
won = true
local c = visitor(3)
local unlocked = assert(send(c, "normal", { "SinEco", "SinEco", "SinLampara" })).data
assert(#unlocked.mods == 1 and unlocked.mods[1] == "SinEco")
lobby.task.wait(31)
assert(notices[b] == story.doorFailed and send(b, "hard", {}))
for _, p in { a, b, c } do
	game.Players.PlayerRemoving:Fire(p)
	assert(not departure.departing:has(p))
	p.Character:Destroy()
	p:Destroy()
end
lobby.task.wait(31)
assert(notices[b] == story.doorOpening)
-- En Studio se llega a la confirmación y se puede abrir de nuevo el billete.
local studio = open("lobby", false)
local scripts = studio.game.ServerScriptService
studio.test.provide(scripts.Common.Collection, { Collection = {} })
studio.req(scripts.Lobby.Room).Room:start()
studio.req(scripts.Lobby.Departure).Departure:start()
local tester = visitor(4, studio.game)
lastTrip = nil
studio.game.ReplicatedStorage.Remotes.Depart.OnServerEvent:Fire(tester, "dream", {})
assert(not lastTrip and notices[tester] == story.doorStudio)
studio.game.Workspace.Lobby.Bed.Ticket.ProximityPrompt.Triggered:Fire(tester)
assert(tickets[tester])
print("Parada 07, salidas individuales simultáneas, distancia, modificadores, Studio y reintentos.")

-- Se ejecutan main y Run. De los demás sistemas solo nos interesa qué arranca y en qué orden.
local function arrive(mode, data, studioMode)
	local dest = open("game", studioMode == nil)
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
	local ts = dest.req(dest.game.ReplicatedStorage.rbxts_include.RuntimeLib)
	local import = ts.import
	local started, last = {}, nil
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
		assert(started.RoadServer and not started.DreamServer)
		assert(not started.Run and not started.DayNight and not started.HardServer and not started.Creature)
		return
	end
	assert(started.Run and started.World and started.TerrainGen and started.Death and last == "DayNight")
	assert(not started.RoadServer and not started.DreamServer and not world:FindFirstChild("Dream"))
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
