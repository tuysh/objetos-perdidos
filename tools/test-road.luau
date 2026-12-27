-- npm run build && lune run tools/test-road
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
local party = { "A","B","C","D" }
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
local effects = {}
r.implementMethod("RemoteEvent","FireClient",function(remote, p, msg)
  if remote.Name ~= "RoadUpdate" then return end
  status[p] = snapshot(msg)
  if msg.effect then effects[p] = msg.effect end
end)
rt.test.services.TweenService = { Create=function(_,p,_,goal)
  return { Play=function() p.CFrame=goal.CFrame end }
end }
req(game.ServerScriptService.Game.main)
local route = req(S.road.Route)
local world = game.Workspace.CincoMinutos
local point, road = route.point, route.road
local net = game.ReplicatedStorage.Remotes.RoadIntent.OnServerEvent
local function step(dt)
 task.wait(dt)
 game:GetService("RunService").Heartbeat:Fire(dt)
end
local function move(p,pos)
 local root = p.Character.PrimaryPart
 root.CFrame=r.CFrame.new(pos)
 root.Position=pos
 step(.1)
end
local function send(p,op)
 net:Fire(p,op)
 step(.32)
end
local function blink(p,key,pos)
 move(p,pos)
 send(p,"close")
 step(.9)
 send(p,"open")
 assert(status[p].shared.restored[key], key)
end
assert(not game.StarterPlayer:FindFirstChild("StarterCharacter") and not game.Workspace:FindFirstChild("Dream"))
assert(#route.checkpoints==11 and #route.axis>200)
for i=1,2620 do assert(math.abs(route.distance(road(i).Position)-i)<.01) end
assert(world.Room0.Despertador and world.Room1.Despertador and world.Room2 and world.Room3)
assert(not world:FindFirstChild("First") and not world:FindFirstChild("Second"))
-- Prueba los tableros reales de la escena ensamblada, independientemente de las posiciones simuladas.
local function floors()
 local slabs = {}
 for _,p in world:GetDescendants() do
  if p:IsA("BasePart") and p.CanCollide and p.CFrame.UpVector.Y > .999 then
   local top = p.CFrame.Position.Y + p.Size.Y/2
   if top >= -1 and top < 451 then
    table.insert(slabs,{frame=p.CFrame,top=top,w=p.Size.X/2,z=p.Size.Z/2})
   end
  end
 end
 return function(v)
  for _,slab in slabs do
   if math.abs(v.Y-slab.top) < .8 then
    local localPoint=slab.frame:PointToObjectSpace(v)
    if math.abs(localPoint.X)<=slab.w and math.abs(localPoint.Z)<=slab.z then return true end
   end
  end
  return false
 end
end
local support=floors()
for i,v in route.checkpoints do assert(support(v),"Falta apoyo en CP "..i) end
for _,gap in {{1490,1522},{1660,1704}} do
 for d=gap[1]+1,gap[2]-1 do
  for _,x in {-8,0,8} do assert(not support(road(d)*point(x,0)),"Vano tapado "..d) end
 end
end
for _,x in {-17,17} do assert(not support(point(-18.87+x,982))) end
local service=route.trace(req(S.road.Survey).Survey.Service)
for i=2,#service do
 for j=0,10 do
  local pos=service[i-1].p:Lerp(service[i].p,j/10)
  assert(support(pos))
  local v=world.Crash.Rubble.CFrame:PointToObjectSpace(pos)
  assert(math.abs(v.X)>22.6 or math.abs(v.Z)>7.6, "Derrumbe en el paso "..tostring(pos))
 end
end
assert(game.StarterPlayer.LoadCharacterAppearance)
for _,p in people do send(p,"ready") end
send(a,"alarm")
assert(not status[a].self.quiet)
step(4)
assert(effects[a]=="alarm")
send(a,"alarm")
send(a,"stand")
assert(status[a].self.phase=="room" and not status[b].self.quiet)
move(a,point(-568,183,94))
send(a,"curtains")
assert(not world.Room0:FindFirstChild("Curtain"))
move(a,point(-572,191,94))
send(b,"alarm")
send(a,"sleep")
send(b,"sleep")
step(2)
assert(status[a].self.cp==0 and status[b].self.cp==0)
for _,bad in {true,42,{},0/0,"stamp","knock","engine","open"} do send(a,bad) end
assert(not status[a].shared.engine and not status[a].shared.stamp)
move(a,road(162).Position)
step(.61)
assert(effects[a]=="motor")
send(a,"engine")
assert(status[b].shared.engine)
blink(a,"Sun",point(1,25,3))
move(b,road(797).Position)
step(.62)
assert(math.abs(b.Character.PrimaryPart.Position.X-38)<.1)
move(a,point(46,457,4))
send(a,"close")
send(a,"open")
assert(not status[a].shared.restored.Bench)
send(a,"tap")
step(1.25)
assert(world.Bench)
send(a,"sit")
assert(status[b].shared.route and world.Road.Fork)
send(a,"rise")
move(a,point(-38,755,3))
move(a,road(844).Position)
assert(status[a].self.cp==2)
send(b,"join")
step(.55)
assert(status[b].self.cp==2)
blink(a,"Boat",point(15,883,4))
players.PlayerRemoving:Fire(a)
a.Parent=nil
move(b,point(-19,886,3))
send(b,"stamp")
assert(status[b].shared.stamp and not world.Rest.Barrier:FindFirstChild("Closed"))
move(b,road(1060).Position)
blink(b,"Mirror",point(-20,1159,3))
for i=1,3 do
 send(b,"mirror")
 assert(status[b].shared.angle==i%3 and (world.Mirror:FindFirstChild("Stripe")~=nil)==(i==2))
end
move(b,road(1415).Position)
move(b,point(-34,1440,-16))
step(.6)
assert(status[b].self.cp==4 and b.Character.PrimaryPart.Position.Y>0)
blink(b,"First",road(1486).Position)
move(b,road(1578).Position)
blink(b,"Second",point(-5,1532,3))
assert(world.First.Asphalt.CanCollide and world.Second.Asphalt.CanCollide)
support=floors()
for i=1452*4,1720*4 do
 for _,x in {-8,0,8} do
  assert(support(road(i/4)*point(x,0)), "Falta colisión en puente "..(i/4).." x "..x)
 end
end
move(b,road(1801).Position)
assert(status[b].self.phase=="warning")
players.PlayerRemoving:Fire(b)
b.Parent=nil
step(8)
b.Parent=players
players.PlayerAdded:Fire(b)
step(12)
send(b,"ready")
assert(status[b].self.phase=="warning" and status[b].self.fails==0)
step(3.1)
assert(status[b].self.phase=="run" and b.Character.Humanoid.WalkSpeed==18)
step(5)
step(.6)
assert(status[b].self.fails==1 and status[b].self.phase=="warning")
step(2)
for i=1,340 do move(b,road(1800+i*1.8).Position) end
assert(status[b].self.cp==7 and b.Character.Humanoid.WalkSpeed==10)
move(b,route.foot+point(0,0,3))
assert(status[b].self.phase=="climb")
step(25)
assert(status[b].self.cp==8)
send(b,"pause")
local h=b.Character.PrimaryPart.Position.Y
step(3)
assert(b.Character.PrimaryPart.Position.Y==h)
send(b,"resume")
step(25)
assert(status[b].self.cp==9)
step(25)
assert(status[b].self.cp==10 and not b.Character.PrimaryPart.Anchored)
move(b,point(-11,2581,455))
send(b,"knock")
assert(status[b].self.phase=="done" and status[people[3]].self.phase=="bed")
print("Cinco minutos más · ocho escenarios, cuatro avatares, desvío, barco compartido, puente, huida y ascenso.")
