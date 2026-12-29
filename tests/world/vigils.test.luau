local r = require("@lune/roblox")
local engine = require("../support/load-place")("game")
local game, load = engine.place, engine.load
local logic = load(game.ServerScriptService.Game.dream.Trials)
local path = load(game.ReplicatedStorage.Game.dream.Vigil)
local v = load(game.ReplicatedStorage.Game.Config).VIGIL
local function at(d, x)
	return path.lane * r.Vector3.new(x or 0, 2.7, -d)
end
local turn = v.walk + v.warning + v.watch
assert(path.phase(0) == "Walk" and path.phase(v.walk + 0.01) == "Warning")
assert(path.phase(v.walk + v.warning) == "Watch" and path.phase(turn) == "Walk")

-- Intentar atajos y moverse despacio cuando se supone que hay que estar quieto.
local function trip(state, d, now, x)
	return logic.cross(state, at(d, x), true, now)
end
local state = {}
trip(state, 0, 0)
trip(state, v.distance, 0.06)
assert(not state.crossing)
trip(state, 0, 0)
trip(state, 1, 0.06, v.halfWidth + 0.4)
assert(not state.crossing)
for k = 0, 25 do
	trip(state, 2 * k, k * 0.125)
end
assert(state.crossing.checkpoint == v.distance / 2)
local watch = v.walk + v.warning + 0.2
assert(not trip(state, 50, watch))
assert(not trip(state, 50.59, watch + 0.12))
local caught = trip(state, 51.36, watch + 0.24)
assert((caught.reset.Position - (path.lane * r.Vector3.new(0, 0, -v.distance / 2))).Magnitude < 0.002)
for k = 0, 23 do
	local result = trip(state, 46 + 2 * k, turn + k * 0.121)
	if k == 23 then
		assert(result.won)
	else
		assert(not result)
	end
end

local melodies = {}
for seed = 0, 191 do
	for variant = 0, 1 do
		local a, b = {}, {}
		local song = logic.listen(a, seed, variant, 10)
		logic.listen(b, seed, variant, 10)
		assert(logic.answer(a, 1, 10) == "Wait")
		assert(#song.notes == v.melodySize)
		local first = song.notes[1]
		assert(logic.answer(a, first % 3 + 1, 30) == "Wrong")
		assert(logic.answer(a, first, 31) == "Repeat")
		local again = logic.listen(a, seed, variant, 32)
		for i, n in song.notes do
			assert(n >= 1 and n <= 3 and n ~= song.notes[i - 1] and n == again.notes[i])
			assert(logic.answer(b, n, 40 + i) == (if i < #song.notes then "Next" else "Petal"))
		end
		assert(a.echo.index == 0 and not b.echo)
		logic.clear(a)
		assert(not a.echo)
		melodies[table.concat(song.notes)] = true
	end
end
local unique = 0
for _ in melodies do
	unique += 1
end
assert(unique == 12)
print("Dos marcas, salto, salida lateral, deriva, 384 secuencias y reintentos independientes.")
