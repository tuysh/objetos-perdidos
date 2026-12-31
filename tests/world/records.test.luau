-- La pantalla final debe reconocer una marca ya guardada al amanecer, una sola vez.
local r = require("@lune/roblox")
local rt = require("../support/chapter-runtime")("game", true)
local game, req, provide = rt.game, rt.req, rt.test.provide
local common, scripts = game.ServerScriptService.Common, game.ServerScriptService.Game
local Signal = req(game.ReplicatedStorage.Common.Signal).Signal
local allOut, restarted = Signal.new(), Signal.new()
local scores, screens, submitted = {}, {}, 0
local mode, day, phase = "hard", 4, "Night"
local function player(initial)
	local p = r.Instance.new("Player")
	p.Parent = game:GetService("Players")
	scores[p] = { normal = 8, hard = initial }
	return p
end
local a, b, c = player(2), player(3), player(6)
r.implementMethod("Players", "GetPlayers", function(p) return p:GetChildren() end)
r.implementMethod("RemoteEvent", "FireClient", function(event, p, data)
	if event.Name == "Final" then screens[p] = data end
end)
provide(common.Collection, { Collection = {
	records = function(_, p, m) return { best = scores[p][m] } end,
	submitRecord = function(_, p, nights, _, m) scores[p][m] = math.max(scores[p][m], nights) end,
	addCounter = function() end, count = function() return 0 end,
} })
provide(common.Records, { Records = { submit = function() submitted += 1 end } })
provide(scripts.cycle.DayNight, { DayNight = {
	getDay = function() return day end, getPhase = function() return phase end, restart = function() end,
} })
provide(scripts.run.Run, { Run = {
	mode = function() return mode end, isHard = function() return mode == "hard" end,
	score = function(_, n) return n end, rules = function() return { gameOverLobbyDelay = 25 } end,
	restart = function() restarted:fire() end, restarted = restarted,
} })
provide(scripts.run.Death, { Death = { allOut = allOut, reset = function() end } })
provide(scripts.run.PlayerData, { PlayerData = { get = function() end, resetAll = function() end } })
provide(scripts.run.Vote, { Vote = {} })
provide(scripts.world.World, { World = {} })
local endings = req(scripts.run.Endings).Endings
local records = req(scripts.run.RunRecords).RunRecords
endings:start(mode)
local function dawn(n)
	for _, p in { a, b, c } do
		records:dawn(p, n, scores[p][mode])
	end
end
dawn(3)
assert(scores[a].hard == 3 and scores[a].normal == 8 and submitted == 0)
allOut:fire()
assert(screens[a].night == 3 and screens[a].best == 3)
assert(screens[a].newBest, "La pantalla final olvidó el récord del amanecer")
assert(not screens[b].newBest and screens[b].missing == 0)
assert(not screens[c].newBest and screens[c].missing == 3)
endings:restart()
dawn(3)
allOut:fire()
assert(not screens[a].newBest and not screens[b].newBest)
endings:restart()
dawn(4)
dawn(5)
day = 6
game.Players.PlayerRemoving:Fire(b)
allOut:fire()
assert(screens[a].newBest and screens[a].best == 5 and not screens[b].newBest)
endings:restart()
dawn(6)
endings:restart()
day = 7
allOut:fire()
assert(not screens[a].newBest and not screens[b].newBest)
endings:restart()
day, mode = 10, "normal"
dawn(9)
allOut:fire()
assert(screens[a].newBest and screens[a].night == 9 and scores[a].hard == 6)
assert(submitted == 3)
endings:restart()
day = 11
allOut:fire()
assert(screens[a].newBest and screens[a].best == 10 and scores[a].normal == 10)
assert(submitted == 3, "La pantalla volvió a subir las marcas a la tabla")
print("Resumen final real, tres jugadores, nuevo récord, empate, salida, reinicio y separación de modos.")
