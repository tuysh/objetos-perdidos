-- El mismo guion mueve las articulaciones existentes de cada avatar.
local r = require("@lune/roblox")
local rt = require("../support/chapter-runtime")("game")
local game = rt.game
local track = rt.req(game.StarterPlayer.StarterPlayerScripts.Game.road.DriverPose)
local cf = r.CFrame
local v = r.Vector3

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
 local pose = track.DriverPose.new(avatar)
 local driver = {origin=root.CFrame}
 local function after(before,m)
  return before*m.C0*m.Transform*m.C1:Inverse()
 end
 for frame=1,552 do
  local sample=track.performanceAt(frame)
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
 pose:release()
 assert(neck.Transform==cf.identity and (not wrist or wrist.Transform==cf.identity))
end

check(false,1)
check(false,.85)
check(true,1)
