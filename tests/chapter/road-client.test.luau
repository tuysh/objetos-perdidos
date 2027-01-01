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
local cutDepth=48
r.implementMethod("Camera","WorldToViewportPoint",function()
 return r.Vector3.new(640,360,cutDepth),cutDepth>0
end)
game.Workspace.CurrentCamera = camera
local keys = r.Enum.KeyCode
test.services.GuiService = { GetPropertyChangedSignal = rt.signal, ReducedMotionEnabled = false,
 MenuOpened=rt.signal(),MenuIsOpen=false }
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
rt.events("UserInputService", { "InputBegan", "InputEnded", "InputChanged", "WindowFocusReleased",
 "TextBoxFocused","GamepadDisconnected" })
rt.events("Sound", { "Ended", "Loaded" })
rt.events("GuiButton", { "Activated", "MouseEnter", "MouseLeave", "MouseButton1Down", "MouseButton1Up" })
rt.events("GuiObject", { "InputBegan", "InputEnded", "SelectionGained", "SelectionLost" })
r.implementMethod("Players", "GetPlayers", function()
	return { player }
end)
local focused
r.implementMethod("UserInputService", "GetFocusedTextBox", function()
	return focused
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
 if op=="ready" then msg.self.introAt=game.Workspace:GetServerTimeNow() update() end
end)
local restoreEyes, draw
r.implementMethod("RunService","BindToRenderStep",function(_,name,_,fn)
 if name=="RoadEyes" then restoreEyes=fn elseif name=="Road" then draw=fn end
end)
r.implementMethod("Workspace","Spherecast",function() return nil end)
local function frame()
 restoreEyes()
 draw()
end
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
local template={}
for _,kind in {"BloomEffect","DepthOfFieldEffect","SunRaysEffect"} do
 local effect=part(kind,"Plantilla",game.Lighting)
 effect.Enabled=true
 table.insert(template,effect)
end
req(client.RoadClient).startRoad()
-- Lune no compone tipografías. Simular las medidas que proporciona TextService.
gui.FiveMinutes.Subtitulo.TextBounds=r.Vector2.new(172,24)
render()
for _,effect in template do
 assert(effect.Parent==game.Lighting and not effect.Enabled)
 effect:Destroy()
end
assert(last=="ready" and player.CameraMode==r.Enum.CameraMode.LockFirstPerson)
local function fog(start,finish)
 assert(math.abs(game.Lighting.FogStart-start)<.001 and math.abs(game.Lighting.FogEnd-finish)<.001,
   tostring(game.Lighting.FogStart).." a "..tostring(game.Lighting.FogEnd))
end
fog(40,185)
local wall=chapter.root.Wall
local loam=wall.Bank.Loam
assert(wall.Wall.Transparency==1 and loam.Transparency==1 and loam.CanCollide)
assert(wall.Asphalt.Transparency==0 and wall.Asphalt.CanCollide and not chapter.root.RoadFBX:FindFirstChild("Asfalto_002"))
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
assert(#gui.RoadFilm:GetChildren() == 4 and gui.RoadFilm.Shadows and not gui.RoadFilm.InCloud.Visible)
for _,edge in gui.RoadFilm:GetChildren() do
 assert(not edge.Active and not edge.Interactable and edge.BackgroundTransparency>.9)
 if edge.Name=="PaperEdge" then assert(edge:FindFirstChildOfClass("UIGradient").Transparency.Keypoints[3].Value==1) end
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
local function inFrame(point)
 local p=camera.CFrame:PointToObjectSpace(point)
 local half=-p.Z*math.tan(math.rad(camera.FieldOfView/2))
 local aspect=camera.ViewportSize.X/camera.ViewportSize.Y
 assert(p.Z<0 and math.abs(p.X)<half*aspect and math.abs(p.Y)<half, tostring(point))
 return .5-p.Y/(2*half)
end
local function at(t)
 local dt=msg.self.introAt+t-game.Workspace:GetServerTimeNow()
 assert(dt>=0,t)
 render(dt)
end
local function visibleActions()
 local texts={}
 for _,obj in gui.FiveMinutes:GetChildren() do
  if obj:IsA("TextButton") and obj.Visible then table.insert(texts,obj.Text) end
 end
 return texts
end
local mask=gui.FiveMinutes.Eyelids
assert(mask.Visible and camera.CameraType==r.Enum.CameraType.Scriptable)
at(1.55)
assert(mask.Visible and camera.BlurEffect.Size>20)
at(3.6)
assert(camera.CFrame.LookVector.Y>.65 and camera.BlurEffect.Size<3)
local sound=game:GetService("SoundService")
assert(not sound:FindFirstChild("alarm"))
at(4)
local ceiling=camera.CFrame.LookVector
local alarm=sound:FindFirstChild("alarm")
assert(alarm and alarm.Looped)
at(4.2)
assert(camera.CFrame.LookVector:Dot(ceiling)>.999)
update("alarm")
press(keys.ButtonX)
assert(last=="ready" and sound:FindFirstChild("alarm")==alarm)
local hat=part("Part","Hat",avatar)
hat.LocalTransparencyModifier=0
avatar.DescendantAdded:Fire(hat)
assert(hat.LocalTransparencyModifier==1)
local function limb(name)
 local obj=part("MeshPart",name,avatar)
 obj.Size=r.Vector3.new(.6,.7,.5)
 obj.Color=r.Color3.fromRGB(52,88,130)
 obj.LocalTransparencyModifier=1
 obj.Archivable=true
 return obj
end
local hand=limb("RightHand")
local wrist=part("Motor6D","RightWrist",hand)
local forearm=limb("RightLowerArm")
limb("RightUpperArm")
camera.ViewportSize=r.Vector2.new(720,1280)
at(6)
local function facing(target)
 return (target-camera.CFrame.Position).Unit:Dot(camera.CFrame.LookVector)
end
assert(not camera:FindFirstChild("AlarmArm") and camera.BlurEffect.Size<1 and facing(route.point(-572.817,194.77,93.333))>.999)
at(6.1)
assert(camera.FieldOfView>60)
camera.ViewportSize=r.Vector2.new(1280,720)
local button=chapter.root.Room0["Cinco_minutos_más"]
local rest=button.CFrame
assert(not button.CanCollide and not button.CanTouch and not button.CanQuery)
local clock=chapter.root.Room0.FBX.Despertador_Cuerpo_001
at(7.1)
assert(sound:FindFirstChild("alarm")==alarm and button.CFrame==rest)
at(7.2)
assert(not sound:FindFirstChild("alarm") and facing(button.CFrame.Position)>.995)
local arm=camera.AlarmArm
assert(arm.RightHand.Color==hand.Color and arm.RightHand.LocalTransparencyModifier==0)
assert(arm.RightLowerArm.Anchored and not arm.RightLowerArm.CanCollide and not arm.RightLowerArm.CanQuery)
assert(not arm.RightHand:FindFirstChild("RightWrist") and wrist.Parent==hand)
assert(hand.LocalTransparencyModifier==1 and forearm.Size.Y<1)
assert(math.abs(button.CFrame.Position.Y-rest.Position.Y+.064)<.001)
local tip=arm.RightHand.CFrame:PointToWorldSpace(r.Vector3.new(0,-hand.Size.Y/2,0))
assert((tip-button.CFrame.Position).Magnitude<.5)
local face=button.CFrame.Y+button.Size.Y/2
assert(face>clock.CFrame.Y+clock.Size.Y/2)
local cf,sz=arm.RightHand.CFrame,arm.RightHand.Size
local low=tip.Y-(math.abs(cf.RightVector.Y)*sz.X+math.abs(cf.LookVector.Y)*sz.Z)/2
assert(math.abs(low-face)<.003,"La mano no apoya en la tecla del FBX")
msg.self.quiet=true
update()
at(7.5)
assert(math.abs(button.CFrame.Position.Y-rest.Position.Y+.064)<.001)
update("alarm")
-- La pausa entre la alarma y el cierre de ojos ya no ofrece una elección.
for _,mode in {"keyboard","gamepad","touch"} do
 inputMode=mode
 render()
 assert(#visibleActions()==0)
end
for _,code in {keys.E,keys.R,keys.ButtonX,keys.ButtonY,keys.F} do press(code) end
at(8.75)
assert(facing(route.point(-571.713,193.987,92.887))>.99 and not sound:FindFirstChild("alarm"))
at(8.99)
assert(last=="ready" and camera.CameraType==r.Enum.CameraType.Scriptable)
assert(not camera:FindFirstChild("AlarmArm") and button.CFrame==rest)
assert(#visibleActions()==0 and #colorChanges==1)
local closed=game.Workspace.Sunlight
assert(not closed:FindFirstChildWhichIsA("Beam",true))
-- Repetir la toma en otra habitación con un avatar R6 y movimiento reducido.
hp.RigType=r.Enum.HumanoidRigType.R6
local classic=limb("Right Arm")
art.bedroom(chapter.root,1)
msg.self.slot=1
msg.self.phase="bed"
msg.self.introAt=game.Workspace:GetServerTimeNow()
test.services.GuiService.ReducedMotionEnabled=true
update()
at(7.2)
assert(camera.AlarmArm["Right Arm"].Color==classic.Color and not camera.AlarmArm:FindFirstChild("RightHand"))
assert(camera.CFrame.Position.Y>210 and camera.BlurEffect.Size==0)
at(9.2)
assert(#visibleActions()==0)
update("sleep")
at(10.6)
assert(mask.Visible and mask.BackgroundTransparency==0 and not camera:FindFirstChild("AlarmArm"))
msg.self.phase="waking"
msg.self.cp=0
root.Position=route.point(-4.5,0,3.6)
update()
at(11.2)
assert(#visibleActions()==0)
assert(game.Workspace.Sunlight~=closed and not game.Workspace.Sunlight:FindFirstChildWhichIsA("Beam",true))
assert(gui.FiveMinutes.Veil.BackgroundTransparency==1)
assert(camera.CFrame.Position.X>-6 and mask.Visible)
test.services.GuiService.ReducedMotionEnabled=false
at(11.3)
assert(gui.FiveMinutes.Veil.BackgroundTransparency<.1)
assert(camera.BlurEffect.Size>20)
assert(colorChanges[2]>0 and glow.Intensity>0 and rays.Intensity>0)
assert(depth.NearIntensity==0 and depth.FarIntensity>0 and depth.FarIntensity<.1)
assert(depth.FocusDistance+depth.InFocusRadius>=120)
at(13.6)
assert(facing(route.point(5.2,18,3.1))>.995 and camera.FieldOfView<55)
at(14.8)
assert(camera.CFrame.LookVector.X<-.4 and camera.FieldOfView>62)
at(16.1)
assert(facing(route.point(5.2,18,3.1))>.995 and camera.FieldOfView<56)
at(17)
local release=camera.CFrame
assert(#visibleActions()==0)
inputMode="gamepad"
player.CameraMode=r.Enum.CameraMode.Classic
msg.self.introAt=nil
msg.self.phase="walk"
hp.RigType=r.Enum.HumanoidRigType.R15
update()
render()
assert(player.CameraMode==r.Enum.CameraMode.LockFirstPerson and camera.CameraSubject==hp)
assert(root.LocalTransparencyModifier==0 and hat.LocalTransparencyModifier==0)
assert(camera.CFrame==release and not camera:FindFirstChildOfClass("BlurEffect") and not mask.Visible)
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
  peak=math.max(peak,(camera.CFrame.Position-root.Position-r.Vector3.new(0,1.5,0)).Magnitude)
  flex=flex or knee.Transform.LookVector.Y<-.5
 end
 sfx.at=play
 assert(steps["step.fabric"]==11 and steps["dig.hit"]==6 and steps["step.wood"]==5)
 assert(flex and peak>.06 and peak<.1 and hp.CameraOffset==r.Vector3.zero)
end
root.Position=route.point(1,25,3)
for _,mode in {"keyboard","touch","gamepad"} do
 inputMode=mode
 render()
 local buttons=visibleActions()
 assert(#buttons==1 and buttons[1]:find("Subirme al carro",1,true))
end
last=nil
for _,code in {keys.R,keys.ButtonY,keys.C,keys.ButtonB} do press(code) end
assert(last==nil)
press(keys.E)
assert(last=="engine")
do
 local car=chapter.root.Wake.Car
 local door=car.OpenBody.DriverDoor["Puerta.002"]
 local closed=door.CFrame
 local right=hand
 limb("LeftHand")
 limb("LeftUpperArm")
 limb("LeftLowerArm")
 local function visible(side)
  local copy=camera["Driver"..side]
  local palm=copy[side.."Hand"]
  local original=avatar[side.."Hand"]
  assert(palm~=original and palm.Color==original.Color and palm.Size==original.Size)
  assert(palm.LocalTransparencyModifier==0 and palm.Transparency==0 and original.LocalTransparencyModifier==1)
  assert(palm.Anchored and not palm.CanCollide and not palm.CanQuery and not palm:FindFirstChildOfClass("Motor6D"))
  -- WorldToViewportPoint está simulado. Proyectar la palma con la cámara real de la toma.
  local view=camera.CFrame:PointToObjectSpace(palm.CFrame.Position)
  local half=-view.Z*math.tan(math.rad(camera.FieldOfView/2))
  assert(view.Z<-.5 and math.abs(view.Y)<half and math.abs(view.X)<half*camera.ViewportSize.X/camera.ViewportSize.Y)
  return palm.CFrame.Position
 end
 local c=req(shared.Config).ROAD.car
 local function drive(phase,f)
  msg.self.phase=phase
  -- Para la reacción usamos tiempo real. Tras el agarre volvemos a los marcadores de Blender.
  local start=if phase=="ignition" then c.grip-c.noticeFrames-c.reachFrames else 1
  msg.shared.driver={id=42,phase=phase,search=true,inserted=false,origin=root.CFrame,carStart=game.Workspace:GetServerTimeNow()-(f-start)/c.fps}
  update()
  frame()
 end
 drive("car",1)
 inputMode="touch"
 drive("car",19)
 assert(#visibleActions()==0)
 assert(camera.CameraType==r.Enum.CameraType.Scriptable)
 assert((visible("Right")-door.Parent["Manija.001"].CFrame.Position).Magnitude<.3)
 for _,f in {25,29,35,39,43} do
  drive("car",f)
  visible("Right")
 end
 drive("car",46)
 assert((door.CFrame.Position-closed.Position).Magnitude>1)
 assert(door.Transparency==0 and car.FBX.Cuerpo_001.LocalTransparencyModifier==1)
 drive("car",87)
 assert((visible("Left")-door.Parent.Pull.CFrame.Position).Magnitude<.3)
 drive("car",139)
 visible("Right")
 drive("car",183)
 visible("Left")
 drive("keys",209)
 local prompts=visibleActions()
 assert(#prompts==2 and table.find(prompts,"Mantén los ojos cerrados") and table.find(prompts,"Un toque"))
 inputMode="gamepad"
 assert(not camera:FindFirstChild("DriverRight") and not camera:FindFirstChild("DriverLeft"))
 assert(door.Transparency==1 and car.FBX.Cristal_001.LocalTransparencyModifier==0)
 assert((door.CFrame.Position-closed.Position).Magnitude<.01)
 press(keys.ButtonL2,1.25)
 assert(last=="open")
 -- La confirmación automática llega antes del siguiente dibujo.
 render(1.1)
 press(keys.ButtonB,.1)
 assert(last=="tap" and mask.Visible)
 task.wait(1.13)
 chapter:restore("Sun")
 msg.shared.restored.Sun=true
 local key=chapter.root.Sun.Llavero_001
 local hanging=key.CFrame.Position
 inputMode="touch"
 local release=c.grip-c.noticeFrames-c.reachFrames
 drive("ignition",release)
 assert(mask.Visible and camera:FindFirstChild("BlinkFocus") and last=="tap")
 local before=camera.CFrame
 local angle=camera.FieldOfView
 render(.8)
 assert(not camera:FindFirstChild("DriverRight") and (key.CFrame.Position-hanging).Magnitude<.001)
 assert(camera.CFrame.LookVector.X>before.LookVector.X+.3 and camera.CFrame.Z>before.Z+.1)
 render(1)
 assert(not mask.Visible and not camera:FindFirstChild("BlinkFocus") and camera.FieldOfView<angle-5)
 assert(not camera:FindFirstChild("DriverRight") and #visibleActions()==0)
 local sun=camera.CFrame:PointToObjectSpace(route.point(6.58,25.85,3.4))
 assert(sun.Z<0 and math.abs(sun.X)<.1 and math.abs(sun.Y)<.3)
 render(1.1)
 assert((visible("Right")-hanging).Magnitude>.3 and (key.CFrame.Position-hanging).Magnitude<.001)
 drive("ignition",261)
 assert(#visibleActions()==0)
 assert((visible("Right")-route.point(6.576,25.849,3.865)).Magnitude<.35)
 drive("ignition",299)
 assert((visible("Right")-car.Slot.CFrame.Position).Magnitude<.6)
 drive("ignition",305)
 assert((hanging-key.CFrame.Position).Magnitude>1)
 drive("ignition",323)
 assert((visible("Left")-car.Selector.CFrame.Position).Magnitude<.4)
 drive("ignition",325)
 assert(car.Dome.PointLight.Brightness>0)
 drive("ignition",340)
 assert(car.Dome.PointLight.Brightness==0)
 drive("ignition",367)
 visible("Right")
 drive("ignition",371)
 assert(car.Tablero.PointLight.Brightness>0)
 drive("ignition",391)
 visible("Right")
 visible("Left")
 msg.shared.engine=true
 drive("ignition",414)
 assert(car.Tablero.PointLight.Brightness==0)
 local inserted=key.CFrame
 drive("ignition",461)
 visible("Left")
 drive("ignition",473)
 assert((door.CFrame.Position-closed.Position).Magnitude>1)
 for _,f in {515,519,523,529,535} do
  drive("ignition",f)
  visible("Right")
 end
 drive("ignition",552)
 assert(camera.FieldOfView==75)
 msg.shared.driver=nil
 msg.self.phase="walk"
 msg.self.entered=true
 update()
 render()
 assert(not camera:FindFirstChild("DriverRight") and not camera:FindFirstChild("DriverLeft"))
 assert(#visibleActions()==0)
 inputMode="gamepad"
 assert(door.Transparency==1 and car.FBX.Cuerpo_001.LocalTransparencyModifier==0)
 assert((door.CFrame.Position-closed.Position).Magnitude<.01 and right.LocalTransparencyModifier==0)
 assert((key.CFrame.Position-inserted.Position).Magnitude<.001)
end
assert(camera.CameraType==r.Enum.CameraType.Custom and camera.FieldOfView==75)
-- Desde otro avatar se ven la puerta y las articulaciones, sin tomar la cámara.
do
 local guest=part("Player","Guest",game.Players)
 guest.UserId=53
 local model=part("Model","GuestAvatar",game.Workspace)
 guest.Character=model
 local gRoot=part("Part","HumanoidRootPart",model)
 gRoot.Size=r.Vector3.new(2,2,1)
 gRoot.CFrame=r.CFrame.new(route.point(1,25,3))
 local gBody=part("Humanoid","Humanoid",model)
 gBody.Health,gBody.HipHeight,gBody.RigType=100,2,r.Enum.HumanoidRigType.R15
 local base=part("Motor6D","Root",gRoot)
 base.C0,base.C1,base.Transform=r.CFrame.identity,r.CFrame.identity,r.CFrame.identity
 r.implementMethod("Players","GetPlayerByUserId",function(_,id)
  assert(id==guest.UserId)
  return guest
 end)
 local before=camera.CFrame
 local key=chapter.root.Sun.Llavero_001
 local parked=key.CFrame
 msg.shared.driver={id=guest.UserId,phase="car",search=false,inserted=true,origin=gRoot.CFrame,carStart=game.Workspace:GetServerTimeNow()-3.5}
 update()
 frame()
 assert(key.CFrame==parked)
 msg.shared.driver.phase="ignition"
 msg.shared.driver.carStart=game.Workspace:GetServerTimeNow()-.2
 update()
 frame()
 test.services.RunService.PreSimulation:Fire(.016)
 assert(camera.CameraType==r.Enum.CameraType.Custom and camera.CFrame==before)
 assert(not camera:FindFirstChild("DriverRight") and not camera:FindFirstChild("DriverLeft"))
 assert(base.Transform.Position.Magnitude>3 and chapter.root.Wake.Car.Dome.PointLight.Brightness==0)
 assert(key.CFrame==parked)
 render(1.2)
 assert(chapter.root.Wake.Car.Tablero.PointLight.Brightness>0)
 msg.shared.driver=nil
 update()
 frame()
 assert(chapter.root.Wake.Car.Dome.PointLight.Brightness==0 and base.Transform==r.CFrame.identity)
end
do
 local key={KeyCode=keys.F}
 user.InputBegan:Fire(key,false)
 render(.55)
 assert(last=="close" and mask.Visible and mask.BackgroundTransparency==0)
 user.InputEnded:Fire(key)
 assert(last=="cancel")
 render(.2)
 assert(mask.Visible and mask.BackgroundTransparency==1)
 user.InputBegan:Fire(key,false)
 render(.04)
 assert(mask.Visible and mask.BackgroundTransparency==1)
 user.WindowFocusReleased:Fire()
 assert(not mask.Visible and not camera:FindFirstChild("BlinkFocus") and last=="cancel")
end
press(keys.ButtonL2,1.25)
assert(last=="open")
do
 local pad={KeyCode=keys.ButtonL2,UserInputType=r.Enum.UserInputType.Gamepad1}
 user.InputBegan:Fire(pad,false)
 render(.3)
 user.GamepadDisconnected:Fire(r.Enum.UserInputType.Gamepad2)
 assert(mask.Visible and last=="close")
 user.GamepadDisconnected:Fire(pad.UserInputType)
 assert(not mask.Visible and last=="cancel")
 user.InputBegan:Fire(pad,false)
 render(.2)
 focused=r.Instance.new("TextBox")
 user.TextBoxFocused:Fire(focused)
 assert(last=="cancel" and not mask.Visible)
 last=nil
 user.InputBegan:Fire(pad,false)
 assert(not last)
 focused=nil
 user.InputBegan:Fire(pad,false)
 render(.2)
 test.services.GuiService.MenuIsOpen=true
 test.services.GuiService.MenuOpened:Fire()
 assert(last=="cancel" and not mask.Visible)
 last=nil
 user.InputBegan:Fire(pad,false)
 assert(not last)
 test.services.GuiService.MenuIsOpen=false
end
msg.shared.restored.Sun=nil
root.Position=route.point(6,25,4)
msg.self.phase="keys"
update()
render()
do
 local bar=gui.FiveMinutes
 local blink,tap=bar.Blink,bar.Tap
 assert(blink.Atajo.Visible and tap.Atajo.Visible)
 inputMode="touch"
 for _,size in {{320,568},{568,320},{375,812},{844,390},{1024,768}} do
  camera.ViewportSize=r.Vector2.new(size[1],size[2])
  frame()
  assert(blink.Visible and tap.Visible and not blink.Atajo.Visible and not tap.Atajo.Visible)
  local d=blink.Size.X.Offset/2
  local x,y=blink.Position.X.Offset,blink.Position.Y.Offset
  assert(blink.Size.Y.Offset>=48 and blink.Size.X.Offset>=140)
  assert(x-d>=8 and tap.Position.X.Offset+d<=size[1]-8)
  assert(x+d+8<=tap.Position.X.Offset-d and y+blink.Size.Y.Offset/2<=size[2]-12)
  assert(bar.Subtitulo.Position.Y.Offset+bar.Subtitulo.Size.Y.Offset/2<bar.Primary.Position.Y.Offset-bar.Primary.Size.Y.Offset/2)
  assert(bar.Primary.Position.Y.Offset+bar.Primary.Size.Y.Offset+8<=y)
 end
 camera.ViewportSize=r.Vector2.new(375,812)
 frame()
 local finger={UserInputType=r.Enum.UserInputType.Touch}
 local position=blink.Position
 blink.InputBegan:Fire(finger)
 render(.6)
 assert(blink.Visible and not tap.Visible and blink.Position==position)
 assert(blink.Progreso.Visible and math.abs(blink.Progreso.Avance.Size.X.Scale-.5)<.01)
 user.InputEnded:Fire({UserInputType=r.Enum.UserInputType.Touch})
 render(.61)
 assert(blink.Text=="Soltar" and blink.Progreso.Avance.Size.X.Scale==1)
 finger.UserInputState=r.Enum.UserInputState.Cancel
 user.InputEnded:Fire(finger)
 render(.1)
 assert(last=="cancel" and not blink.Progreso.Visible and tap.Visible)
 inputMode="keyboard"
 camera.ViewportSize=r.Vector2.new(1280,720)
 frame()
 assert(blink.Atajo.Visible)
end
press(keys.C)
assert(last=="tap")
assert(gui.FiveMinutes.Tap.Visible and gui.FiveMinutes.Tap.Progreso.Visible and not gui.FiveMinutes.Blink.Visible)
render(.95)
assert(mask.Visible and mask.BackgroundTransparency==0)
assert(gui.FiveMinutes.Tap.Progreso.Avance.Size.X.Scale>.85)
render(.3)
assert(not gui.FiveMinutes.Tap.Progreso.Visible and gui.FiveMinutes.Blink.Visible)
assert(mask.Visible and mask.BackgroundTransparency==1)
render(1)
assert(not mask.Visible and not camera:FindFirstChild("BlinkFocus"))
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
msg.shared.restored.Sun=true
root.Position=route.point(46,457,3)
msg.self.phase="walk"
msg.shared.engine=true
msg.self.cp=0
update()
render()
assert(visibleActions()[1]:find("Sentarme",1,true))
msg.self.phase="bench"
msg.self.stopAt=game.Workspace:GetServerTimeNow()
msg.shared.passenger={id=player.UserId}
update()
render()
assert(camera.CFrame.Position.X>49 and camera.CFrame.LookVector.X<-.8)
assert(#visibleActions()==0)
local seated=camera.CFrame
render(1.1)
assert(camera.CFrame.LookVector.Z>.1 and #visibleActions()==0)
test.services.GuiService.ReducedMotionEnabled=true
frame()
assert(camera.CFrame==seated)
test.services.GuiService.ReducedMotionEnabled=false
render(1.5)
assert(camera.CFrame==seated)
assert(visibleActions()[1]:find("Cerrar los ojos",1,true))
press(keys.ButtonL2)
assert(last=="close")
msg.self.phase="boarding"
msg.self.stopAt=game.Workspace:GetServerTimeNow()
update()
render(.03)
render(.31)
assert(mask.Visible and mask.BackgroundTransparency==0 and #visibleActions()==0)
user.WindowFocusReleased:Fire()
assert(mask.Visible and mask.BackgroundTransparency==0)
render(1)
assert(visibleActions()[1]:find("Avanzar",1,true))
last=nil
user.InputChanged:Fire({KeyCode=keys.Thumbstick1,Position=r.Vector3.new(0,.9,0)},true)
assert(not last)
user.InputChanged:Fire({KeyCode=keys.Thumbstick1,Position=r.Vector3.new(0,.9,0)})
assert(last=="advance")
last=nil
for _,y in {.91,.8,.48,.6} do user.InputChanged:Fire({KeyCode=keys.Thumbstick1,Position=r.Vector3.new(0,y,0)}) end
assert(not last)
for _,y in {.15,.7} do user.InputChanged:Fire({KeyCode=keys.Thumbstick1,Position=r.Vector3.new(0,y,0)}) end
assert(last=="advance")
last=nil
inputMode="touch"
frame()
for _,button in gui.FiveMinutes:GetChildren() do
 if button:IsA("TextButton") and button.Visible and button.Text=="Avanzar" then
  button.InputBegan:Fire({UserInputType=r.Enum.UserInputType.Touch})
 end
end
assert(last=="advance")
last=nil
inputMode="gamepad"
press(keys.W)
assert(last=="advance")
msg.self.phase="impact"
msg.self.stopAt=game.Workspace:GetServerTimeNow()
msg.shared.passenger.start=msg.self.stopAt
chapter:traffic()
local function tones()
 local n=0
 for _,sound in game.SoundService:GetChildren() do
  if sound:IsA("Sound") and sound.Name=="amb.hum" and sound.PlaybackSpeed>2 then n+=1 end
 end
 return n
end
update()
for _,f in {1,60,71,72,87,104,122,143,184,199,206,228,255,302,335} do
 render(msg.self.stopAt+f/24-game.Workspace:GetServerTimeNow())
 test.services.RunService.PreSimulation:Fire(.016)
 local shut=f<72
 assert(mask.Visible==shut and (not shut or mask.BackgroundTransparency==0) and #visibleActions()==0)
 assert(camera.CameraType==r.Enum.CameraType.Scriptable)
 if not shut then
  assert(not camera:FindFirstChild("BlinkFocus") and hand.LocalTransparencyModifier==0)
  local view=camera.CFrame
  if f==72 then
   local hood=chapter.root.PassingSedan.PrimaryPart.CFrame.Position
   assert(view.LookVector:Dot((hood-view.Position).Unit)>.95)
  end
  if f==87 then assert(view.Y>7 and view.LookVector.Y<-.5) end
  if f==122 then assert(view.Y<.6 and view.Y>.3 and view.LookVector.X>.6 and view.LookVector.Z<-.65) end
  if f==143 then
   assert(view.LookVector.Z<-.8 and math.abs(camera.FieldOfView-71)<.01)
  else
   assert(camera.FieldOfView==75)
  end
  if f==199 then assert(view.Y>2.2 and view.LookVector.Y<-.9) end
  if f==206 then assert(view.Y<2) end
  if f==255 then assert(view.Y>3 and view.LookVector.Y<-.85) end
  if f==335 then assert(view.Y>4.5 and view.LookVector.Z<-.98) end
 end
 user.WindowFocusReleased:Fire()
 user.InputBegan:Fire({KeyCode=keys.F},false)
 assert(last=="advance" and mask.Visible==shut)
 if f==60 then assert(tones()==2) end
 if f==72 then assert(tones()==0) end
 if f==122 then assert(tones()==1) end
 if f==72 then assert(math.abs(chapter.root.PassingSedan.PrimaryPart.CFrame.X-30.45)<.1) end
end
chapter:clearTraffic()
msg.shared.passenger=nil
msg.self.phase="walk"
msg.self.stopAt=nil
update("route")
render()
render(1.2)
assert(tones()==0)
assert(not mask.Visible and camera.CameraType==r.Enum.CameraType.Custom and camera.FieldOfView==75)
do
 local hints={motor="carro",loop="parada",ring="teléfono",joint="puente",rivets="remaches",
   tableHint="mesa 3",delivery="Objetos Perdidos"}
 for _,mode in {"reduced","vr","standard"} do
  test.services.GuiService.ReducedMotionEnabled=mode=="reduced"
  test.services.VRService.VREnabled=mode=="vr"
  for effect,word in hints do
   camera.CFrame=r.CFrame.new(7,4,-2)
   camera.Focus=r.CFrame.new(7,4,-3)
   local original,focus=camera.CFrame,camera.Focus
   update(effect)
   assert(gui.FiveMinutes.Subtitulo.Text:find(word),effect)
   if mode=="standard" and (effect=="motor" or effect=="loop") then
    assert(camera.CFrame~=original)
    assert((camera.Focus.Position-camera.CFrame.Position-camera.CFrame.LookVector).Magnitude<.001)
   else
    assert(camera.CFrame==original and camera.Focus==focus)
   end
  end
 end
 update("tableHint")
 msg.shared.restored.Boat=true
 update()
 frame()
 assert(gui.FiveMinutes.Subtitulo.Text=="")
 update("delivery")
 frame()
 assert(gui.FiveMinutes.Subtitulo.Text:find("Entrega"))
 msg.shared.stamp=true
 update()
 frame()
 assert(gui.FiveMinutes.Subtitulo.Text=="")
 msg.shared.stamp=nil
 msg.shared.restored.Boat=nil
 update("rivets")
 local label=gui.FiveMinutes.Subtitulo
 local shade=gui.FiveMinutes.FondoSubtitulo
 local before=camera.ViewportSize
 frame()
 assert(shade.Visible and shade.ZIndex<label.ZIndex and shade.Position==label.Position)
 assert(shade.Size.X.Offset==204 and shade.Size.Y.Offset==36 and shade.BackgroundTransparency<=.25)
 camera.ViewportSize=r.Vector2.new(320,568)
 label.TextBounds=r.Vector2.zero
 frame()
 assert(not shade.Visible)
 label.TextBounds=r.Vector2.new(285,39)
 frame()
 assert(shade.Visible and shade.Size.X.Offset<=300 and shade.Size.Y.Offset==51)
 assert(shade.Position.Y.Offset+shade.Size.Y.Offset/2<gui.FiveMinutes.Primary.Position.Y.Offset-24)
 camera.ViewportSize=before
 label.TextBounds=r.Vector2.new(172,24)
 msg.shared.restored.Second=true
 update()
 render(.05)
 assert(gui.FiveMinutes.Subtitulo.Text=="" and not shade.Visible)
 msg.shared.restored.Second=nil
 update()
end
for _,name in {"ring","joint","splash","motor","warning","caught","plane","stamp"} do
 update(name)
 render(1)
end
do
 local old=root.Position
 local bar=gui.FiveMinutes
 local on=route.point(15,883,4)
 local off=route.point(15,864,4)
 local before=#colorChanges
 root.Position=on
 render()
 local key={KeyCode=keys.F}
 user.InputBegan:Fire(key,false)
 render(.25)
 assert(bar.Blink.Progreso.Visible)
 local location=bar.Blink.Position
 root.Position=off
 render(.5)
 assert(bar.Blink.Visible and bar.Blink.Text=="Fuera de alcance" and bar.Blink.Position==location)
 assert(not bar.Blink.Progreso.Visible)
 user.InputEnded:Fire(key)
 render(.1)
 assert(last=="cancel" and bar.Subtitulo.Text:find("Vuelve a la sombra"))
 -- Llegar ya con los ojos cerrados no inicia una recuperación.
 user.InputBegan:Fire(key,false)
 render(.2)
 root.Position=on
 render(.4)
 assert(not bar.Blink.Progreso.Visible)
 user.InputEnded:Fire(key)
 render()
 press(keys.C)
 root.Position=off
 render(.4)
 assert(bar.Tap.Visible and bar.Tap.Text=="Fuera de alcance")
 root.Position=on
 render(.3)
 assert(bar.Tap.Visible and bar.Tap.Progreso.Visible)
 render(.5)
 assert(not bar.Tap.Progreso.Visible)
 root.Position=old
 render(3.5)
 assert(#colorChanges==before+2,"La ida y vuelta a la mesa debe cambiar dos veces la luz")
end
-- La misma recta se cierra antes de regresar. Detenerse conserva la
-- distancia óptica mientras el viento sigue moviendo el borde de la nube.
local bank=game.Workspace.Vapor.LoopMist
local overlay=gui.RoadFilm.InCloud
local function approach(x,z,dt)
 root.Position=route.point(x,z,3)
 render(dt)
 return game.Lighting.FogEnd
end
msg.shared.route=true
update()
approach(-19,700)
fog(138,505)
assert(not overlay.Visible)
local far=approach(-19,716)
local mid=approach(-19,730)
local pin=bank.Drift
local at=pin.CFrame.Position
assert(#bank:GetChildren()==23 and overlay.Visible)
for _,part in bank:GetChildren() do
 assert(not part.CanCollide and part.CFrame.X>-27)
 if part.Name~="GroundMist" then
  local card=part.BillboardGui
  assert(part.CFrame.Y>=.249*card.Size.Y.Scale and card.ImageLabel.UIGradient.Rotation==90)
 end
end
render(1)
assert((at-pin.CFrame.Position).Magnitude>0.2 and math.abs(game.Lighting.FogEnd-mid)<.01)
local near=approach(-19,747)
assert(505>far and far>mid and mid>near and near<5.1)
assert(overlay.BackgroundTransparency<.1 and gui.RoadFilm.DisplayOrder<gui.FiveMinutes.DisplayOrder)
for _,rate in {30,60,120} do
 assert(math.abs(approach(-19,730,1/rate)-mid)<.01)
 approach(-34,742,1/rate)
 fog(138,505)
 assert(not overlay.Visible)
end
msg.shared.route=false
update()
assert(approach(-34,742)<10)
approach(38,460)
fog(138,505)
assert(not overlay.Visible)
for _,d in {850,1150,1500,1900,2450} do
 root.Position=route.road(d).Position
 camera.CFrame=r.CFrame.new(root.Position+r.Vector3.new(0,1.5,0))
 msg.self.phase=if d==1900 then "run" else "walk"
 msg.self.chaseStart=game.Workspace:GetServerTimeNow()-4
 update()
 render()
 assert((game.Workspace.Vapor:FindFirstChild("Mask")~=nil)==(d==1900))
 local banks=game.Workspace.Vapor.Banks:GetChildren()
 assert(#banks>0 and #banks<100)
 for _,bank in banks do
  assert(not bank.CanCollide and bank.SurfaceGui and not bank.CastShadow)
 end
 if d~=1900 then assert(not gui.Redaction.Enabled) end
 if d==850 then assert(color.TintColor.R>color.TintColor.B) end
 if d<2380 then assert(wall.Wall.Transparency==1 and loam.Transparency==1) end
 if d<=1150 then fog(138,505) elseif d==1500 then fog(34,310) elseif d==2450 then fog(56,965.5) end
 if d==1900 then
  fog(54,360)
  local cut=gui.Redaction.Tracking
  assert(gui.Redaction.Enabled and cut.Visible and cut:FindFirstChild("Ink"))
  local plane=game.Workspace.Vapor.Mask.Penumbra
  assert(plane.Transparency==1 and not plane.CanCollide and not plane.CastShadow)
  assert(not game.Workspace.Vapor.Mask:FindFirstChild("Spill"))
  local strokes=plane.SurfaceGui:GetChildren()
  assert(#strokes>40)
  for _,v in strokes do assert(v:IsA("ImageLabel") and v.BackgroundTransparency==1 and v.Image~="") end
  -- La mirada se desvía con el peso, encuadra al perseguidor y corrige el exceso antes de soltar al jugador.
  local initial=camera.CFrame
  local motion=req(client.ChaseMotion)
  for _,hz in {30,60,120} do
   for _,span in {3,1.5} do
    local take=motion.ChaseMotion.new()
    local s=journey.newPlayer(0)
    s.fails=if span==3 then 0 else 2
    s.phase="warning"
    s.chaseStart=span
    local first=route.road(1800)*r.CFrame.new(0,5,0)
    local previous=first
    local seen,bank,drop=false,0,0
    for frame=0,span*hz do
     local t=frame/hz
     local g=take:update(s,1800,t)
     local cf=if g then motion.viewpoint(first,g) else first
     if (span==3 and t<=.14) or span-t<=(if span==3 then .21 else .09) then assert(not g) end
     assert(cf.LookVector:Dot(previous.LookVector)>.82)
     bank=math.max(bank,math.abs(cf.RightVector.Y))
     drop=math.max(drop,first.Position.Y-cf.Position.Y)
     if cf.LookVector:Dot(first.LookVector)<-.98 then seen=true end
     previous=cf
    end
    assert(seen and bank>.13 and drop>.32 and previous==first)
    -- Un aviso tardío nunca empieza en pleno giro ni solo con el sobresalto.
    local late=motion.ChaseMotion.new()
    assert(not late:update(s,1800,span-.85))
    assert(not late:update(s,1800,span-.51))
    if span==3 then
     local delayed=motion.ChaseMotion.new()
     assert(not delayed:update(s,1800,.7))
     local nextFrame=delayed:update(s,1800,.7+1/hz)
     assert(motion.viewpoint(first,nextFrame).LookVector:Dot(first.LookVector)>.99)
    end
   end
  end
  msg.self.phase="warning"
  msg.self.chaseStart=game.Workspace:GetServerTimeNow()+3
  local function warned()
   for _,item in gui.FiveMinutes:GetChildren() do
    if item:IsA("TextLabel") and item.Text=="Algo viene detrás de mí." then return true end
   end
   return false
  end
  update("warning")
  render(.12)
  assert(camera.CFrame==initial and camera.FieldOfView==75 and not warned())
  render(.68)
  assert(warned())
  assert(camera.CFrame.LookVector.X>.4 and camera.CFrame.RightVector.Y<-.03)
  render(1.14)
  local target=route.road(journey.pursuit(msg.self,game.Workspace:GetServerTimeNow())).Position
  assert(camera.CFrame.LookVector:Dot((target+r.Vector3.new(0,10,0)-camera.CFrame.Position).Unit)>.97)
  assert(camera.FieldOfView>=63 and camera.FieldOfView<64)
  assert(inFrame(target+r.Vector3.new(0,20,0))<.5 and inFrame(target)>.5)
  assert((camera.CFrame.Position-initial.Position).Magnitude>.4)
  restoreEyes()
  assert(camera.CFrame==initial and camera.FieldOfView==75)
  test.services.GuiService.ReducedMotionEnabled=true
  render(.01)
  assert(camera.CFrame==initial and camera.FieldOfView==75)
  test.services.GuiService.ReducedMotionEnabled=false
  render(.63)
  assert(camera.CFrame.LookVector.Z<-.92)
  render(.36)
  assert(camera.CFrame==initial and camera.FieldOfView==75)
  -- Al empezar a correr, repetir X no debe activar la ayuda que estaba en Y.
  msg.self.fails=2
  msg.self.sprinting=true
  update()
  frame()
  last=nil
  press(keys.ButtonX)
  assert(last==nil, "Más distancia cambió de botón tras pulsar Correr")
  press(keys.ButtonY)
  assert(last=="help")
  msg.self.sprinting=false
  msg.self.fails=0
  msg.self.phase="run"
  msg.self.chaseStart=game.Workspace:GetServerTimeNow()-4
  update()
  render()
  local width=cut.Size.X.Offset
  cutDepth=24
  render()
  assert(cut.Size.X.Offset>=width*2-1)
  cutDepth=-24
  render()
  assert(not cut.Visible)
  local hold={KeyCode=keys.F}
  last=nil
  user.InputBegan:Fire(hold,false)
  render(.14)
  assert(mask.Visible and mask.BackgroundTransparency==0 and last==nil)
  press(keys.ButtonX)
  assert(last=="sprint")
  user.InputEnded:Fire(hold)
  render(1.1)
  assert(not mask.Visible and last=="sprint")
  last=nil
  press(keys.LeftShift)
  assert(last=="sprint")
  inputMode="touch"
  render()
  last=nil
  local touchBlink
  for _,btn in gui.FiveMinutes:GetChildren() do
   if btn:IsA("TextButton") and btn.Visible and btn.Text=="Parpadear" then touchBlink=btn end
  end
  assert(touchBlink)
  local finger={UserInputType=r.Enum.UserInputType.Touch}
  touchBlink.InputBegan:Fire(finger)
  render(.14)
  assert(mask.Visible and mask.BackgroundTransparency==0 and last==nil)
  user.InputEnded:Fire(finger)
  render(1.1)
  assert(not mask.Visible and not camera:FindFirstChild("BlinkFocus"))
  for _,btn in gui.FiveMinutes:GetChildren() do
   if btn:IsA("TextButton") and btn.Visible and btn.Text=="Correr" then
    btn.InputBegan:Fire({UserInputType=r.Enum.UserInputType.Touch})
   end
  end
  assert(last=="sprint")
  inputMode="gamepad"
  msg.self.sprinting=true
  update()
  render()
  last=nil
  press(keys.ButtonX)
  assert(last==nil)
  msg.self.sprinting=false
  local world=chapter.root.Chase
  local mark=strokes[6]
  local before=mark.Position
  local function elapsed(t)
   msg.self.chaseStart=game.Workspace:GetServerTimeNow()-t
   update()
   render(.01)
  end
  elapsed(0)
  local day=game.Lighting.Brightness
  elapsed(2.5)
  render(.06)
  assert(game.Lighting.Brightness<day and mark.Position~=before)
  assert(world:FindFirstChild("MissingRoad"))
  local missing,bank,cliff
  for _,v in world:GetChildren() do
   if v:IsA("BasePart") and math.abs(route.distance(v.CFrame.Position)-2105)<1 then
    if v.Name=="Asphalt" then missing=v end
    if v.Name=="Verge" then bank=v end
    if v.Name=="Cliff" then cliff=v end
   end
  end
  assert(missing and missing.Transparency==1)
  assert(bank.Transparency==1 and cliff.Transparency==1)
  local high=world.Barrier.CFrame.Position.Y
  test.services.GuiService.ReducedMotionEnabled=true
  elapsed(2.5)
  assert(game.Lighting.Brightness>1.5)
  test.services.GuiService.ReducedMotionEnabled=false
  local hit=world.WreckCollision
  root.Position=route.road(1985).Position
  render()
  local left=hit.CFrame.Position
  msg.self.mirrored=true
  update()
  render()
  assert(hit.CFrame.Position.X>left.X+10)
  -- Si los ojos ya estaban cerrados al llegar al corte, contar solo
  -- desde la entrada a la zona. Antes de ella no hay orden al servidor.
  do
   root.Position=route.road(2020).Position
   render()
   last=nil
   local early={KeyCode=keys.F}
   user.InputBegan:Fire(early,false)
   render(.33)
   assert(last==nil and mask.Visible)
   root.Position=route.road(2028).Position
   render()
   local blink=gui.FiveMinutes.Blink
   assert(last=="close", "El parpadeo anticipado no empezó al entrar en la zona de reparación")
   assert(blink.Progreso.Visible and blink.Progreso.Avance.Size.X.Scale<.01)
   last=nil
   render(.95)
   assert(last==nil and mask.Visible and blink.Text~="Soltar")
   user.InputEnded:Fire(early)
   assert(last=="cancel", "El tiempo previo al corte se contó como reparación")
   render(1.1)
   root.Position=route.road(2020).Position
   render()
   local trigger={KeyCode=keys.ButtonL2,UserInputType=r.Enum.UserInputType.Gamepad1}
   user.InputBegan:Fire(trigger,false)
   render(.16)
   root.Position=route.road(2028).Position
   render()
   assert(last=="close")
   render(1.21)
   assert(blink.Text=="Soltar" and mask.Visible)
   user.InputEnded:Fire(trigger)
   assert(last=="open")
   render(1.1)
  end
  root.Position=route.road(2038).Position
  render()
  press(keys.C)
  assert(last=="tap")
  render(1.4)
  msg.self.repaired=true
  root.Position=route.road(2117).Position
  render()
  root.Position=route.road(2110).Position
  render(.15)
  local middle=world.Barrier.CFrame.Position.Y
  assert(middle<high-1 and middle>high-4)
  render(.4)
  local pose=req(client.Chase).barrierPose
  for variant=0,2 do
   assert(pose(.46,variant).Position.Y>.05 and pose(.46,variant).Position.Y<.5)
   assert(pose(.56,variant).Position.Y<.001)
   assert(pose(.3,variant).RightVector.Y~=pose(.3,variant+1).RightVector.Y)
  end
  msg.self.phase="down"
  msg.self.fellAt=game.Workspace:GetServerTimeNow()
  root.Position=route.road(2220).Position
  update("stumble")
  render()
  assert(not world:FindFirstChild("MissingRoad") and missing.Transparency==0)
  assert(bank.Transparency==0 and cliff.Transparency==0)
  assert(world.Barrier.CFrame.Position.Y<high-5)
  for _,key in {keys.E,keys.ButtonX} do
   last=nil
   press(key)
   assert(last=="getUp")
  end
  inputMode="touch"
  render()
  last=nil
  for _,btn in gui.FiveMinutes:GetChildren() do
   if btn:IsA("TextButton") and btn.Visible and btn.Text:find("0/5") then
    btn.InputBegan:Fire({UserInputType=r.Enum.UserInputType.Touch})
   end
  end
  assert(last=="getUp")
  assert(gui.FiveMinutes.Primary.Progreso.Visible and gui.FiveMinutes.Primary.Progreso.Avance.Size.X.Scale==0)
  render(.25)
  local low=camera.CFrame.Position.Y
  assert(low>1.5 and low<2.1 and camera.DriverRight and camera.DriverLeft)
  assert(math.abs(camera.DriverRight.RightHand.CFrame.Position.Y-hand.Size.Z/2)<.02)
  -- Una respiración sobre ambas palmas. Los apoyos no se deslizan con los ojos.
  local palm0=camera.DriverRight.RightHand.CFrame.Position
  local palm1=camera.DriverLeft.LeftHand.CFrame.Position
  local floorView=camera.CFrame
  render(.32)
  assert((camera.CFrame.Position-floorView.Position).Magnitude>.005)
  assert((palm0-camera.DriverRight.RightHand.CFrame.Position).Magnitude<.002)
  assert((palm1-camera.DriverLeft.LeftHand.CFrame.Position).Magnitude<.002)
  msg.self.pushes=4
  update()
  render(.32)
  assert(math.abs(gui.FiveMinutes.Primary.Progreso.Avance.Size.X.Scale-.8)<.01)
  assert(camera.CFrame.Position.Y>low+.4)
  inputMode="gamepad"
  msg.self.phase="run"
  msg.self.stoodAt=game.Workspace:GetServerTimeNow()
  msg.self.fellAt=msg.self.stoodAt-1
  update()
  render()
  assert(not game.Workspace.Vapor:FindFirstChild("Mask"))
  render(.3)
  assert(camera.CFrame.Position.Y>low+1)
  render(3.8)
  assert(not camera:FindFirstChild("DriverRight") and not camera:FindFirstChild("DriverLeft"))
  root.Position=route.road(2364).Position
  render()
  root.Position=route.road(2380).Position
  render(.68)
  local palm=camera.DriverRight.RightHand
  local start=camera.CFrame:PointToObjectSpace(palm.CFrame.Position)
  render(.25)
  assert(start.X<0 and camera.CFrame:PointToObjectSpace(palm.CFrame.Position).X>0)
  assert(game.Lighting.FogEnd>34)
  render(.7)
  assert(not camera:FindFirstChild("DriverRight"))
  fog(0,24)
  assert(game.Workspace.Vapor:FindFirstChild("Mask"))
  assert(color.TintColor.B>color.TintColor.R and color.Saturation<0 and depth.FarIntensity==0)
 end
end
assert(#colorChanges==10 and color.Saturation>0)
assert(math.abs(game.Lighting.ClockTime-11.5)<.01 and math.abs(game.Lighting.Brightness-3.35)<.01)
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
 if d==1350 then fog(86,407.5) elseif d==2380 then fog(0,24) elseif d==2450 then fog(56,965.5)
 else assert(game.Lighting.FogEnd>24 and game.Lighting.FogEnd<205) end
end
for _,height in {308,345,450,316,2} do
 root.Position=route.foot+r.Vector3.new(0,height,0)
 render(1/120)
 if height==450 then fog(65,275) elseif height==2 then fog(64,1100) else fog(0,24) end
end
-- Activar la vista 34 solo al salir de la nube. La cámara es local y
-- no manda otra intención, ni desplaza al personaje en el servidor.
local bend=route.road(2401).Position+r.Vector3.new(0,3,0)
root.Position=bend
msg.self.cp=7
update()
render()
local standing=root.Position
last=nil
local sunlight=game.Lighting.Brightness
msg.self.phase="vista"
msg.self.vistaAt=game.Workspace:GetServerTimeNow()
update()
render()
assert(camera.CameraType==r.Enum.CameraType.Scriptable and camera.CFrame.Position~=framing.wall.origin)
render(3.55)
framed(framing.wall)
assert(game.Lighting.Brightness==0 and game.Lighting.Ambient==game.Lighting.OutdoorAmbient)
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
msg.self.phase="walk"
msg.self.vistaAt=nil
update()
render()
assert(camera.FieldOfView==75 and camera.CameraType==r.Enum.CameraType.Custom)
assert(game.Workspace.Vapor:FindFirstChild("Curtain") and hat.LocalTransparencyModifier==0)
fog(64,1100)
assert(sunlight>0 and game.Lighting.Brightness==sunlight)
root.Position=route.road(2480).Position
render()
press(keys.E)
assert(last==nil and camera.CameraType==r.Enum.CameraType.Custom)
inputMode="touch"
render()
for _,p in gui.FiveMinutes:GetChildren() do
 if p:IsA("TextButton") and p.Visible then assert(p.Text~="Mirar la casa") end
end
do
 local now=game.Workspace:GetServerTimeNow()
 local a={height=204,at=now,phase="climb",grips=0}
 msg.shared.climbers["42"]=a
 msg.self.phase="climb"
 root.Position=route.foot+r.Vector3.new(0,207,0)
 root.Anchored=true
 update()
 render(.08)
 local first=camera.CFrame
 local right=camera.DriverRight.RightHand
 local initial=right.CFrame
 assert(right.Color==hand.Color and right.LocalTransparencyModifier==0)
 assert(camera.DriverLeft.LeftHand.LocalTransparencyModifier==0 and hand.LocalTransparencyModifier==1)
 render(.18)
 assert((initial.Position-right.CFrame.Position).Magnitude>.1)
 assert(camera.CameraType==r.Enum.CameraType.Scriptable and camera.CFrame.Y>first.Y)
 assert(math.abs(first.RightVector.Y-camera.CFrame.RightVector.Y)>.01)
 test.services.GuiService.ReducedMotionEnabled=true
 render()
 assert(math.abs(camera.CFrame.RightVector.Y)<.001)
 test.services.GuiService.ReducedMotionEnabled=false
 a.phase="pause"
 msg.self.phase="pause"
 update()
 camera.CFrame=r.CFrame.Angles(0,math.pi,0)
 render()
 local stopped=camera.CFrame
 local grip=right.CFrame
 assert(stopped.LookVector.Z<0 and camera.CameraType==r.Enum.CameraType.Scriptable)
 render(.5)
 assert(stopped==camera.CFrame and right.CFrame==grip)
 r.implementMethod("Camera","GetRenderCFrame",function() return r.CFrame.Angles(0,math.pi,0) end)
 test.services.VRService.VREnabled=true
 render()
 assert(gui.FiveMinutes.Visor.Visible and gui.FiveMinutes.Visor.BackgroundTransparency==0)
 assert(not camera:FindFirstChild("DriverRight") and hand.LocalTransparencyModifier==0)
 test.services.VRService.VREnabled=false
 a.phase="hang"
 a.brokenAt=game.Workspace:GetServerTimeNow()
 a.at=a.brokenAt
 msg.self.phase="hang"
 update()
 render(.4)
 local ladder=wall.Ladder
 assert(gui.FiveMinutes.Subtitulo.Text:find("Alterna") and not gui.FiveMinutes.Agarre.Visible)
 assert(not gui.FiveMinutes.Primary.Visible and not gui.FiveMinutes.Secondary.Visible)
 assert(ladder["Peldaño.174"].Transparency==1 and ladder["Peldaño.175"].Transparency==0)
 assert(ladder["Larguero.006"].Transparency==1 and #ladder.Astillas:GetChildren()==52)
 assert(camera.CFrame.LookVector.Y<-.85)
 render(.5)
 local palm=camera.DriverLeft.LeftHand.CFrame
 local rung=ladder["Peldaño.175"].CFrame
 assert(math.abs(palm.Y-rung.Y)<.35 and palm.Z>rung.Z and palm.Z-rung.Z<.45)
 local left
 for _,button in gui.FiveMinutes:GetChildren() do
  if button:IsA("TextButton") and button.Visible and button.Text=="Izquierda" then left=button end
 end
 assert(left and gui.FiveMinutes.Agarre.Visible and not gui.FiveMinutes.Visor.Visible)
 local prompt=gui.FiveMinutes.Subtitulo
 assert(prompt.Text:find("Izquierda") and prompt.Text:find("0 / 8") and prompt.Text:find("6 s"))
 left.InputBegan:Fire({UserInputType=r.Enum.UserInputType.Touch})
 assert(last=="left")
 -- La pista avanza con la confirmación, incluso sin distinguir los colores.
 frame()
 assert(prompt.Text:find("Izquierda"))
 a.at=game.Workspace:GetServerTimeNow()
 a.grips=1
 update()
 frame()
 assert(prompt.Text:find("Derecha") and prompt.Text:find("1 / 8"))
 inputMode="gamepad"
 press(keys.ButtonY)
 assert(last=="right")
 press(keys.E)
 assert(last=="left")
 press(keys.R)
 assert(last=="right")
 render(1)
 assert(prompt.Text:find("Derecha") and prompt.Text:find("5 s"))
 assert(not ladder:FindFirstChild("Astillas") and ladder["Peldaño.174"].Transparency==1)
 a.phase="drop"
 msg.self.phase="drop"
 update()
 render(.05)
 assert(prompt.Text=="" and not gui.FiveMinutes.Agarre.Visible)
 assert(not camera:FindFirstChild("DriverLeft") and hand.LocalTransparencyModifier==0)
 a.phase="hang"
 msg.self.phase="hang"
 msg.self.cp=8
 root.Position=route.foot+r.Vector3.new(0,224,0)
 update()
 render()
 assert(not game.Workspace:FindFirstChild("Pradera"))
 root.Position=route.foot+r.Vector3.new(0,225,0)
 render()
 assert(game.Workspace.Pradera and wall.House.Puerta.Transparency==1)
 render(.1)
 assert(game.Workspace.Pradera.House and wall.Ladder["Peldaño.175"].Transparency==0)
 msg.self.cp=9
 a.phase="crest"
 a.at=game.Workspace:GetServerTimeNow()
 msg.self.phase="crest"
 update()
 render(.28)
 local lastRung=ladder["Peldaño.374"].CFrame.Y
 for _,part in {camera.DriverLeft.LeftLowerArm,camera.DriverRight.RightLowerArm} do
  assert(part.CFrame.Y-part.Size.Z/2>lastRung,"La manga atraviesa el último peldaño")
 end
 render(.12)
 assert(camera.DriverLeft.LeftHand.LocalTransparencyModifier==0 and camera.DriverRight.RightHand.LocalTransparencyModifier==0)
 assert(not gui.FiveMinutes.Agarre.Visible)
 render(2.15)
 assert(camera.CFrame.LookVector.Y<-.8 and camera.CFrame.LookVector.Z<0)
 render(2.45)
 assert(camera.CFrame.LookVector.Y>-.1 and camera.CFrame.LookVector.Z<-.98)
 assert((camera.CFrame.Position-route.checkpoints[11]).Magnitude<5)
 msg.shared.climbers["42"]=nil
 msg.self.phase="walk"
 update()
 render()
 assert(ladder["Peldaño.174"].Transparency==0 and camera.FieldOfView==75)
 assert(not camera:FindFirstChild("DriverLeft") and not camera:FindFirstChild("DriverRight"))
end
do
 local hills=req(shared.road.Hills)
 local map=game.Workspace.Pradera
 msg.self.cp=10
 update()
 assert(map.Este and map.Oeste and #map.Barrio:GetChildren()==16)
 local function at(x,y)
   root.Position=hills.hill(x,y,1)
   render(.13)
 end
 local head=part("Part","Head",avatar)
 head.LocalTransparencyModifier=1
 avatar.DescendantAdded:Fire(head)
 root.Position=route.checkpoints[11]+r.Vector3.yAxis*3
 msg.self.phase="doubt"
 msg.self.doubtAt=game.Workspace:GetServerTimeNow()
 update()
 render(1.1)
 assert(camera.CameraType==r.Enum.CameraType.Scriptable and camera.FieldOfView<26 and head.LocalTransparencyModifier==1)
 render(.55)
 assert(head.LocalTransparencyModifier==0 and hand.LocalTransparencyModifier==0 and camera.CFrame.Z>root.Position.Z+4)
 render(3.25)
 assert(head.LocalTransparencyModifier==1)
 msg.self.phase="walk"
 update()
 render()
 assert(camera.CameraType==r.Enum.CameraType.Custom and camera.FieldOfView==75)
 at(0,47.49)
 assert(map.Censura.Transparency==1)
 at(0,47.51)
 assert(map.Censura.Transparency==0)
 at(0,159.21)
 assert(map.Censura.Transparency==1)
 at(0,84)
 assert(map:FindFirstChild("Pisada") and map.Censura.Transparency==0)
 fog(530,1610)
 at(14.8,94)
 assert(map.Censura.Transparency==1)
 at(284,145)
 at(285,145)
 assert(not map:FindFirstChild("Anillos") and not map:FindFirstChild("Ciudad hundida"))
 at(320,151)
 assert(map:FindFirstChild("Anillos") and not map:FindFirstChild("Vigilia"))
 assert(map.Anillos.Talud.Transparency==0 and not map.Anillos.Talud.CanCollide)
 -- Las calles no admiten consultas físicas. Intersectar el rayo de cámara
 -- con sus cajas orientadas, sin contar la tapa del pozo ni el fondo lejano.
 local mouth=req(shared.appearances.road.Basin).mouth
 local function hitsStreet(target)
  local eye=camera.CFrame.Position
  for _,p in map.Anillos:GetChildren() do
   if p.Name~="Calle" or p.Transparency~=0 then continue end
   local start=p.CFrame:PointToObjectSpace(eye)
   local dir=p.CFrame:VectorToObjectSpace(target-eye)
   local a,b=(-p.Size/2-start)/dir,(p.Size/2-start)/dir
   local entry,exit=a:Min(b),a:Max(b)
   if math.max(0,entry.X,entry.Y,entry.Z)<=math.min(exit.X,exit.Y,exit.Z) then return true end
  end
  return false
 end
 msg.self.phase="overlook"
 msg.self.overlookAt=game.Workspace:GetServerTimeNow()
 camera.CFrame=r.CFrame.new(root.Position)
 update()
 render(.1)
 assert(camera.CameraType==r.Enum.CameraType.Scriptable)
 assert(map.Vigilia and #map.Vigilia:GetChildren()>90)
 assert(head.LocalTransparencyModifier==0 and camera.CFrame.X>root.Position.X)
 local palm=map.Vigilia.Palma.CFrame
 render(7)
 assert(camera.CFrame.LookVector.X>.51 and camera.CFrame.LookVector.Y<-.45)
 assert(hitsStreet(mouth+r.Vector3.new(90,-182,0)), "Cielo en la pared interior del pozo")
 assert(head.LocalTransparencyModifier==0 and map.Vigilia.Palma.CFrame~=palm)
 render(1.65)
 assert(camera.CFrame.Position.Y<hills.rim.Y-240 and head.LocalTransparencyModifier==1)
 render(2.6)
 assert(camera.CFrame.LookVector.Y>.73)
 render(5.92)
 assert(head.LocalTransparencyModifier==0 and camera.CFrame.Position.Y>hills.rim.Y+9)
 assert(camera.CFrame.LookVector.X>.55 and camera.CFrame.LookVector.Y<-.50)
 assert(hitsStreet(mouth+r.Vector3.new(90,-182,0)), "Pozo abierto al regresar al mirador")
end
-- En la prueba del mirador solo el primer fotograma orienta la cámara hacia la ciudad.
do
 local hills=req(shared.road.Hills)
 local lens=req(client.Lens).Lens.new()
 root.Position=hills.highField+r.Vector3.new(0,3.6,0)
 local s={phase="walk",cp=12}
 lens:update(camera,s,root)
 assert(camera.CFrame.LookVector:Dot((hills.rim-camera.CFrame.Position).Unit)>.999)
 camera.CFrame=r.CFrame.new(root.Position)
 lens:update(camera,s,root)
 assert(camera.CFrame.LookVector.Z<-.999)
end
inputMode="gamepad"
-- El fallo conserva el aviso sobre el fundido y deja de ofrecer pulsaciones.
msg.self.overlookAt=nil
msg.self.phase="down"
msg.self.chaseStart=game.Workspace:GetServerTimeNow()-20
msg.self.fellAt=game.Workspace:GetServerTimeNow()-.62
msg.self.stoodAt=nil
msg.self.cp=6
root.Position=route.road(2220).Position
update("stumble")
render()
msg.self.phase="missed"
update("tooLate")
render(1)
local noticed=false
for _,item in gui.FiveMinutes:GetChildren() do
 if item:IsA("TextLabel") and item.Text:find("Te alcanzó") then
  noticed=item.TextTransparency==0 and item.ZIndex>gui.FiveMinutes.Veil.ZIndex
 end
end
assert(noticed and #visibleActions()==0)
-- Retirar la escena solo al terminar el fundido, aunque falte el efecto de fin.
msg.self.phase="overlook"
msg.self.cp=12
msg.self.overlookAt=game.Workspace:GetServerTimeNow()-17
root.Position=req(shared.road.Hills).rim+r.Vector3.yAxis*3
update()
render(.4)
local lastField=game.Workspace.Pradera
assert(lastField.Anillos and lastField.Vigilia)
msg.self.phase="done"
update()
render(.1)
assert(not lastField.Parent and not game.Workspace:FindFirstChild("Vapor"))
-- Al reconstruir el personaje no se vuelve a instalar la escena.
player.Character=nil
render(2.7)
assert(#visibleActions()==0)
update("end")
render(6)
assert(not game.Workspace:FindFirstChild("Pradera"))
local credits=assert(gui.FiveMinutes:FindFirstChild("Creditos"))
assert(credits.Titulo.Text=="El otro lado" and credits.Capitulo.Text:find("CAPÍTULO 1"))
assert(credits.Titulo.TextTransparency==0 and #visibleActions()==1)
press(keys.E)
assert(last=="lobby")
player.Character=avatar
msg.self.returning=true
update()
render(5)
last=nil
press(keys.ButtonX)
assert(last==nil and #visibleActions()==0 and gui.FiveMinutes.Subtitulo.Text:find("Volviendo"))
msg.self.returning=nil
update("failed")
render(.1)
assert(gui.FiveMinutes.Subtitulo.Text:find("No se pudo") and credits.Titulo.Text=="El otro lado")
assert(not gui.FiveMinutes.FondoSubtitulo.Visible)
render(3.1)
assert(gui.FiveMinutes.Subtitulo.Text=="" and #visibleActions()==1)
assert(credits==gui.FiveMinutes.Creditos and credits.Titulo.TextTransparency==0)
local layers=0
for _,v in gui.FiveMinutes:GetChildren() do if v.Name=="Creditos" then layers+=1 end end
assert(layers==1)
press(keys.ButtonX)
assert(last=="lobby")
print("Cliente del capítulo · alarma, vista, teclado, mando, tacto, parpadeo, ambiente, censura, cámara del prado y final.")
