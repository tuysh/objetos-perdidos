-- Prueba en el place compilado. Se mueven las raíces a mano y se leen las
-- articulaciones, los apoyos reales de PlayerAnimation y el centro de la vista.
local r = require("@lune/roblox")
local rt = require("../support/chapter-runtime")("game")
local game, req, services = rt.game, rt.req, rt.test.services
local scripts = game.StarterPlayer.StarterPlayerScripts
local common = scripts.Common.animation
local road = scripts.Game.road
local config = req(game.ReplicatedStorage.Game.Config).ROAD
local now = rt.test.overrides.os.clock
local v, cf, enum = r.Vector3, r.CFrame, r.Enum
local forward = v.new(0, 0, -1)
local across = v.new(1, 0, 0)

local function make(kind, name, parent)
	local obj = r.Instance.new(kind)
	obj.Name, obj.Parent = name, parent
	return obj
end

services.GuiService = { ReducedMotionEnabled = false }
services.VRService = { VREnabled = false }
r.implementMethod("Instance", "GetAttributeChangedSignal", rt.signal)
local ground = make("Part", "Road", game.Workspace)
r.implementMethod("Workspace", "Raycast", function()
	return { Instance = ground, Material = enum.Material.Asphalt }
end)
local player = make("Player", "Walker", game.Players)
game.Players.LocalPlayer = player
local camera = make("Camera", "Eyes", game.Workspace)
camera.CameraType = enum.CameraType.Scriptable
camera.CameraSubject = ground
camera.FieldOfView = 74
camera.CFrame = cf.Angles(-.1, .8, 0)
game.Workspace.CurrentCamera = camera
local look = camera.CFrame
local eyes = req(road.FirstPerson).FirstPerson.new()
local animation = req(common.PlayerAnimation).PlayerAnimation
local hits = 0
req(common.RigAnimation).setStepPlayer(function(root, hit, _, volume, isLocal)
	assert(hit.Instance == ground and volume > 0)
	if isLocal then
		assert(root.Parent == player.Character)
		hits += 1
	end
end)

local function character(r6, neutral, remote)
	local model = make("Model", "Avatar", game.Workspace)
	local hp = make("Humanoid", "Humanoid", model)
	hp.Health, hp.HipHeight, hp.Sit = 100, 2, false
	hp.FloorMaterial = enum.Material.Asphalt
	hp.RigType = if r6 then enum.HumanoidRigType.R6 else enum.HumanoidRigType.R15
	hp.CameraOffset = neutral
	local root = make("Part", "HumanoidRootPart", model)
	root.Size, root.Anchored = v.new(2, 2, 1), false
	root.CFrame, root.Position = cf.identity, v.zero
	if not remote then player.Character = model end
	local left = make("Motor6D", if r6 then "Left Hip" else "LeftHip", root)
	local right = make("Motor6D", if r6 then "Right Hip" else "RightHip", root)
	local knee = make("Motor6D", "LeftKnee", root)
	local shoulder = make("Motor6D", if r6 then "Left Shoulder" else "LeftShoulder", root)
	local anim = animation.new(model, root, hp, not remote)
	local function tick(dt, pos, phase, fixed)
		rt.task.wait(dt)
		root.CFrame, root.Position = cf.new(pos), pos
		anim:update(now(), 0, 120)
		if not remote then eyes:follow(camera, root, phase or "walk", fixed or false) end
		assert(camera.CFrame == look and camera.FieldOfView == 74)
		return hp.CameraOffset - neutral
	end
	return tick, root, hp, left, right, knee, shoulder
end

-- El animador existe antes de recibir el modo. Se activa con el capítulo.
local initial, _, initialHp = character(false, v.zero)
eyes:start()
initial(1/60, v.zero)
assert(camera.CameraSubject == initialHp and camera.CameraType == enum.CameraType.Custom)
local base = v.new(1/32, 1/16, -1/64)
for _, rate in {30, 60, 120} do
	for _, run in {false, true} do
		local tick, root, hp, left, right, knee, arm = character(false, base)
		local speed = if run then config.run else config.walk
		local phase = if run then "run" else "walk"
		local dt = 1/rate
		local peak, minY, side = 0, 0, 0
		local raised, swung = false, false
		hits = 0
		tick(dt, v.zero, phase)
		for i = 1, rate*10 do
			local prior = hits
			local offset = tick(dt, forward * (i * dt * speed), phase)
			assert(offset.Magnitude <= (if run then .207 else .105) and camera.CameraSubject == hp)
			if hits > prior then assert(offset.Y < -.024, "El apoyo debe coincidir con el descenso") end
			peak, minY = math.max(peak, offset.Y), math.min(minY, offset.Y)
			side = math.max(side, math.abs(offset.X))
			raised = raised or knee.Transform.LookVector.Y < -.5
			swung = swung or (left.Transform.LookVector.Y > .35 and right.Transform.LookVector.Y < -.3
				and arm.Transform.LookVector.Y < -.2)
		end
		assert(raised and swung and side>.05)
		assert(peak>(if run then .13 else .04) and minY<-.04)
		assert(hits==(if run then 38 else 22), tostring(hits))
		print(string.format("%s · %d FPS · %d apoyos en 10 s · altura de %.3f a %.3f studs",phase,rate,hits,minY,peak))
		local before = hits
		for i=1,rate do tick(dt,root.Position,phase) end
		assert(hits==before and hp.CameraOffset==base, "Sin desplazamiento debe volver al centro")
	end
end

-- La cámara se dibuja cuatro veces por cada actualización de posición.
for _,speed in {config.walk,config.run} do
	local tick = character(false, v.zero)
	tick(1/120,v.zero)
	hits = 0
	local height, jump, last = 0, 0, v.zero
	for i=1,1200 do
		local offset = tick(1/120,forward*(math.floor(i/4)*speed/30))
		height = math.max(height, offset.Y)
		if i > 120 then jump = math.max(jump, (offset - last).Magnitude) end
		last = offset
	end
	assert(hits==(if speed==config.walk then 22 else 38))
	assert(height>(if speed==config.walk then .04 else .13))
	assert(jump < (if speed==config.walk then .007 else .034))
	print(string.format("Muestreo a 30 Hz y cámara a 120 Hz · salto máximo a %d studs/s de %.5f studs",speed,jump))
end

-- Cambio de avatar, movimiento lateral y marcha atrás en ambos esqueletos.
for _, r6 in {true,false} do
	local tick,root,hp,left,right = character(r6,v.zero)
	player.CameraMode = enum.CameraMode.Classic
	camera.CameraSubject = ground
	tick(1/60,v.zero)
	assert(player.CameraMode==enum.CameraMode.LockFirstPerson and camera.CameraSubject==hp)
	for i=1,13 do tick(1/60,across*(i/6),"room") end
	local a,b = left.Transform, right.Transform
	if r6 then
		assert(a.LookVector.Y>.3 and b.LookVector.Y>.3)
	else
		assert(a.RightVector.Y>.3 and b.RightVector.Y<-.3)
	end
	for i=1,40 do tick(1/60,root.Position) end
	for i=1,27 do tick(1/60,root.Position-forward/6) end
	if r6 then
		assert(left.Transform.RightVector.Y<-.3)
	else
		assert(left.Transform.LookVector.Y>.3)
	end
end

local tick, root, hp = character(false,base)
tick(1/60,v.zero)
for i=1,40 do tick(1/60,forward*i/6) end
assert(hp.CameraOffset~=base)
local other = character(false, v.zero, true)
other(1/60,v.zero)
other(1/60,across*.12)
eyes:follow(camera,root,"walk",false)
assert(hp.CameraOffset~=base, "Un compañero no controla la vista local")
services.GuiService.ReducedMotionEnabled = true
local before = hits
for i=1,60 do assert(tick(1/60,root.Position+forward/6).Magnitude==0) end
assert(hits>before, "Reducir el movimiento conserva los pasos")
services.GuiService.ReducedMotionEnabled = false
services.VRService.VREnabled = true
assert(tick(1/60,root.Position+forward/6).Magnitude==0)
services.VRService.VREnabled = false
camera.CameraType = enum.CameraType.Scriptable
assert(tick(1/60,root.Position+forward/6,"walk",true).Magnitude==0)
assert(camera.CameraType==enum.CameraType.Scriptable)
for _, phase in {"climb","warning","bench","bed","pause","done"} do
	assert(tick(1/60,root.Position+forward/6,phase).Magnitude==0)
end
before=hits
assert(tick(1/60,root.Position+forward*100).Magnitude==0)
root.Anchored = true
for i=1,30 do assert(tick(1/60,root.Position+forward/4).Magnitude==0) end
root.Anchored = false
hp.FloorMaterial = enum.Material.Air
for i=1,10 do assert(tick(1/60,root.Position+forward/4).Magnitude==0) end
hp.FloorMaterial = enum.Material.Asphalt
hp.Sit = true
for i=1,30 do assert(tick(1/60,root.Position+forward/4).Magnitude==0) end
assert(hits==before)
hp.Sit = false
for i=1,20 do tick(1/60,root.Position+forward/6) end
assert(hp.CameraOffset~=base)
local spawn,spawnRoot,spawnHp = character(true,v.zero)
eyes:follow(camera,spawnRoot,"walk",false)
assert(hp.CameraOffset==base and camera.CameraSubject==spawnHp and spawnHp.CameraOffset==v.zero)
spawn(1/60,v.zero)
for i=1,30 do spawn(1/60,across*i/6) end
assert(spawnHp.CameraOffset~=v.zero)
spawnHp.Health = 0
assert(spawn(1/60,spawnRoot.Position).Magnitude==0)
print("Primera persona · R6 y R15, laterales, retroceso, pausa, reposo, traslado, caída, realidad virtual, movimiento reducido y reaparición.")
