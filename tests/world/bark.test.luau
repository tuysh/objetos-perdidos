-- Las órdenes de Eco pertenecen a un jugador, a una noche y a una sola partida.
local r = require("@lune/roblox")
local rt = require("../support/chapter-runtime")("game", true)
local game, req, provide = rt.game, rt.req, rt.test.provide
local scripts = game.ServerScriptService.Game
local tools = scripts.hard.tools
local player = r.Instance.new("Player")
player.Parent = game:GetService("Players")
local actor = r.Instance.new("Model")
actor.Parent = game.Workspace
player.Character = actor
local Signal = req(game.ReplicatedStorage.Common.Signal).Signal
local restarted = Signal.new()
local phase, night, hard, mod, alive, ready = "Night", 1, true, false, true, true
local commands, sounds, learned, notices = {}, {}, {}, {}
local target = r.Vector3.new(4, 2, 3)
local eco = {
	canBark = function() return ready end,
	commandBark = function(_, at, callback) table.insert(commands, { at, callback }) end,
}
local current = eco
local companion = { getEco = function(_, p) return p == player and current or nil end }
provide(scripts.creatures.Companion, { Companion = companion })
provide(scripts.cycle.DayNight, { DayNight = {
	getPhase = function() return phase end,
	getDay = function() return night end,
} })
provide(scripts.run.Run, { Run = {
	restarted = restarted,
	isHard = function() return hard end,
	hasMod = function(_, id) return id == "SinEco" and mod end,
} })
provide(scripts.economy.digging.Field, { livingRoot = function(p) return alive and p.Character end })
provide(scripts.hard.heat.Learning, { Learning = {
	noteDecoy = function(_, kind) table.insert(learned, kind) end,
} })
provide(scripts.hard.Noise, { Noise = {
	emit = function(_, ...) table.insert(sounds, { ... }) end,
} })
r.implementMethod("RemoteEvent", "FireClient", function(event, p, text)
	if event.Name == "Notify" and p == player then table.insert(notices, text) end
end)
local lures = req(tools.Lures).Lures
req(tools.EcoBark).EcoBark:start()
local bark = companion.barkHandler
local function order()
	local before = #commands
	bark(player, target)
	assert(#commands == before + 1, "La primera orden válida debe estar disponible")
	assert(commands[#commands][1] == target)
	return commands[#commands][2]
end
assert(player.Character and player.Parent == rt.test.services.Players, "Falta actor")
local land = order()
assert(#sounds == 0 and #lures:all() == 0)
land()
assert(#sounds == 1 and #learned == 1 and learned[1] == "bark")
assert(sounds[1][1] == target and sounds[1][2] == 50 and sounds[1][4] == player)
assert(lures:nearest(target).owner == player)
rt.task.wait(8)
assert(#lures:all() == 0)
bark(player, target)
assert(#commands == 1 and #notices == 1 and notices[1]:find("52"))
rt.task.wait(52)
local previous = order()
restarted:fire()
local nextOrder = order()
previous()
assert(#sounds == 1, "La partida anterior dejó un señuelo")
nextOrder()
assert(#sounds == 2 and #learned == 2)
restarted:fire()
local count = #commands
for _, bad in {
	r.Vector3.new(0/0, 0, 0), r.Vector3.new(0, math.huge, 0), r.Vector3.new(0, 0, -math.huge),
	r.Vector3.new(1e6, 0, 0), r.Vector3.new(0, -1e6, 0), r.Vector3.new(0, 0, 1e6),
} do
	bark(player, bad)
end
assert(#commands == count)
for _, change in {
	function(ok) phase = if ok then "Night" else "Day" end,
	function(ok) hard = ok end,
	function(ok) mod = not ok end,
	function(ok) alive = ok end,
	function(ok) ready = ok end,
	function(ok) current = if ok then eco else nil end,
	function(ok) player.Parent = if ok then game.Players else nil end,
} do
	change(false)
	bark(player, target)
	assert(#commands == count and #notices == 1)
	change(true)
	local late = order()
	change(false)
	late()
	assert(#sounds == 2 and #learned == 2)
	change(true)
	restarted:fire()
	count = #commands
end
local stale = order()
night += 1
stale()
assert(#sounds == 2)
game.Players.PlayerRemoving:Fire(player)
local after = order()
actor = r.Instance.new("Model")
actor.Parent = game.Workspace
player.Character = actor
after()
assert(#sounds == 2 and #learned == 2)
print("Eco respeta los 60 segundos, los límites del mapa, la vida del dueño, el amanecer y el reinicio.")
