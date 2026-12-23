-- Plano común del sueño. Los dos extremos de un enlace comparten id para el álbum.
-- Véase docs/mundo-de-los-suenos.md. No depende de Roblox ni del orden de las visitas.
local Map = {}

Map.count = 192
Map.rooms = { "Field", "Hall", "Pool", "School", "Park", "Gallery", "Party", "Station", "Beach" }
local pairsOfRooms = {
	{ "School", "Park" },
	{ "Gallery", "Party" },
	{ "Station", "Beach" },
}
local orders = {
	{ 1, 2, 3 }, { 1, 3, 2 }, { 2, 1, 3 },
	{ 2, 3, 1 }, { 3, 1, 2 }, { 3, 2, 1 },
}

export type Exit = { id: number, room: string, port: string }
export type Routes = { [string]: { [string]: Exit } }

function Map.generate(seed: number)
	assert(seed % 1 == 0 and seed >= 0 and seed < Map.count, "Mapa fuera de rango")
	local rows = { { "Hall", "Pool" } }
	for _, i in orders[math.floor(seed / 32) + 1] do
		table.insert(rows, table.clone(pairsOfRooms[i]))
	end
	for i, row in rows do
		if bit32.btest(seed, 2 ^ (i - 1)) then
			row[1], row[2] = row[2], row[1]
		end
	end

	local routes: Routes = {}
	for _, name in Map.rooms do
		routes[name] = {}
	end
	local links = {}
	local function join(a: string, start: string, b: string, finish: string)
		local id = #links + 1
		routes[a][start] = { id = id, room = b, port = finish }
		routes[b][finish] = { id = id, room = a, port = start }
		links[id] = { a, b }
	end
	join("Field", "line", rows[1][1], "near")
	join("Field", "stairs", rows[1][2], "near")
	for i = 1, 3 do
		for side = 1, 2 do
			join(rows[i][side], "far", rows[i + 1][side], "near")
		end
	end
	local shortcut = if bit32.btest(seed, 16) then 3 else 2
	for _, i in { 1, shortcut, 4 } do
		join(rows[i][1], "cross", rows[i][2], "cross")
	end
	return { seed = seed, rows = rows, routes = routes, links = links, shortcut = shortcut }
end

return Map
