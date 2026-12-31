-- El atajo se elige en edición. La partida arranca con el mismo Traveler y los mismos controles.
local r = require("@lune/roblox")
local fs = require("@lune/fs")
local luau = require("@lune/luau")
local open = require("../support/chapter-runtime")
local scriptText = fs.readFile("tools/probar-final.luau")
local received = {}
r.implementMethod("RunService", "IsRunning", function() return false end)
r.implementMethod("PhysicsService", "IsCollisionGroupRegistered", function() return true end)
r.implementMethod("PhysicsService", "CollisionGroupSetCollidable", function() end)
r.implementMethod("Players", "GetPlayers", function(players) return players:GetChildren() end)
r.implementMethod("Player", "LoadCharacterAsync", function(player)
	local avatar = r.Instance.new("Model")
	avatar.Parent = player.Parent.Parent.Workspace
	local hp = r.Instance.new("Humanoid")
	hp.Health = 100
	hp.RigType = r.Enum.HumanoidRigType.R6
	hp.Sit = false
	hp.FloorMaterial = r.Enum.Material.Grass
	hp.Parent = avatar
	local root = r.Instance.new("Part")
	root.Name = "HumanoidRootPart"
	root.Parent = avatar
	avatar.PrimaryPart = root
	player.Character = avatar
end)
r.implementMethod("RemoteEvent", "FireClient", function(remote, p, msg)
	if remote.Name == "RoadUpdate" then received[p] = msg.self end
end)
local function check(mode, cp, live)
	local rt = open("game", live)
	local game, req = rt.game, rt.req
	local shared = game.ReplicatedStorage.Game
	local state = req(shared.WorldState)
	local run = game:GetService("RunService")
	if live then
		-- Incluso una copia de prueba publicada por descuido debe arrancar en el dormitorio.
		state.writeWorld("StudioInicio", mode)
	else
		local text = scriptText:gsub('local inicio = "pradera"', 'local inicio = "' .. mode .. '"')
		luau.load(text, { environment = { game = game, require = req } })()
		assert(state.readWorld("StudioInicio") == mode and state.readWorld("StudioMode") == "dream")
	end
	local p = r.Instance.new("Player")
	p.Name = "Test"
	p.UserId = 42
	p.Parent = game.Players
	req(game.ServerScriptService.Game.road.RoadServer).RoadServer:start()
	local intent = game.ReplicatedStorage.Remotes.RoadIntent.OnServerEvent
	intent:Fire(p, "ready")
	local s = assert(received[p])
	assert(s.cp == cp)
	local root = p.Character.PrimaryPart
	local world = game.Workspace.CincoMinutos
	if cp == -1 then
		assert(world.Room0 and s.phase == "bed" and s.introAt)
		return
	end
	assert(not world:FindFirstChild("Room0") and not s.introAt)
	if cp == 8 then
		assert(s.phase == "pause" and root.Anchored)
	elseif cp == 7 then
		run.Heartbeat:Fire(.1)
		assert(received[p].phase == "climb" and root.Anchored)
	else
		local hills = req(shared.road.Hills)
		local dest = if cp == 12 then hills.highField else req(shared.road.Route).checkpoints[11]
		if cp == 10 then
			assert(s.phase == "doubt" and root.Anchored)
			rt.task.wait(req(shared.Config).ROAD.doubt + .1)
			run.Heartbeat:Fire(.1)
		end
		assert(received[p].phase == "walk" and not root.Anchored and world.ElOtroLado.Relieve)
		assert((root.Position - dest).Magnitude < 4)
		if cp == 12 then
			root.Position = hills.rim + r.Vector3.new(0, 3, 0)
			run.Heartbeat:Fire(.1)
			assert(received[p].phase == "overlook")
		end
	end
end
check("pradera", 10, false)
check("mirador", 12, false)
check("escalera", 7, false)
check("rotura", 8, false)
check("mirador", -1, true)
check("desconocido", -1, false)
