-- Se prueba el cliente compilado. Lune sustituye la entrada, el reloj y la reproducción, sin dibujar píxeles.
local r = require("@lune/roblox")
local rt = require("../support/chapter-runtime")("game")
local test = rt.test
local game, req, task = rt.game, rt.req, rt.task
local common = game.StarterPlayer.StarterPlayerScripts.Common
local shared = game.ReplicatedStorage.Game
local client = game.StarterPlayer.StarterPlayerScripts.Game.road
local function part(class, name, parent)
	local value = r.Instance.new(class)
	value.Name = name
	value.Parent = parent
	return value
end
local player = part("Player", "Test", game.Players)
player.UserId = 42
local gui = part("PlayerGui", "PlayerGui", player)
game.Players.LocalPlayer = player
local avatar = part("Model", "Avatar", game.Workspace)
local hp = part("Humanoid", "Humanoid", avatar)
hp.WalkSpeed = 16
hp.CameraOffset = r.Vector3.zero
hp.Health = 100
hp.FloorMaterial = r.Enum.Material.Asphalt
hp.Sit = false
local root = part("Part", "HumanoidRootPart", avatar)
root.LocalTransparencyModifier = 0
root.Anchored = false
root.Position = r.Vector3.new(0, 3, 11)
avatar.PrimaryPart = root
player.Character = avatar
local camera = part("Camera", "TestCamera", game.Workspace)
camera.ViewportSize = r.Vector2.new(1280, 720)
camera.Focus = r.CFrame.new(4, 5, 6)
camera.FieldOfView = 75
camera.CameraSubject = root
game.Workspace.CurrentCamera = camera
local keys = r.Enum.KeyCode
test.services.GuiService = { GetPropertyChangedSignal = rt.signal, ReducedMotionEnabled = false }
test.services.VRService = { VREnabled = false }
test.services.GamepadService = { GetPropertyChangedSignal = rt.signal }
local inputMode='gamepad'
test.provide(common.Input, {
	isTenFoot = function()
		return false
	end,
	isGamepadCursorOn = function()
		return false
	end,
	inputMode = function()
		return inputMode
	end,
	glyphFor = function()
		return { text = "X" }
	end,
	InputModeChanged = {
		connect = function()
			return { disconnect = function() end }
		end,
	},
	rumble = function() end,
})
rt.events("UserInputService", { "InputBegan", "InputEnded", "InputChanged", "WindowFocusReleased" })
rt.events("Sound", { "Ended", "Loaded" })
rt.events("GuiButton", { "Activated", "MouseEnter", "MouseLeave", "MouseButton1Down", "MouseButton1Up" })
rt.events("GuiObject", { "InputBegan", "InputEnded", "SelectionGained", "SelectionLost" })
r.implementMethod("Players", "GetPlayers", function()
	return { player }
end)
r.implementMethod("UserInputService", "GetFocusedTextBox", function()
	return nil
end)
r.implementMethod("ContentProvider", "PreloadAsync", function() end)
r.implementMethod("Debris", "AddItem", function() end)
for _, method in { "Play", "Pause", "Resume", "Stop" } do
	r.implementMethod("Sound", method, function() end)
end
local colorChanges = {}
r.implementMethod("TweenService", "Create", function(_, obj, info, props)
	if obj:IsA("ColorCorrectionEffect") then table.insert(colorChanges, info.Time) end
	return {
		Play = function()
			for k, v in props do
				obj[k] = v
			end
		end,
		Cancel = function() end,
	}
end)
local changed = {}
r.implementMethod("Instance", "GetPropertyChangedSignal", function(inst, key)
	changed[inst] = changed[inst] or {}
	changed[inst][key] = changed[inst][key] or rt.signal()
	return changed[inst][key]
end)
local last
local route = req(shared.road.Route)
local journey = req(shared.road.Journey)
local art = req(shared.appearances.road.World)
local chapter=art.RoadWorld.new()
chapter:build().Parent=game.Workspace
art.bedroom(chapter.root, 0)
local msg={ self=journey.newPlayer(0), shared=journey.newShared() }
local function update(effect)
 msg.effect=effect
 game.ReplicatedStorage.Remotes.RoadUpdate.OnClientEvent:Fire(table.clone(msg))
 msg.self=table.clone(msg.self)
end
r.implementMethod("RemoteEvent","FireServer",function(_,op)
 last=op
 if op=="ready" then update() end
end)
local frame
r.implementMethod("RunService","BindToRenderStep",function(_,_,_,fn) frame=fn end)
local function render(dt)
 task.wait(dt or .1)
 frame()
end
local user=test.services.UserInputService
local function press(key,hold)
 local input={KeyCode=key}
 user.InputBegan:Fire(input,false)
 render(hold or .1)
 user.InputEnded:Fire(input)
end
-- Mismo orden que main.client. El animador arranca antes de conocer el destino.
rt.events("RunService",{"PreSimulation"})
r.implementMethod("Instance","GetAttributeChangedSignal",rt.signal)
hp.HipHeight=2
hp.RigType=r.Enum.HumanoidRigType.R15
root.Size=r.Vector3.new(2,2,1)
root.CFrame=r.CFrame.new(root.Position)
local knee=part("Motor6D","LeftKnee",root)
local ground=part("Part","WalkingSurface",game.Workspace)
r.implementMethod("Workspace","Raycast",function()
 return {Instance=ground,Material=hp.FloorMaterial}
end)
req(common.animation.Animator).startAnimator()
req(client.RoadClient).startRoad()
render()
assert(last=="ready" and player.CameraMode==r.Enum.CameraMode.LockFirstPerson)
local function fog(start,finish)
 assert(math.abs(game.Lighting.FogStart-start)<.001 and math.abs(game.Lighting.FogEnd-finish)<.001,
   tostring(game.Lighting.FogStart).." a "..tostring(game.Lighting.FogEnd))
end
fog(40,185)
local wall=chapter.root.Wall
local loam=wall.Bank.Loam
assert(wall.Wall.Transparency==1 and loam.Transparency==1 and loam.CanCollide)
assert(wall.Asphalt.Transparency==0 and wall.Asphalt.CanCollide)
-- Una malla y una proyección llegan mientras la pared queda detrás de la nube.
local late=part("MeshPart","Later",wall.Bank)
late.Transparency=.25
local shade=part("SurfaceGui","Shade",loam)
shade.Enabled=true
wall.DescendantAdded:Fire(late)
wall.DescendantAdded:Fire(shade)
assert(late.Transparency==1 and not shade.Enabled)
wall.DescendantRemoving:Fire(late)
assert(late.Transparency==.25)
wall.DescendantAdded:Fire(late)
assert(root.LocalTransparencyModifier==1)
local function single(kind)
 local result
 for _,obj in game.Lighting:GetChildren() do
  if obj:IsA(kind) then
   assert(not result,"Filtro duplicado "..kind)
   result=obj
  end
 end
 return assert(result,kind)
end
assert(gui.RoadFilm.DisplayOrder < gui.FiveMinutes.DisplayOrder)
assert(#gui.RoadFilm:GetChildren() == 2)
for _,edge in gui.RoadFilm:GetChildren() do
 assert(not edge.Active and not edge.Interactable and edge.BackgroundTransparency>.9)
 assert(edge:FindFirstChildOfClass("UIGradient").Transparency.Keypoints[3].Value==1)
end
local color=single("ColorCorrectionEffect")
local glow=single("BloomEffect")
local depth=single("DepthOfFieldEffect")
local rays=single("SunRaysEffect")
assert(#colorChanges==1 and colorChanges[1]==0)
assert(color.TintColor.R>color.TintColor.B and rays.Intensity==0)
assert(depth.NearIntensity==0 and depth.FarIntensity==0)
local framing=req(shared.road.Framing).framing
local function framed(shot)
 assert(camera.CameraType==r.Enum.CameraType.Scriptable)
 assert((camera.CFrame.Position-shot.origin).Magnitude<.001)
 assert(camera.CFrame.LookVector:Dot(shot.look)>.9999)
 if shot.vertical then
  assert(math.abs(camera.FieldOfView-shot.vertical)<.001)
  return
 end
 local tan=math.tan(math.rad(camera.FieldOfView/2))
 local aspect=camera.ViewportSize.X/camera.ViewportSize.Y
 assert(math.abs(tan*math.min(aspect,16/9)-math.tan(math.rad(shot.horizontal/2)))<.001)
end
framed(framing.clock)
camera.ViewportSize=r.Vector2.new(720,1280)
render()
framed(framing.clock)
camera.ViewportSize=r.Vector2.new(1280,720)
local hat=part("Part","Hat",avatar)
hat.LocalTransparencyModifier=0
avatar.DescendantAdded:Fire(hat)
assert(hat.LocalTransparencyModifier==1)
update("alarm")
render(.5)
press(keys.ButtonX)
assert(last=="alarm")
msg.self.quiet=true
update()
render()
press(keys.R)
assert(last=="stand")
player.CameraMode=r.Enum.CameraMode.Classic
msg.self.phase="room"
update()
render()
assert(camera.FieldOfView==75 and camera.CameraType==r.Enum.CameraType.Custom and root.LocalTransparencyModifier==0 and hat.LocalTransparencyModifier==0)
assert(player.CameraMode==r.Enum.CameraMode.LockFirstPerson and camera.CameraSubject==hp)
assert(#colorChanges==1)
update("sleep")
msg.self.phase="walk"
msg.self.cp=0
root.Position=route.point(-4.5,0,3.6)
update()
render(.2)
framed(framing.wake)
assert(colorChanges[2]>0 and glow.Intensity>0 and rays.Intensity>0)
assert(depth.NearIntensity==0 and depth.FarIntensity>0 and depth.FarIntensity<.1)
assert(depth.FocusDistance+depth.InFocusRadius>=120)
render(2.8)
assert(camera.CameraType==r.Enum.CameraType.Custom and camera.FieldOfView==75)
-- Cincuenta studs a pie. Se observa la petición de sonido después de que
-- RoadClient y Footsteps han escogido la suela y la capa del material.
do
 local sfx=req(game.ReplicatedStorage.Common.Sfx)
 local play=sfx.at
 local steps={}
 sfx.at=function(source,id,options)
  if source~=root then return play(source,id,options) end
  steps[id]=(steps[id] or 0)+1
 end
 local peak,flex=0,false
 local dt=1/60
 for i=0,360 do
  root.Position=route.point(-4.5,math.min(i,300)/6,3)
  root.CFrame=r.CFrame.new(root.Position)
  camera.CFrame=r.CFrame.new(root.Position+r.Vector3.new(0,1.5,0))
  hp.FloorMaterial=if i>150 then r.Enum.Material.WoodPlanks else r.Enum.Material.Asphalt
  task.wait(dt)
  test.services.RunService.PreSimulation:Fire(dt)
  frame()
  peak=math.max(peak,hp.CameraOffset.Magnitude)
  flex=flex or knee.Transform.LookVector.Y<-.5
 end
 sfx.at=play
 assert(steps["step.fabric"]==11 and steps["dig.hit"]==6 and steps["step.wood"]==5)
 assert(flex and peak>.06 and peak<.1 and hp.CameraOffset==r.Vector3.zero)
end
root.Position=route.point(1,25,3)
render()
press(keys.E)
assert(last=="engine")
update("engine")
render()
framed(framing.ignition)
root.Position+=r.Vector3.new(1,0,0)
render()
assert(camera.CameraType==r.Enum.CameraType.Custom and camera.FieldOfView==75)
press(keys.F,.55)
assert(last=="cancel")
press(keys.ButtonL2,1.25)
assert(last=="open")
root.Position=route.point(46,457,3)
render()
press(keys.C)
assert(last=="tap")
render(1.5)
inputMode="touch"
render()
local button
for _,obj in gui.FiveMinutes:GetChildren() do
 if obj:IsA("TextButton") and obj.Visible and obj.Text=="Un toque" then button=obj end
end
assert(button)
last=nil
button.InputBegan:Fire({UserInputType=r.Enum.UserInputType.Touch})
assert(last=="tap")
render(1.5)
inputMode="gamepad"
msg.self.phase="bench"
update()
render()
framed(framing.bench)
msg.self.phase="walk"
update()
render()
assert(camera.CameraType==r.Enum.CameraType.Custom and camera.FieldOfView==75)
for _,name in {"bus","ring","joint","splash","horn","motor","warning","caught","plane","stamp"} do
 update(name)
 render(1)
end
for _,d in {850,1150,1500,1900,2450} do
 root.Position=route.road(d).Position
 msg.self.phase=if d==1900 then "run" else "walk"
 msg.self.chaseStart=game.Workspace:GetServerTimeNow()-4
 update()
 render()
 assert((game.Workspace.Vapor:FindFirstChild("Mask")~=nil)==(d==1900))
 if d==850 then assert(color.TintColor.R>color.TintColor.B) end
 if d<2380 then assert(wall.Wall.Transparency==1 and loam.Transparency==1) end
 if d<=1150 then fog(26,395) elseif d==1500 then fog(34,310) elseif d==2450 then fog(56,965.5) end
 if d==1900 then
  fog(54,360)
  assert(color.TintColor.B>color.TintColor.R and color.Saturation<0 and depth.FarIntensity==0)
 end
end
assert(#colorChanges==8 and color.Saturation>0)
assert(single("ColorCorrectionEffect")==color and single("BloomEffect")==glow)
assert(single("DepthOfFieldEffect")==depth and single("SunRaysEffect")==rays)
-- La distancia se recalcula también entre dos actualizaciones del cielo.
for _,d in {1350,2380,2310,2380,2450} do
 root.Position=route.road(d).Position
 render(1/120)
 if d>=2380 then
  assert(loam.Transparency==0 and late.Transparency==.25 and shade.Enabled and wall.Wall.Transparency==0)
 else
  assert(loam.Transparency==1 and late.Transparency==1 and not shade.Enabled)
 end
 if d==1350 then fog(30,352.5) elseif d==2380 then fog(0,24) elseif d==2450 then fog(56,965.5)
 else assert(game.Lighting.FogEnd>24 and game.Lighting.FogEnd<205) end
end
for _,height in {308,345,450,316,2} do
 root.Position=route.foot+r.Vector3.new(0,height,0)
 render(1/120)
 if height==450 then fog(40,535) elseif height==2 then fog(64,1100) else fog(0,24) end
end
-- Activar la vista 34 solo al salir de la nube. La cámara es local y
-- no manda otra intención, ni desplaza al personaje en el servidor.
local bend=route.road(2480).Position+r.Vector3.new(0,3,0)
root.Position=bend
msg.self.cp=7
update()
render()
local prior,standing=camera.CFrame,root.Position
last=nil
press(keys.ButtonX)
framed(framing.wall)
assert(last==nil and root.Position==standing and hat.LocalTransparencyModifier==1)
assert(depth.FarIntensity==0 and depth.NearIntensity==0 and color.TintColor.G>.98)
fog(620,745)
assert(game.Lighting.FogStart>=600 and not game.Workspace.Vapor:FindFirstChild("Curtain"))
-- Comprobar los dos extremos del prado en la posición del sensor 2:3.
for _,height in {0,450} do
 local p=camera.CFrame:PointToObjectSpace(route.point(-11.196,2523.513,height))
 local y=.5-(p.Y/-p.Z)/(2*math.tan(math.rad(camera.FieldOfView/2)))
 local expected=.616-(height-22.89)/((2523.513-2174.614)*36/13.64)
 assert(math.abs(y-expected)<.001)
end
for _,p in gui.FiveMinutes:GetChildren() do
 if p:IsA("TextButton") then assert(not p.Visible) end
end
camera.ViewportSize=r.Vector2.new(720,1280)
render()
framed(framing.wall)
press(keys.ButtonX)
assert(camera.FieldOfView==75 and camera.CameraType==r.Enum.CameraType.Custom and camera.CFrame==prior)
assert(game.Workspace.Vapor:FindFirstChild("Curtain") and hat.LocalTransparencyModifier==0)
fog(64,1100)
press(keys.E)
framed(framing.wall)
root.Position+=r.Vector3.new(0,0,-1)
render()
assert(camera.CameraType==r.Enum.CameraType.Custom and camera.FieldOfView==75 and root.LocalTransparencyModifier==0)
inputMode="touch"
render()
local see
for _,p in gui.FiveMinutes:GetChildren() do
 if p:IsA("TextButton") and p.Visible and p.Text=="Mirar la casa" then see=p end
end
assert(see)
see.InputBegan:Fire({UserInputType=r.Enum.UserInputType.Touch})
render()
framed(framing.wall)
render(6.25)
assert(camera.CameraType==r.Enum.CameraType.Custom and camera.FieldOfView==75 and camera.CFrame==prior)
inputMode="gamepad"
msg.self.phase="done"
update("end")
render(6)
press(keys.E)
assert(last=="lobby")
print("Cliente del capítulo · alarma, vista, teclado, mando, tacto, parpadeo, ambiente, censura, cámara del prado y final.")
