-- Reproduce las rutas de la prueba de jugadores. La política de volver es
-- deliberada. No predice ni cuántas personas giran ni qué ven en pantalla.
local test = require("../support/load-place")("game")
local game = test.place
local Map = test.load(game.ReplicatedStorage.Game.dream.Map)
local Journey = test.load(game.ServerScriptService.Game.dream.Journey).Journey

local function explore(map, stitch, entry, route)
	local run = Journey.new(map, stitch)
	local room = "Field"
	local seen = {}
	local through, memories = 0, 0
	local function step(port)
		local edge = map.routes[room][port]
		if edge.id == stitch then
			through += 1
		end
		local change = run:arrive(room, edge)
		if change.line == "Memory" then
			memories += 1
			assert(through == 2 and edge.id == stitch)
		end
		room = edge.room
		seen[room] = true
	end
	step(entry)
	if route == "photo" then
		step("cross")
		for _, id in { "Lift", "HallCorner", "Board", "PoolCorner" } do
			run:act(id)
		end
		assert(run:arrive("Bedroom").line == "Foto")
		room = "Field"
		step(entry)
	end
	for row = 1, 4 do
		local door = map.routes[room].cross
		if route == "thread" and door and door.id == stitch then
			local origin = room
			step("cross")
			assert(not run.flags.Memory)
			step("cross")
			assert(room == origin and run.flags.Memory)
		end
		if row < 4 then
			step("far")
		end
	end
	step("cross")
	for _ = 1, 4 do
		step("near")
	end
	for _, id in Map.ROOM_IDS do
		assert(seen[id], id)
	end
	assert(room == "Field")
	if route == "thread" then
		assert(memories == 1 and run.flags.Memory)
	else
		assert(memories == 0 and not run.flags.Memory)
	end
	return through > 0, memories
end

for _, route in { "tour", "photo", "thread" } do
	local tried, found, opened = 0, 0, 0
	for seed = 0, Map.MAP_COUNT - 1 do
		local map = Map.generateMap(seed)
		for _, stitch in map.stitches do
			for _, entry in { "stairs", "line" } do
				local crossed, memories = explore(map, stitch, entry, route)
				found += if crossed then 1 else 0
				opened += memories
				tried += 1
			end
		end
	end
	print(route, tried, "recorridos", found, "cruzan la costura", opened, "abren el recuerdo")
end
