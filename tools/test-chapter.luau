-- npm run build && lune run tools/test-chapter 2 0
-- Solo o en pareja. Se usan el arranque real, los dos remotos y los prompts del servidor.
local args = require("@lune/process").args
local solo = args[3] == "solo"
local friends = args[3] == "friends"
local r = require("@lune/roblox")
local rt = require("./chapter-runtime")("game.rbxlx")
local game, req, task = rt.game, rt.req, rt.task
local group
r.implementMethod("PhysicsService", "RegisterCollisionGroup", function(_, name)
	group = name
end)
r.implementMethod("PhysicsService", "IsCollisionGroupRegistered", function(_, name)
	return name == group
end)
r.implementMethod("PhysicsService", "CollisionGroupSetCollidable", function(_, first, second, collide)
	assert(first == group and second == group and not collide)
end)
local players = game.Players
local people = {}
local party = if friends then { "A", "B", "C", "D", "E", "F" } elseif solo then { "A" } else { "A", "B" }
for _, name in party do
	local p = r.Instance.new("Player")
	p.Name = name
	p.UserId = #people + 1
	p.Parent = players
	table.insert(people, p)
end
local a, b = table.unpack(people)
local function part(class, name, parent)
	local obj = r.Instance.new(class)
	obj.Name = name
	obj.Parent = parent
	return obj
end
local status = {}
for _, p in people do
	status[p] = {}
end
local S = game.ReplicatedStorage.Game
r.implementMethod("Players", "GetPlayers", function()
	return people
end)
r.implementMethod("Player", "GetJoinData", function(p)
	return { TeleportData = { mode = "dream", beds = #people } }
end)
r.implementMethod("Player", "LoadCharacterAsync", function(p)
	local m = part("Model", p.Name, game.Workspace)
	local hp = part("Humanoid", "Humanoid", m)
	hp.Health = 100
	hp.FloorMaterial = r.Enum.Material.Grass
	local root = part("Part", "HumanoidRootPart", m)
	m.PrimaryPart = root
	p.Character = m
end)
-- Un RemoteEvent entrega una copia. Sin esto, una mutación local podría ocultar una notificación perdida.
local function snapshot(value)
	if type(value) ~= "table" then
		return value
	end
	local copy = {}
	for key, item in value do
		copy[key] = snapshot(item)
	end
	return copy
end

local function receive(p, msg)
	local op = msg.kind
	local value = msg.notes or msg.id or msg.room or msg.threshold or msg.data or msg.pose
	local ticket = msg.ticket
	local info = status[p]
	info[op] = snapshot(value)
	if op == "Here" then
		info.stitch = msg.stitch and msg.stitch.from
		if msg.stitch then
			info.trace = { msg.stitch.from, msg.room }
		end
	end
	if op == "Lane" then
		info.Lane = msg.active
	end
	if op == "View" then
		local aim = msg.focus - msg.pose.Position
		assert(aim.Magnitude > 0.01 and aim.Unit:Dot(msg.pose.LookVector) > 0.999)
	end
	if op == "Stay" then
		info.Stay = true
	end
	if op == "Fade" then
		local remote = game.ReplicatedStorage.Remotes.DreamIntent.OnServerEvent
		for _, fake in { 0 / 0, -1, math.huge, ticket + 0.5, ticket - 1, false, {}, tostring(ticket) } do
			remote:Fire(p, "Ready", fake)
		end
		if not info.wrong then
			remote:Fire(p, "Ready", ticket)
		end
	end
end
r.implementMethod("RemoteEvent", "FireClient", function(remote, p, ...)
	receive(p, ...)
end)
r.implementMethod("RemoteEvent", "FireAllClients", function(remote, ...)
	for _, p in people do
		receive(p, ...)
	end
end)
local cfg = req(S.Config)
cfg.DREAM.mapId = tonumber(args[1]) or 2
cfg.DREAM.variant = tonumber(args[2]) or 0
local pictures = args[3] == "photos"
local layout = req(S.dream.Map).generateMap(cfg.DREAM.mapId)
local hall = if layout.routes.Field.line.room == "Hall" then "line" else "stairs"
local pool = if hall == "line" then "stairs" else "line"
-- El álbum anterior sigue teniendo pruebas propias, aislado del inicio de Cinco minutos más.
req(game.ServerScriptService.Game.dream.DreamServer).DreamServer:start(#people)
game.Workspace:SetAttribute("Mode","dream")
assert(game.Workspace:GetAttribute("Mode") == "dream" and not game.Workspace:FindFirstChild("Bundles"))
for _, p in people do
	assert(status[p].Here == "Field")
end
local world = game.Workspace.Dream
assert(#world.Bedroom.Lookout.Dreamers:GetChildren() == #people)
local intent = game.ReplicatedStorage.Remotes.DreamIntent.OnServerEvent
local tick = game:GetService("RunService").Heartbeat
local function walk(p, cf)
	p.Character.PrimaryPart.CFrame = cf
	p.Character.PrimaryPart.Position = cf.Position
	task.wait(1)
end
local function cross(p, port, to)
	local scene = world[status[p].Here]
	local gate = scene:FindFirstChild(port, true)
	assert(gate, port)
	walk(p, gate.Passage.CFrame * r.CFrame.new(0, -1.5, -1.89))
	tick:Fire(0.1)
	assert(status[p].Here == to, p.Name .. " esperaba " .. to .. " en vez de " .. status[p].Here)
	assert(not p.Character.PrimaryPart.Anchored)
end
local function action(p, name, fake)
	local scene = world[status[p].Here]
	for _, prompt in scene:GetDescendants() do
		if prompt:IsA("ProximityPrompt") and prompt.Parent.Name == name then
			if not fake then
				walk(p, prompt.Parent.CFrame * r.CFrame.new(0, 1, 2))
			end
			prompt.Triggered:Fire(p)
			return
		end
	end
	error(name .. " sin prompt en " .. scene.Name)
end
local function photo(p)
	task.wait(1)
	intent:Fire(p, "Photo")
	assert(status[p].Here == "Bedroom")
end
local function back(p)
	cross(p, "home", "Field")
end
for _, p in people do
	intent:Fire(p, "Sync")
end
local play = { action = action, walk = walk, photo = photo, back = back, cross = cross }
if solo then
	return require("./chapter-solo")(rt, a, status[a], layout, play)
elseif friends then
	return require("./chapter-friends")(rt, people, status, hall, play)
end
assert(status[a].Album.count == 0)
assert(a.Character.PrimaryPart.CollisionGroup == "Dreamers")
-- La copia solo funciona en la cuerda, para fotos reveladas por el grupo.
local rack = world.Field:GetAttribute("PrintGate")
assert(world.Field.StairClock.Hour and world.Field.StairClock.Minute)
assert((rack.Position - world.Field.Camera.Contact.CFrame.Position).Magnitude > cfg.DREAM.printReach)
local function atRack(p)
	task.wait(1)
	walk(p, rack * r.CFrame.new(0, -0.5, 3))
end
local startB = b.Character.PrimaryPart.CFrame
atRack(b)
for _, fake in { "Field", "Bedroom", "Beach", "PrintHall", "unknown", {}, false, 0 / 0, math.huge } do
	intent:Fire(b, "Negative", fake)
	assert(not status[b].Fade and status[b].Here == "Field")
end
walk(b, startB)
-- La nota se puede leer sin dar un paso. El resto sigue requiriendo acercarse.
local start = a.Character.PrimaryPart.Position
action(a, "Table", true)
assert(status[a].Line == "Note" and start == a.Character.PrimaryPart.Position)
task.wait(0.4)
action(a, "EnterHouse", true)
assert(not status[a].Finale)
intent:Fire(a, "Photo")
assert(status[a].Here == "Field")
action(a, "Contact", true)
assert(not status[a].View)
action(a, "Contact")
assert(status[a].Line == "Contact" and status[a].View == "Contact" and not status[b].View)
assert(not next(status[b].Album.flags))
-- El servidor no acepta un premio, una nota ni un destino enviados por el cliente.
local timing = req(S.dream.Vigil)
local v = cfg.VIGIL
for _, op in { "Feather", "Song", "Petal", "Key" } do
	intent:Fire(b, op, 1)
end
local function trial(repeated)
	local function march(d, x)
		local root = b.Character.PrimaryPart
		root.CFrame = timing.lane * r.CFrame.new(x or 0, 2.5, -d)
		root.Position = root.CFrame.Position
		task.wait(0.125)
		tick:Fire(0.125)
	end
	task.wait(1)
	march(v.distance)
	assert((status[b].Album.flags.Feather == true) == repeated)
	local function waitFor(wanted, d)
		for _ = 1, 58 do
			march(d)
			-- Para probar dos pasos bajo la mirada hace falta más de un cuarto
			-- de segundo de la fase, incluso tras usar el visor de la mesa.
			local now = game.Workspace:GetServerTimeNow()
			if timing.phase(now) == wanted and timing.phase(now + 0.375) == wanted then
				return
			end
		end
		error("El Vigía no cambia de fase")
	end
	waitFor("Walk", 0)
	assert(status[b].Lane)
	march(2)
	march(4, v.halfWidth + 0.3)
	assert(status[b].Lane == false and status[b].Line == "LostLane")
	waitFor("Watch", 0)
	march(1)
	march(3)
	assert(status[b].Line == "Caught" and status[a].Line ~= "Caught")
	assert((timing.lane:PointToObjectSpace(b.Character.PrimaryPart.Position)).Z == 0)
	task.wait(1)
	waitFor("Walk", 0)
	local dist = 0
	for _ = 1, 160 do
		if timing.phase(game.Workspace:GetServerTimeNow() + 0.125) == "Walk" then
			dist += 2
		end
		march(dist)
		if status[b].Lane == false then
			break
		end
	end
	assert(status[a].Album.flags.Feather and status[b].Album.flags.Feather)
	assert(not status[b].Lane and status[b].Line == (if repeated then "FeatherEcho" else "Feather"))
	action(a, "Contact")
	assert(status[a].Line == "ContactDone" and world.Field.Camera:FindFirstChild("Feather", true))
end
if not pictures then
	trial(false)
	trial(true)
end
local function snap(p)
	if not pictures then
		return
	end
	local id = "Print" .. status[p].Here
	local other = if p == a then b else a
	local before = status[other].View
	action(p, id)
	assert(status[a].Album.flags[id] and status[b].Album.flags[id] and status[p].View == id)
	assert(status[other].Album.credits[id] == p.Name)
	assert(status[other].View == before)
	-- Repetir una foto no concede una segunda señal.
	local count = status[p].Album.count
	action(p, id)
	assert(status[p].Album.count == count and status[other].View == before)
end
walk(b, r.CFrame.new(0, 5, -121))
tick:Fire(0.12)
assert(status[b].Line == "Fence")
status[b].wrong = true
cross(b, "stairs", "Field")
assert(status[b].Stay and #status[a].Album.links == 0)
walk(b, r.CFrame.new(0, 3, 8))
tick:Fire(0.12)
status[b].wrong = false
cross(a, hall, "Hall")
action(a, "Lift", true)
assert(not status[b].Album.flags.Lift)
action(a, "Lift")
action(a, "HallCorner")
snap(a)
cross(b, pool, "Pool")
action(b, "Board")
action(b, "PoolCorner")
snap(b)
assert(status[a].Album.flags.PoolCorner and status[b].Album.flags.HallCorner)
-- La foto se comparte. Cruzarla solo mueve a quien la abre.
photo(a)
assert(status[b].Here == "Pool")
assert(status[a].Company.Pool[1] == b.Name and status[b].Company.Bedroom[1] == a.Name)
back(a)
action(a, "Table")
assert(status[b].Album.count == 1)
local first = status[b].Album.credits
assert(first.Foto == a.Name and first.HallCorner == a.Name and first.PoolCorner == b.Name)
action(a, "Table")
assert(status[a].Line == "More")
walk(a, r.CFrame.new(3, -28, 126))
tick:Fire(0.13)
assert(status[a].Here == "Field" and status[a].Line == "Fell")
local old = a.Character
old.Humanoid.Health = 0
old.Humanoid.Died:Fire()
task.wait(2.1)
assert(a.Character ~= old and status[a].Here == "Field")
assert(status[b].Album.count == 1)
-- Repartirse las otras seis pistas y volver por una ruta válida de esta semilla.
local function visit(p, target)
	local current = status[p].Here
	local queue = { { current, "" } }
	local seen = { [current] = true }
	for _, item in queue do
		if item[1] == target then
			for name in item[2]:gmatch("%a+") do
				cross(p, name, layout.routes[status[p].Here][name].room)
			end
			return
		end
		for port, step in layout.routes[item[1]] do
			if not seen[step.room] then
				seen[step.room] = true
				table.insert(queue, { step.room, item[2] .. " " .. port })
			end
		end
	end
	error("Sin ruta a " .. target)
end
for i, route in
	{
		{ "School", "Skip", "Diario" },
		{ "Park", "Swing", "Reloj" },
		{ "Gallery", "Reflection", "Anillo" },
		{ "Party", "Chair", "Caja" },
		{ "Station", "Shadow", "Medalla" },
		{ "Beach", "Beacon", "Brujula" },
	}
do
	local p = if i % 2 == 0 then a else b
	visit(p, route[1])
	if pictures and route[1] == "Beach" then
		-- B empieza a contestar mientras A está a una foto de ganar el pétalo.
		visit(b, "Park")
		action(b, "Song")
		task.wait(5)
		action(b, "Petal" .. status[b].Song[1])
		assert(status[b].Key == status[b].Song[1] and not status[b].Album.flags.Petal)
	end
	snap(p)
	if pictures and route[1] == "Beach" then
		assert(status[b].Album.flags.Petal)
		for index = 2, #status[b].Song do
			action(b, "Petal" .. status[b].Song[index])
		end
		assert(status[b].Line == "PetalEcho")
	end
	if route[1] == "Park" and not pictures then
		action(p, "Song", true)
		assert(not status[p].Song)
		action(p, "Petal2")
		assert(status[p].Line == "Repeat")
		action(p, "Song")
		local melody = assert(status[p].Song)
		assert(not status[b].Song and #melody == v.melodySize)
		action(p, "Petal" .. melody[1])
		assert(status[p].Line == "Wait")
		task.wait(5)
		action(p, "Petal" .. (1 + melody[1] % 3))
		assert(status[p].Line == "Wrong" and not status[b].Album.flags.Petal)
		action(p, "Song")
		task.wait(5)
		for i, n in melody do
			assert(n == status[p].Song[i])
			action(p, "Petal" .. n)
			if i < #melody then
				assert(status[p].Key == n and not status[b].Album.flags.Petal)
			end
		end
		assert(status[b].Album.flags.Petal and status[p].Album.flags.Petal)
	end
	if route[1] == "School" then
		for _, piece in world.School:GetDescendants() do
			if piece.Name == "Square" and not piece:GetAttribute("Hop") then
				p.Character.Humanoid.FloorMaterial = r.Enum.Material.Wood
				walk(p, piece.CFrame * r.CFrame.new(0, 2.44, 0))
				tick:Fire(0.12)
			end
		end
	elseif route[1] == "Gallery" then
		local sole = world.Gallery:FindFirstChild("Sole", true)
		p.Character.Humanoid.FloorMaterial = r.Enum.Material.Marble
		walk(p, sole.CFrame * r.CFrame.new(0, 2.42, 0))
		tick:Fire(0.12)
		assert(not status[a].Album.flags.Reflection)
		walk(p, sole.CFrame * r.CFrame.new(0, 2.42, 2))
		tick:Fire(0.12)
		assert(not status[a].Album.flags.Reflection)
		task.wait(1.5)
		tick:Fire(0.12)
		assert(status[a].Album.flags.Reflection)
	else
		action(p, route[2])
	end
	if route[1] == "Station" then
		local n = assert(req(S.dream.Search).ticket(status[p].Album.flags))
		assert(status[p].Line == "Ticket" .. n and status[a].Line ~= status[p].Line)
		action(p, "Case" .. n, true)
		assert(not status[p].Album.flags.Shadow)
		action(p, "Case" .. (n % 3 + 1))
		assert(status[p].Line == "Mismatch" .. n and not status[a].Album.flags.Shadow)
		action(p, "Case" .. n)
		assert(status[a].Album.flags.Shadow and status[b].Album.flags.Shadow)
	elseif route[1] == "Beach" then
		assert(status[a].Album.flags.Lit and not status[a].Album.flags.Beacon)
		assert(status[a].Line == "Lit" and status[b].Line ~= "Lit")
		local beam = world.Beach:FindFirstChild("Beam", true)
		local cf = beam:GetAttribute("RoomFrame")
		local target = cf:PointToObjectSpace(beam:GetAttribute("Target"))
		local function step(n)
			local point = req(S.dream.Search).litSand(target, n)
			walk(p, cf * r.CFrame.new(point) * r.CFrame.new(0, 2.43, 0))
			tick:Fire(0.1)
		end
		p.Character.Humanoid.FloorMaterial = r.Enum.Material.Sand
		step(1)
		assert(not status[a].Album.flags.Surf)
		step(0)
		assert(status[a].Album.flags.Surf and not status[a].Album.flags.Beacon)
		step(1)
		assert(status[a].Album.flags.Beacon and status[b].Album.flags.Beacon)
	end
	action(p, route[3])
	assert(status[a].Album.credits[route[3]] == p.Name)
	assert(status[a].Album.found[route[3]] and status[b].Album.found[route[3]], route[3])
end
assert(status[a].Album.flags.Feather and status[b].Album.flags.Petal)
assert(world.Field.Camera:FindFirstChild("Feather", true) and world.Field.Camera:FindFirstChild("Petal", true))
if pictures then
	assert(not status[a].Song and status[b].Song)
	assert(req(S.dream.Album).developed(status[b].Album.flags))
	-- Quien llega al final recibe el progreso y puede tocar la canción completa.
	local guest = part("Player", "C", players)
	guest.UserId = 3
	status[guest] = {}
	table.insert(people, guest)
	players.PlayerAdded:Fire(guest)
	intent:Fire(guest, "Sync")
	local before = status[b].Album.count
	assert(status[guest].Album.flags.Petal and status[guest].Album.flags.Feather)
	assert(status[guest].Company.Field[1] == guest.Name and status[guest].Company.Park[1] == b.Name)
	local credits = status[guest].Album.credits
	assert(credits.Petal == a.Name and credits.PrintBeach == a.Name and credits.PrintPool == b.Name)
	assert(credits.Foto == first.Foto and credits.Feather == b.Name)
	-- Ni la distancia ni una confirmación perdida permiten saltar al destino.
	task.wait(1)
	intent:Fire(guest, "Negative", "Park")
	assert(status[guest].Here == "Field" and not status[guest].Fade)
	atRack(guest)
	status[guest].wrong = true
	intent:Fire(guest, "Negative", "Park")
	assert(status[guest].Stay and status[guest].Here == "Field" and not guest.Character.PrimaryPart.Anchored)
	status[guest].wrong = nil
	local crossed = #status[guest].Album.links
	atRack(guest)
	intent:Fire(guest, "Negative", "Park")
	assert(status[guest].Here == "Park" and status[b].Here == "Park")
	assert(table.find(status[a].Company.Park, guest.Name) and not status[b].Company.Field)
	assert(table.find(status[guest].Company.Park, b.Name) and #status[guest].Company.Park == 2)
	local delta = guest.Character.PrimaryPart.Position - world.Park:FindFirstChild("Song", true).CFrame.Position
	assert(delta.Magnitude < 13, delta.Magnitude)
	task.wait(1)
	intent:Fire(guest, "Negative", "Hall")
	assert(status[guest].Here == "Park" and #status[guest].Album.links == crossed)
	action(guest, "Song")
	task.wait(5)
	for _, n in assert(status[guest].Song) do
		action(guest, "Petal" .. n)
	end
	assert(status[guest].Line == "PetalEcho" and status[b].Album.count == before)
	players.PlayerRemoving:Fire(guest)
	assert(#status[a].Company.Park == 1 and status[a].Company.Park[1] == b.Name)
	table.remove(people)
	guest:Destroy()
end
-- La última entrega habilita la casa para cada jugador por separado.
visit(b, "Field")
action(b, "Table")
assert(status[a].Album.count == 7)
photo(a)
if pictures then
	local old = status[b].View
	action(a, "Ninth")
	assert(status[a].View == "Ninth" and status[b].View == old)
end
action(a, "Llave")
action(a, "Window")
assert(status[b].Here == "Field")
action(b, "Table")
assert(status[a].Album.count == 8 and not status[b].Finale)
assert(status[a].Album.delivered.Foto == 1 and status[b].Album.delivered.Llave == 8)
back(a)
action(a, "EnterHouse", true)
assert(not status[a].Finale)
walk(a, r.CFrame.new(0, 18, -183))
tick:Fire(0.1)
assert(status[a].Line == "House" and status[b].Line ~= "House")
action(a, "EnterHouse")
assert(status[a].Finale and not status[b].Finale)
intent:Fire(a, "Lobby")
assert(status[a].Line == "Studio" and a.Character.PrimaryPart.Anchored)
assert(not table.find(status[b].Company.Field or {}, a.Name))
task.wait(2)
intent:Fire(a, "Stay")
assert(status[a].Here == "Field" and not a.Character.PrimaryPart.Anchored)
players.PlayerRemoving:Fire(a)
table.remove(people, 1)
assert(#world.Bedroom.Lookout.Dreamers:GetChildren() == 1)
intent:Fire(b, "Sync")
assert(status[b].Album.count == 8)
action(b, "EnterHouse")
assert(status[b].Finale)
print(
	"Capítulo en pareja",
	cfg.DREAM.mapId,
	cfg.DREAM.variant,
	if pictures then "negativos" else "encuentros",
	"ocho entregas y dos finales independientes."
)
