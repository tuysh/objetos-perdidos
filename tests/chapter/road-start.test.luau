-- El atajo se elige en edición. La partida arranca con el mismo Traveler y los mismos controles.
local r = require("@lune/roblox")
local fs = require("@lune/fs")
local luau = require("@lune/luau")
local open = require("../support/chapter-runtime")
local scriptText = fs.readFile("tools/probar-final.luau")
local received, progress, cue = {}, {}, {}
local attempts, failures = {}, {}
r.implementMethod("RunService", "IsRunning", function() return false end)
r.implementMethod("PhysicsService", "IsCollisionGroupRegistered", function() return true end)
r.implementMethod("PhysicsService", "CollisionGroupSetCollidable", function() end)
r.implementMethod("Players", "GetPlayers", function(players) return players:GetChildren() end)
r.implementMethod("Player", "LoadCharacterAsync", function(player)
	attempts[player] = (attempts[player] or 0) + 1
	if (failures[player] or 0) > 0 then
		failures[player] -= 1
		error("Fallo de carga simulado")
	end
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
	if remote.Name == "RoadUpdate" then
		received[p],progress[p],cue[p] = msg.self,msg.shared,msg.effect
	end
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
		local function selectStart(value)
			local text = scriptText:gsub('local inicio = "pradera"', "local inicio = " .. value)
			luau.load(text, { environment = { game = game, require = req } })()
		end
		if mode=="desconocido" then
			selectStart('"carro"')
			local ok, err = pcall(selectStart, '"desconocido"')
			assert(not ok and tostring(err):find("escena") and state.readWorld("StudioInicio")=="carro")
			-- Un valor antiguo en el archivo también debe ser seguro sin el selector.
			state.writeWorld("StudioInicio", mode)
		elseif mode==nil then
			selectStart('"mirador"')
			selectStart("nil")
		else
			selectStart('"' .. mode .. '"')
		end
		assert(state.readWorld("StudioInicio") == mode and state.readWorld("StudioMode") == "dream")
	end
	local p = r.Instance.new("Player")
	p.Name = "Test"
	p.UserId = 42
	p.Parent = game.Players
	if cp == 12 then failures[p] = 1 end
	req(game.ServerScriptService.Game.road.RoadServer).RoadServer:start()
	local intent = game.ReplicatedStorage.Remotes.RoadIntent.OnServerEvent
	intent:Fire(p, "ready")
	if cp == 12 then
		assert(not received[p])
		game.Players.PlayerAdded:Fire(p)
		rt.task.wait(2.1)
		assert(attempts[p] == 2 and received[p], "La señal llegó mientras se cargaba el personaje")
	end
	local s = assert(received[p])
	assert(s.cp == cp)
	local root = p.Character.PrimaryPart
	local world = game.Workspace.CincoMinutos
	if cp == -1 then
		assert(world.Room0 and s.phase == "bed" and s.introAt and not progress[p].engine)
		assert(not world:FindFirstChild("First") and world.Rest.Barrier.Closed)
		return
	end
	assert(not world:FindFirstChild("Room0") and not s.introAt)
	local group=progress[p]
	assert(group.rally==math.min(cp,6))
	assert(group.engine==(mode~="carro") and s.entered==group.engine)
	assert((group.restored.Sun==true)==group.engine)
	assert(group.route==(cp>=2) and (world.Road:FindFirstChild("Fork")~=nil)==group.route)
	assert(group.stamp==(cp>=3) and (world.Rest.Office:FindFirstChild("Stamp")~=nil)==group.stamp)
	assert((world.Rest.Barrier:FindFirstChild("Closed")==nil)==group.stamp)
	assert((group.restored.First==true)==(cp>=6) and (group.restored.Second==true)==(cp>=6))
	if cp>=6 then assert(world.First.Asphalt.CanCollide and world.Second.Asphalt.CanCollide) end
	if cp == 0 then
		local op=if mode=="carro" then "engine" else "sit"
		local actions=req(shared.road.Journey).options(root.Position,s,group)
		assert(actions[1]==op,mode.." fuera de alcance")
		rt.task.wait(.32)
		intent:Fire(p,op)
		assert(received[p].phase==(if mode=="carro" then "car" else "bench"))
	elseif cp==6 then
		assert(s.phase=="warning" and cue[p]=="warning" and root.Anchored)
		rt.task.wait(req(shared.Config).ROAD.warning+.01)
		run.Heartbeat:Fire(.1)
		assert(received[p].phase=="run" and not root.Anchored)
	elseif cp<=4 then
		assert(s.phase=="walk" and not root.Anchored)
		assert((root.Position-req(shared.road.Route).checkpoints[cp+1]).Magnitude<4)
		if cp==2 then assert(cue[p]=="ring" and not group.restored.Boat) end
		if cp==3 then assert(not group.restored.Mirror) end
		if cp==4 then assert(not world:FindFirstChild("First")) end
	elseif cp == 8 then
		assert(s.phase == "pause" and root.Anchored)
		-- El cliente ya recibió la primera actualización. No repetirá «ready».
		received[p] = nil
		failures[p] = 2
		p.Character.Humanoid.Health = 0
		p.Character.Humanoid.Died:Fire()
		rt.task.wait(6.1)
		assert(attempts[p] == 4 and p.Character.PrimaryPart ~= root)
		assert(received[p] and received[p].phase == "pause", "Se perdió el inicio al reintentar la carga")
		intent:Fire(p, "resume")
		assert(received[p].phase == "climb" and received[p].cp == 8)
		-- Una salida y regreso durante la espera invalida el reintento del personaje anterior.
		p.Character.Humanoid.Health = 0
		p.Character.Humanoid.Died:Fire()
		game.Players.PlayerRemoving:Fire(p)
		received[p] = nil
		game.Players.PlayerAdded:Fire(p)
		local newAvatar = p.Character
		rt.task.wait(3)
		assert(attempts[p] == 5 and p.Character == newAvatar and not received[p])
		intent:Fire(p, "ready")
		assert(received[p].phase == "pause" and received[p].cp == 8)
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
		if cp == 10 then
			root.Position = hills.hill(3,84,3/hills.metre)
			run.Heartbeat:Fire(.1)
			assert(received[p].cp==11 and received[p].phase=="walk")
		end
		if cp == 12 then
			root.Position = hills.rim + r.Vector3.new(0, 3, 0)
			run.Heartbeat:Fire(.1)
			assert(received[p].phase == "overlook")
		end
	end
end
check("carro", 0, false)
check("parada", 0, false)
check("mesa", 2, false)
check("espejo", 3, false)
check("puente", 4, false)
check("carrera", 6, false)
check("pradera", 10, false)
check("mirador", 12, false)
check("escalera", 7, false)
check("rotura", 8, false)
check("mirador", -1, true)
check("desconocido", -1, false)
check(nil, -1, false)
