-- Ejecutar con lune run tools/test-dreams. Estas pruebas no necesitan Studio.
local Map = require("../src/game/shared/DreamMap")

local function distances(routes, start, cut)
	local dist = { [start] = 0 }
	local fifo = { start }
	local i = 1
	while i <= #fifo do
		local here = fifo[i]
		i += 1
		for _, to in routes[here] do
			if to.id ~= cut and not dist[to.room] then
				dist[to.room] = dist[here] + 1
				table.insert(fifo, to.room)
			end
		end
	end
	assert(#fifo == #Map.rooms)
	return dist
end

local layouts, signatures = {}, {}
for seed = 0, Map.count - 1 do
	local map = Map.generate(seed)
	assert(#map.links == 11)
	local names = {}
	for id, pair in map.links do
		distances(map.routes, "Field", id)
		local a, b = pair[1], pair[2]
		names[id] = if a < b then a .. b else b .. a
	end
	table.sort(names)
	local graph = table.concat(names, "/")
	local key = graph .. ":" .. map.routes.Field.line.room
	assert(not signatures[key])
	layouts[graph], signatures[key] = true, true

	for _, here in Map.rooms do
		for _, d in distances(map.routes, here) do
			assert(d <= 4)
		end
		for port, exit in map.routes[here] do
			local back = map.routes[exit.room][exit.port]
			assert(back.room == here and back.port == port and back.id == exit.id)
		end
	end
end
local count = 0
for _ in layouts do
	count += 1
end
assert(Map.count == 192 and count == 96)
assert(Map.generate(2).routes.Pool.far.room == "School")
assert(Map.generate(119).routes.Pool.far.room == "Party")
assert(not pcall(Map.generate, -1) and not pcall(Map.generate, 192))
print("192 mapas, 96 redes, 2112 cortes simples verificados.")
