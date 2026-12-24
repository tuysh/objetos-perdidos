-- Las seis plazas del vestíbulo entran a la vez. Las mismas llegadas tienen
-- que servir al reunirse de nuevo o cuando alguien abandona el grupo.
local r = require("@lune/roblox")
return function(rt, people, state, hall, play)
	local game, req, task = rt.game, rt.req, rt.task
	local world = game.Workspace.Dream
	local config = req(game.ReplicatedStorage.Game.Config).DREAM
	local intent = game.ReplicatedStorage.Remotes.DreamIntent.OnServerEvent
	local a, b, c, d, e, f = table.unpack(people)
	local function gathered(room)
		for i, player in people do
			assert(state[player].Here == room)
			local crowd = state[player].Company[room]
			assert(#crowd == #people and table.find(crowd, player.Name))
			local root = player.Character.PrimaryPart
			assert(not root.Anchored and root.CollisionGroup == "Dreamers")
			for j = 1, i - 1 do
				local delta = root.Position - people[j].Character.PrimaryPart.Position
				assert(delta.Magnitude > config.arrivalGap - 0.01, room .. "/" .. player.Name .. "/" .. people[j].Name)
			end
		end
	end
	gathered("Field")
	local gate = assert(world.Field:FindFirstChild(hall, true)).Passage
	for _, p in people do
		local before = p.Character.PrimaryPart.Position
		assert((world.Field.Table.CFrame.Position - before).Magnitude <= 8)
		play.action(p, "Table", true)
		assert(state[p].Line == "Note" and before == p.Character.PrimaryPart.Position)
		play.walk(p, gate.CFrame * r.CFrame.new(0, -1.5, -1.89))
	end
	game:GetService("RunService").Heartbeat:Fire(0.1)
	gathered("Hall")
	play.action(a, "Lift")
	play.action(a, "HallCorner")
	play.action(f, "PrintHall")
	play.cross(b, "cross", "Pool")
	assert(state[b].stitch == "Hall")
	play.action(b, "Board")
	play.action(b, "PoolCorner")
	play.cross(c, "cross", "Pool")
	assert(#state[f].Company.Pool == 2 and #state[e].Company.Hall == 4)
	play.cross(c, "cross", "Hall")
	assert(state[c].View == "Memory" and state[b].View ~= "Memory" and state[a].Album.flags.Memory)
	-- Los que esperan en el cuarto aparecen en Caminos sin dibujar una sala ficticia.
	local story = req(game.ReplicatedStorage.Game.story.Dream)
	for i, p in people do
		if i == 6 then
			local party = state[p].Company
			assert(#party.Bedroom == 5 and not state[p].Album.positions.Bedroom)
			assert(story.chartText(state[p].Album, party):find(story.places.Bedroom .. " · ", 1, true))
			assert(story.welcome(state[p].Album, #party.Bedroom) == story.album.invite)
		end
		play.photo(p)
	end
	gathered("Bedroom")
	for _, p in people do
		play.back(p)
	end
	gathered("Field")
	play.action(d, "Table", true)
	assert(state[e].Album.count == 1 and state[e].Album.credits.Foto == a.Name)
	for _, p in people do
		play.walk(p, world.Field:GetAttribute("PrintGate") * r.CFrame.new(0, 0, 3))
		intent:Fire(p, "Negative", "Hall")
	end
	gathered("Hall")
	game.Players.PlayerRemoving:Fire(f)
	table.remove(people)
	f:Destroy()
	gathered("Hall")
	assert(#world.Bedroom.Lookout.Dreamers:GetChildren() == 5 and state[a].Album.credits.PrintHall == "F")
	assert(state[a].Album.credits.HallCorner == a.Name and state[e].Album.credits.PoolCorner == b.Name)
	print("Seis amigos, seis plazas, una vuelta compartida y una firma tras la desconexión.")
end
