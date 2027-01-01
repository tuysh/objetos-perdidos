-- El mismo guion mueve las articulaciones existentes de cada avatar.
local r = require("@lune/roblox")
local rt = require("../support/chapter-runtime")("game")
local game = rt.game
rt.test.services.GuiService={ReducedMotionEnabled=false}
rt.test.services.VRService={VREnabled=false}
local track = rt.req(game.StarterPlayer.StarterPlayerScripts.Game.road.DriverPose)
local hands = rt.req(game.StarterPlayer.StarterPlayerScripts.Game.road.DriverHands)
local cf = r.CFrame
local v = r.Vector3
local journey = rt.req(game.ReplicatedStorage.Game.road.Journey)
local car = rt.req(game.ReplicatedStorage.Game.Config).ROAD.car

-- El desenfoque del parpadeo dura un segundo. Con las llaves recién
-- aparecidas la mirada se adelanta a la mano, incluso saltando cuadros.
local function discovery(rate, reduced)
 local driver={phase="ignition",carStart=42,search=true,inserted=false}
 local function frame(t) return journey.carFrame(driver,42+t) end
 local previous=car.wait
 local ring=track.performanceAt(car.wait).key.Position
 local touch,crank,first
 for i=0,rate*9 do
  local t=i/rate
  local f=frame(t)
  assert(f>=previous and f-previous<31/rate)
  previous=f
  if f>=car.crank then crank=t break end
  if f>=car.grip and not touch then touch=t end
  if f>car.grip then continue end
  local take=track.driverTake(f,driver,reduced)
  if take.rightWeight>0 and not first then first=t end
  if reduced then assert(take.attention==0 and take.recoil==0) end
  if t<=2 then
   assert(not take.right and take.rightWeight==0 and (ring-take.key.Position).Magnitude<.001)
  end
  if t>=1.75 and t<=2 then
   assert(take.eyes.LookVector:Dot((ring-take.eyes.Position).Unit)>.99)
  end
 end
 assert(first>2 and first<2.3 and math.abs(touch-80/24)<=1/rate)
 assert(math.abs(crank-(80+car.crank-car.grip)/24)<=1/rate)
 -- Se frena antes de tocar el aro. No se congela la toma tras recogerlo.
 assert(frame(3)-frame(2.8)<1 and frame(2.6)-frame(2.4)>2)
 assert(math.abs(frame(5)-frame(4)-car.fps)<.001)
 driver.search=false
 assert(frame(0)==car.keys and math.abs(frame(19/24)-car.grip)<.001)
 driver.inserted=true
 local start=track.driverTake(frame(0),driver,reduced)
 local seated=track.performanceAt(car.search)
 assert(start.eyes.LookVector:Dot(seated.eyes.LookVector)>.9999)
 assert((start.left.Position-seated.left.Position).Magnitude<.001)
 assert(not start.right and (start.key.Position-ring).Magnitude>1)
end
for _,rate in {30,60,120} do
 discovery(rate,false)
 discovery(rate,true)
end

local function make(class, name, parent)
 local obj = r.Instance.new(class)
 obj.Name, obj.Parent = name, parent
 return obj
end

local function check(classic, scale)
 local avatar = make("Model","Avatar",game.Workspace)
 local hp = make("Humanoid","Humanoid",avatar)
 hp.Health, hp.HipHeight = 100, 2*scale
 hp.RigType = if classic then r.Enum.HumanoidRigType.R6 else r.Enum.HumanoidRigType.R15
 local root = make("Part","HumanoidRootPart",avatar)
 root.Size,root.CFrame = v.new(2,2,1),cf.new(1,3,-25)
 local function motor(name, a, b)
  local m = make("Motor6D",name,root)
  m.C0, m.C1 = a or cf.identity, b or cf.identity
  m.Transform = cf.identity
  return m
 end
 local base = motor(if classic then "RootJoint" else "Root")
 local neck = motor("Neck")
 local shoulder = motor(if classic then "Right Shoulder" else "RightShoulder",cf.new(1.15,.5,0),cf.new(0,.4,0))
 local leg = motor(if classic then "Left Hip" else "LeftHip")
 local elbow,wrist,waist
 if not classic then
  waist=motor("Waist",cf.new(0,.25,0),cf.new(0,-.45,0))
  elbow=motor("RightElbow",cf.new(0,-.43*scale,0),cf.new(0,.4*scale,0))
  wrist=motor("RightWrist",cf.new(0,-.43*scale,0),cf.new(0,.19,0))
  motor("LeftKnee")
 end
 local camera = make("Camera","DriverCamera",game.Workspace)
 local view = hands.DriverHands.new()
 for _,side in {"Left","Right"} do
  for _,piece in if classic then {" Arm"} else {"Hand","LowerArm","UpperArm"} do
   local part=make("Part",side..piece,avatar)
   part.Size=v.new(.65,.6,.65)*scale
   part.Archivable=true
   part.Transparency,part.LocalTransparencyModifier=1,1
  end
 end
 local function contact(side,goal,weight)
  local model=camera:FindFirstChild("Driver"..side)
  if not goal or weight==0 then assert(not model) return end
  local part=model[side..(if classic then " Arm" else "Hand")]
  local tip=part.CFrame:PointToWorldSpace(v.new(0,if classic then -part.Size.Y/2 else 0,0))
  assert((tip-goal.Position).Magnitude<.001)
  assert(part.Transparency==0 and math.abs(part.LocalTransparencyModifier-(1-weight))<.001)
  assert(part.Anchored and not part.CastShadow and not part.CanCollide and not part.CanTouch)
  if not classic then
   local forearm=model[side.."LowerArm"]
   local wrist=forearm.CFrame:PointToWorldSpace(v.new(0,-forearm.Size.Y/2,0))
   assert((wrist-part.CFrame:PointToWorldSpace(v.new(0,part.Size.Y/2,0))).Magnitude<.001)
  end
 end
 local pose = track.DriverPose.new(avatar)
 local driver = {origin=root.CFrame}
 local function after(before,m)
  return before*m.C0*m.Transform*m.C1:Inverse()
 end
 for frame=1,552 do
  local sample=track.performanceAt(frame)
  camera.CFrame=sample.eyes
  view:update(camera,avatar,sample)
  contact("Right",sample.right,sample.rightWeight)
  contact("Left",sample.left,sample.leftWeight)
  pose:apply(driver,sample)
  local pelvis = after(root.CFrame,base)
  assert(pelvis.Position.Magnitude < 40 and neck.Transform.LookVector.Magnitude > .99)
  if frame==301 or frame==367 or frame==261 or frame==19 then
   assert(shoulder.Transform~=cf.identity)
   if wrist then
    local hand=after(after(after(after(pelvis,waist),shoulder),elbow),wrist)
    local error=(hand.Position-sample.right.Position).Magnitude
    assert(error<.02, "Mano fuera del blanco en el fotograma "..frame.." a escala "..scale)
   end
  end
  if frame==209 then assert(leg.Transform~=cf.identity and pelvis.Position.Y<2.7) end
 end
 -- La cámara avanza con las manos. La palma que sostiene el cuerpo
 -- conserva el mismo peldaño durante el primer medio ciclo.
 local climb=rt.req(game.StarterPlayer.StarterPlayerScripts.Game.road.Climb)
 -- Proyectar los apoyos sobre la pantalla real. El doble de WorldToViewportPoint
 -- de la prueba de interfaz devuelve siempre el centro.
 local lens=climb.Climb.new()
 local a={height=204.6,at=0,phase="climb",grips=0}
 camera.FieldOfView=75
 for _,size in {r.Vector2.new(1372,489),r.Vector2.new(1280,720),r.Vector2.new(720,1280)} do
  camera.ViewportSize=size
  for i=0,48 do
   local sample=climb.sampleClimb(a,i/72)
   lens:view(camera,sample)
   local targets=climb.climbHands(sample)
   view:update(camera,avatar,targets)
   contact("Left",targets.left,1)
   contact("Right",targets.right,1)
   for _,goal in {targets.left,targets.right} do
    local at=camera.CFrame:PointToObjectSpace(goal.Position)
    local half=-at.Z*math.tan(math.rad(camera.FieldOfView/2))
    assert(math.abs(at.Y)<half*.95 and math.abs(at.X)<half*size.X/size.Y*.95,"Mano fuera de cuadro")
   end
  end
  lens:view(camera,nil)
 end
 view:release()
 local function hold(phase,at,atHeight,count)
  local a={height=atHeight,at=0,phase=phase,grips=count or 0,brokenAt=0}
  local take=climb.sampleClimb(a,at)
  root.CFrame=cf.new(take.origin)
  pose:climb(take)
  assert(take.eyes.LookVector.Z<0 and neck.Transform.LookVector.Magnitude>.99)
  assert(leg.Transform~=cf.identity and shoulder.Transform~=cf.identity)
  return take
 end
 local start=hold("climb",0,207)
 local half=hold("climb",.25,207)
 assert((start.right.palm.Position-half.right.palm.Position).Magnitude<.001)
 assert(half.left.palm.Y>start.left.palm.Y+1.6)
 local snap=hold("hang",.4,207)
 assert(snap.eyes.LookVector.Y<-.85)
 local t1=hold("hang",1,207)
 local t2=hold("hang",1,207,4)
 assert(t2.origin.Y>t1.origin.Y+1.1 and t2.left.palm.Y>t1.left.palm.Y+2)
 hold("pull",.7,208.45,8)
 hold("drop",.3,207)
 local bent=hold("crest",2.4,444.6)
 local tired=hold("crest",3.1,444.6)
 assert(bent.pitch<-.8 and math.abs(tired.bob-bent.bob)>.025)
 local acting=rt.req(game.StarterPlayer.StarterPlayerScripts.Game.road.LastLook)
 pose:react(acting.gesture(1.92,false))
 local right=neck.Transform
 pose:react(acting.gesture(3.14,false))
 assert(right.LookVector.X>.4 and neck.Transform.LookVector.X<-.4)
 assert(shoulder.Transform~=cf.identity)
 if wrist then assert(wrist.Transform~=cf.identity) end
 pose:react(acting.gesture(4.54,true))
 assert(neck.Transform.LookVector.Y<-.15)
 view:update(camera,avatar,track.performanceAt(391))
 assert(camera.DriverLeft and camera.DriverRight)
 view:release()
 assert(#camera:GetChildren()==0)
 pose:release()
 assert(neck.Transform==cf.identity and (not wrist or wrist.Transform==cf.identity))
 local stop=rt.req(game.ReplicatedStorage.Game.road.Stop)
 local passenger=rt.req(game.StarterPlayer.StarterPlayerScripts.Game.road.Passenger).PassengerPose.new(avatar)
 local lastBank
 for frame=0,336,.5 do
  local sample=stop.stopAt(frame)
  local eyes=sample.eyes(false)
  local steady=sample.eyes(true)
  assert(eyes.Y>=.4 and (eyes.Position-sample.origin.Position).Magnitude<3)
  assert(math.abs(steady.RightVector.Y)<.001 and (eyes.LookVector-steady.LookVector).Magnitude<.001)
  root.CFrame=sample.origin
  passenger:apply(sample)
  local body=after(root.CFrame,base)
  assert(math.abs(body.Position.Y-sample.origin.Y)<.4)
  if frame==0 then assert(math.abs(leg.Transform.LookVector.Y)>.95) end
  if frame>=72 and frame<=104 then
   -- La cadera sigue girando hasta tocar el suelo, sin frenarse ni invertir el giro.
   local bank=sample.angle(5)
   if lastBank then assert(bank>lastBank and bank-lastBank<math.rad(12)) end
   lastBank=bank
   if frame==83 or frame==92 then
    -- Ejes mundiales de La_parada.blend al pasar sobre el techo y al salir del giro.
    local torso=if waist then after(body,waist) else body
    local arm=after(torso,shoulder)
    local thigh=after(body,leg)
    local armUp=if frame==83 then v.new(.224,.091,.970) else v.new(.104,.003,-.995)
    local thighUp=if frame==83 then v.new(-.987,.122,.108) else v.new(.007,.968,-.249)
    assert((arm.UpVector-armUp).Magnitude<.002 and (thigh.UpVector-thighUp).Magnitude<.002)
    if elbow then
     local forearm=after(arm,elbow)
     local up=if frame==83 then v.new(.619,.755,-.217) else v.new(-.290,-.539,-.791)
     assert((forearm.UpVector-up).Magnitude<.002)
    end
   end
  end
  if frame==122 then assert(body.UpVector.Z<-.99 and body.Y<.6) end
  if frame==199 and elbow then assert(elbow.Transform.LookVector.Y>.95) end
  if frame==336 then assert(body.UpVector.Y>.999 and body.Y>2.6) end
 end
 passenger:release()
 assert(leg.Transform==cf.identity and base.Transform==cf.identity and neck.Transform==cf.identity)
end

check(false,1)
check(false,.85)
check(true,1)

-- Durante las ocho decisiones importa ver las dos manos. Antes de la primera
-- el personaje mira la rotura y después de la última busca el apoyo del pie.
do
 local climb=rt.req(game.StarterPlayer.StarterPlayerScripts.Game.road.Climb)
 local config=rt.req(game.ReplicatedStorage.Game.Config).ROAD
 local ascent=rt.req(game.ReplicatedStorage.Game.road.Ascent)
 local lens=climb.Climb.new()
 local camera=make("Camera","GripCamera",game.Workspace)
 camera.FieldOfView=75
 local total=0
 for _,reduced in {false,true} do
  rt.test.services.GuiService.ReducedMotionEnabled=reduced
  for _,ratio in {2/5,375/812,9/16,3/4,1,16/9,21/9} do
   camera.ViewportSize=r.Vector2.new(1000*ratio,1000)
   for count=0,config.grips-1 do
    local interval=config.hold/config.grips
    local start=config.slip+count*interval
    local a={height=ascent.catchHeight,at=start,phase="hang",grips=count,brokenAt=0}
    for step=0,44 do
     local sample=climb.sampleClimb(a,start+interval*step/45)
     lens:view(camera,sample)
     local hands=climb.climbHands(sample)
     for _,goal in {hands.left,hands.right} do
      local p=camera.CFrame:PointToObjectSpace(goal.Position)
      local half=-p.Z*math.tan(math.rad(camera.FieldOfView/2))
      assert(math.abs(p.X)<half*ratio*.95 and math.abs(p.Y)<half*.95,
       "Mano fuera de cuadro en el apoyo "..(count+1).." con proporción "..ratio)
      total+=1
     end
    end
   end
   lens:view(camera,nil)
   assert(camera.CameraType==r.Enum.CameraType.Custom and camera.FieldOfView==75)
  end
 end
 rt.test.services.GuiService.ReducedMotionEnabled=false
 camera:Destroy()
 print("Escalera ·",total,"proyecciones de las palmas durante el agarre, con y sin movimiento reducido.")
end
