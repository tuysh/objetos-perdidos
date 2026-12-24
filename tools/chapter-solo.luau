-- Una sola persona recorre el plano, conserva las seis cosas en el bolsillo
-- hasta reunir la foto y vuelve por las ocho copias sin inventar enlaces.
local r = require("@lune/roblox")
return function(rt, p, state, layout, play)
	local game, req, task = rt.game, rt.req, rt.task
	local world = game.Workspace.Dream
	local intent = game.ReplicatedStorage.Remotes.DreamIntent.OnServerEvent
	local shared = game.ReplicatedStorage.Game
	local search = req(shared.dream.Search)
	local album = req(shared.dream.Album)
	local story = req(shared.story.Dream)
	local function act(id)
		play.action(p, id)
	end
	local function stand(cf, material)
		p.Character.Humanoid.FloorMaterial = material
		play.walk(p, cf * r.CFrame.new(0, 2.45, 0))
		game:GetService("RunService").Heartbeat:Fire(0.12)
	end
	local function through(port)
		play.cross(p, port, layout.routes[state.Here][port].room)
	end
	local function investigate(id)
		local clue, prize = table.unpack(album.DISCOVERY[id])
		if id == "School" then
			for _, part in world.School:GetDescendants() do
				if part.Name == "Square" and not part:GetAttribute("Hop") then
					stand(part.CFrame, r.Enum.Material.Wood)
				end
			end
		elseif id == "Gallery" then
			local sole = world.Gallery:FindFirstChild("Sole", true)
			stand(sole.CFrame, r.Enum.Material.Marble)
			task.wait(1.5)
			game:GetService("RunService").Heartbeat:Fire(0.12)
		else
			act(clue)
		end
		if id == "Station" then
			act("Case" .. assert(search.ticket(state.Album.flags)))
		elseif id == "Beach" then
			local beam = world.Beach:FindFirstChild("Beam", true)
			local cf = beam:GetAttribute("RoomFrame")
			local endPoint = cf:PointToObjectSpace(beam:GetAttribute("Target"))
			for _, i in { 0, 1 } do
				stand(cf * r.CFrame.new(search.litSand(endPoint, i)), r.Enum.Material.Sand)
			end
		end
		assert(state.Album.flags[clue], clue)
		act(prize)
		assert(story.discovered(id, state.Album), id)
	end
	act("Table")
	assert(state.Line == "Note")
	local order = {}
	for i, port in { "stairs", "far", "far", "far", "cross", "near", "near", "near" } do
		through(port)
		local id = state.Here
		table.insert(order, id)
		investigate(id)
		act("Print" .. id)
		assert(state.View == "Print" .. id and state.Album.count == 0)
		assert(album.developed(state.Album.flags) == (i == 8))
	end
	assert(not state.Song and not state.Lane and album.pendingCount(state.Album) == 6)
	assert(story.hint(state.Here, state.Album) == story.lines.Together)
	play.photo(p)
	act("Ninth")
	assert(state.View == "Ninth")
	play.back(p)
	assert(album.pendingCount(state.Album) == 7)
	act("Table")
	assert(state.Album.count == 7 and album.complete(state.Album.flags))
	local n = #state.Album.links
	for _, id in order do
		play.walk(p, world.Field:GetAttribute("PrintGate") * r.CFrame.new(0, 0, 3))
		intent:Fire(p, "Negative", id)
		assert(state.Here == id and not p.Character.PrimaryPart.Anchored, id)
		local camera = assert(world[id]:FindFirstChild("Print" .. id, true))
		assert((camera.CFrame.Position - p.Character.PrimaryPart.Position).Magnitude < 5, id)
		assert(state.Company[id][1] == p.Name and not state.Company.Field)
		play.photo(p)
		play.back(p)
		task.wait(1)
		intent:Fire(p, "Sync")
		assert(#state.Album.links == n and state.Album.count == 7)
	end
	-- Buscar la pantufla en el marco. Solo la ida deja una sombra. Volver
	-- desde la otra sala abre el recuerdo, incluso tras los ocho negativos.
	local origin, destination
	for _, id in order do
		local gate = world[id]:FindFirstChild("cross", true)
		if gate and gate:FindFirstChild("Slipper") then
			assert(gate.Passage:GetAttribute("Stitch"))
			origin = id
			destination = layout.routes[id].cross.room
			break
		end
	end
	assert(origin and destination and not state.Album.flags.Memory)
	if state.trace then
		origin, destination = table.unpack(state.trace)
	end
	play.walk(p, world.Field:GetAttribute("PrintGate") * r.CFrame.new(0, 0, 3))
	intent:Fire(p, "Negative", origin)
	assert(state.Here == origin and not state.stitch)
	through("cross")
	assert(state.stitch == origin and state.Here == destination and not state.Album.flags.Memory)
	through("cross")
	assert(state.Here == origin and not state.stitch and state.View == "Memory" and state.Album.flags.Memory)
	through("cross")
	assert(not state.stitch and state.Here == destination)
	play.photo(p)
	act("Llave")
	act("Window")
	play.back(p)
	act("Table")
	assert(state.Album.count == 8 and not state.Finale)
	act("EnterHouse")
	assert(state.Finale and p.Character.PrimaryPart.Anchored)
	intent:Fire(p, "Stay")
	assert(state.Here == "Field" and not p.Character.PrimaryPart.Anchored)
	print(
		"En solitario",
		layout.seed,
		"ocho negativos, novena foto, ocho viajes, recuerdo tras la costura y regreso desde la casa."
	)
end
