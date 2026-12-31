-- Una partida difícil conserva el fantasma por jugador incluso si el amanecer ya subió su récord.
local r = require("@lune/roblox")
local serde = require("@lune/serde")
local rt = require("../support/chapter-runtime")("game", true)
local game, req, provide = rt.game, rt.req, rt.test.provide
local common, scripts = game.ServerScriptService.Common, game.ServerScriptService.Game
local saved, messages, tableEntries = {}, {}, {}
r.implementMethod("DataModel", "BindToClose", function() end)
r.implementMethod("Players", "GetPlayers", function(players) return players:GetChildren() end)
r.implementMethod("HttpService", "JSONEncode", function(_, data) return serde.encode("json", data) end)
r.implementMethod("RemoteEvent", "FireClient", function(event, player, night, samples)
	if event.Name == "GhostRoute" then messages[player] = { night = night, points = samples } end
end)
rt.test.services.DataStoreService = {
	GetDataStore = function()
		return {
			GetAsync = function(_, key) return saved[key] end,
			UpdateAsync = function(_, key, callback)
				saved[key] = callback(saved[key])
				return saved[key]
			end,
		}
	end,
}
local Signal = req(game.ReplicatedStorage.Common.Signal).Signal
local night, phase = 1, "Day"
local cycle = {
	nightStarted = Signal.new(), dayStarted = Signal.new(),
	getDay = function() return night end,
	getPhase = function() return phase end,
}
provide(scripts.cycle.DayNight, { DayNight = cycle })
provide(common.HardTables, { HardTables = {
	submit = function(_, player, nights, score)
		tableEntries[player] = { nights, score }
	end,
} })
local roots = {}
provide(scripts.economy.digging.Field, { livingRoot = function(p) return roots[p] end })
local function player(id)
	local p = r.Instance.new("Player")
	p.Name, p.UserId = "Player" .. id, id
	p.Parent = game:GetService("Players")
	roots[p] = { Position = r.Vector3.zero }
	return p
end
local p, other = player(1), player(2)
saved.u_2 = { hardRecords = { best = 1 }, hardGhost = "1:1,2,3,4", hardGhostNights = 1 }
local collection = req(common.Collection).Collection
local run = req(scripts.run.Run).Run
local records = req(scripts.run.RunRecords).RunRecords
local hard = req(scripts.hard.HardRecords).HardRecords
local ghost = req(scripts.hard.retry.Ghost).Ghost
collection:start()
run:start("hard", { "SinEco" })
hard:start()
local sampler, spawn, wait = nil, rt.task.spawn, rt.task.wait
rt.task.spawn = function(fn) sampler = coroutine.create(fn) end
ghost:start()
rt.task.spawn = spawn
local function tick()
	rt.task.wait = coroutine.yield
	local ok, delay = coroutine.resume(sampler)
	rt.task.wait = wait
	assert(ok, delay)
	assert(delay == 2)
end
tick()
local function begin(n)
	night, phase = n, "Night"
	cycle.nightStarted:fire()
end
local function dawn()
	phase = "Day"
	night += 1
	cycle.dayStarted:fire()
	for _, who in { p, other } do
		records:dawn(who, night - 1, collection:records(who, "hard").best)
	end
end
begin(1)
assert(#messages[p].points == 0 and messages[other].points[1] == 1)
roots[p].Position = r.Vector3.new(8, 0, -3)
tick()
roots[p].Position = r.Vector3.new(14, 0, -8)
tick()
dawn()
ghost:saveIfBest(p, 1)
assert(collection:records(p, "hard").best == 1 and tableEntries[p][1] == 1)
assert(collection:ghost(p).route == "1:2,-1,3,-2", "El récord del amanecer se quedó sin ruta")
assert(collection:ghost(other).route == "1:1,2,3,4", "Un empate borró el fantasma anterior")
assert(not messages[other] or #messages[other].points == 0, "Se quedó un fantasma de día")
rt.task.wait(6)
assert(saved.u_1.hardGhostNights == 1 and saved.u_1.records.best == 0 and saved.u_1.hardRecords.best == 1)
run:restart()
begin(1)
assert(messages[p].night == 1 and table.concat(messages[p].points, ",") == "2,-1,3,-2")
local toggle = game.ReplicatedStorage.Remotes.GhostSetting.OnServerEvent
toggle:Fire(p, "false")
assert(messages[p].night == 1 and not collection:ghost(p).off)
toggle:Fire(p, true)
assert(messages[p].night == 0 and collection:ghost(p).off)
toggle:Fire(p, false)
assert(messages[p].night == 1 and #messages[p].points == 4)
roots[p].Position = r.Vector3.new(40, 0, 0)
tick()
tick()
dawn()
assert(collection:ghost(p).route == "1:2,-1,3,-2")
toggle:Fire(p, true)
toggle:Fire(p, false)
assert(#messages[p].points == 0 and not collection:ghost(p).off)
begin(2)
assert(#messages[p].points == 0)
roots[p].Position = r.Vector3.new(4, 0, -4)
tick()
tick()
dawn()
-- Salir antes de la pantalla final tampoco pierde una nueva mejor partida.
game.Players.PlayerRemoving:Fire(p)
p.Parent = nil
assert(saved.u_1.hardGhost == "1:10,0,10,0|2:1,-1,1,-1" and saved.u_1.hardGhostNights == 2)
assert(saved.u_1.hardRecords.best == 2 and saved.u_1.records.best == 0)
-- La partida puede seguir indefinidamente. El archivo solo descarta noches completas y antiguas.
run:restart()
roots[other].Position = r.Vector3.new(250000, 0, -250000)
for n = 1, 80 do
	begin(n)
	for _ = 1, 100 do tick() end
	dawn()
end
local history = collection:ghost(other)
assert(history.nights == 80 and #history.route <= 60000 and #history.route > 58000)
assert(not string.match(history.route, "^1:") and string.find(history.route, "|80:32767,-32768", 1, true))
run:restart()
begin(80)
assert(#messages[other].points == 200 and messages[other].points[2] == -32768)
assert(not messages[p] or #messages[p].points == 0)
local invalid = player(3)
saved.u_3 = { hardRecords = { best = 80 }, hardGhost = "80:1,2,fallo,3,4", hardGhostNights = 80 }
game.Players.PlayerAdded:Fire(invalid)
assert(#messages[invalid].points == 0, "No se pueden reagrupar coordenadas dañadas")
print("Fantasma por dueño, récord al amanecer, empate, reintento, preferencia y salida sin final.")
