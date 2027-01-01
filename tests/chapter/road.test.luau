local r = require("@lune/roblox")
local rt = require("../support/chapter-runtime")("game", true)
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
local journeys = {}
local reject = false
local failedReturns = 0
rt.test.overrides.warn = function(tag, player, problem)
 if tag=="[RoadServer]" and player==b.Name then
  assert(problem and #journeys>0)
  failedReturns+=1
 else
  warn(tag,player,problem)
 end
end
r.implementMethod("TeleportService", "TeleportAsync", function(_, place, people)
 table.insert(journeys, {place=place,people=people})
 if reject then error("fallo simulado") end
end)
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
	hp.HipHeight = 2
	hp.RigType = r.Enum.HumanoidRigType.R15
	hp.Sit = false
	hp.FloorMaterial = r.Enum.Material.Grass
	local root = part("Part", "HumanoidRootPart", m)
	root.Size=r.Vector3.new(2,2,1)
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
rt.test.services.TweenService = { Create=function(_,p,timing,goal)
  local finished=rt.signal()
  return { Completed=finished, Play=function()
    task.delay(timing.Time,function()
      p.CFrame=goal.CFrame
      finished:Fire(r.Enum.PlaybackState.Completed)
    end)
  end }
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
local meshes=0
for _,mesh in game.ServerStorage.ChapterFBX:GetDescendants() do
 if mesh:IsA("MeshPart") then
  meshes+=1
  assert(mesh.Anchored and not mesh.CanCollide and not mesh.CanTouch and not mesh.CanQuery)
  assert(mesh.MeshContent.Uri and mesh.TextureContent.Uri,mesh.Name)
 end
end
assert(meshes==98 and world:GetAttribute("ImportedRoad"))
assert(world.Wake.Car.FBX.Cristal_001.Transparency>.6 and world.Wake.Car.FBX.Cristal_001.Transparency<.8)
assert((world.Wake.Car.FBX.Cuerpo_001.CFrame.Position-point(6.55,24,3)).Magnitude<2)
for _,car in {world.Wake.Car,world.Chase.Wreck} do
 assert(#car.Contact.SurfaceGui:GetChildren()==6 and not car.Contact.CanCollide)
end
assert(world.Room0.FBX.Cortinas_Cuerpo_001.DoubleSided and world.Room0.FBX.Cortinas_Cuerpo_002.DoubleSided)
assert(world.Room0.LED_horizontal.Material==r.Enum.Material.Neon and world.Room0["LED_horizontal.002"].Transparency==1)
assert(#world.Room0.FBX:GetChildren()==30 and world.Room0.AspaFBX:IsA("MeshPart"))
assert(math.abs(world.Room1.FBX.Cuarto_Cuerpo_001.CFrame.Y-world.Room0.FBX.Cuarto_Cuerpo_001.CFrame.Y-120)<0.01)
assert(#world.Wake.Car.FBX:GetChildren()==7 and not world:FindFirstChild("Sun"))
assert(world.RoadFBX.Arcen_006.Material==r.Enum.Material.Grass)
assert(#world.RoadFBX:GetChildren()==37 and world.Wake.Asphalt.Transparency==0 and world.Wake.Asphalt.CanCollide)
local ink=0
for _,p in world.Rest.Office:GetChildren() do
 if p.Name=="Print" then ink+=1 end
end
assert(ink==2 and not world.Wake.Car:FindFirstChild("Print"))
local pane=world.Wall.House.Mosquitero.Pane
assert(not pane.CanCollide and not pane.CanQuery and not pane.CastShadow)
assert(world.Rest.Office.FBX.Soda and world.Rest.Office.Recibo and world.Rest.Office.Mango)
assert(world.Rest.Tables.FBX.Cuerpo_001 and world.Rest.Tables.Mesa and world.Rest.Tables["Número"]:FindFirstChildOfClass("SurfaceGui"))
assert(world.Crash.Stripe.Transparency==0 and world.Crash.Stripe.CFrame.Y>0.723)
assert(world.Crash.Maintenance and world.Crash.Service.CanCollide and world.Crash.Service.Transparency==1)
assert(world.Road.Stop.FBX and world.Rest.Phone.FBX and #world.Chase.Wreck.FBX:GetChildren()==6)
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
-- Distintos instantes de carga. El tercero aún no ha iniciado el reloj.
send(a,"ready")
send(a,"alarm")
assert(not status[a].self.quiet)
step(2)
send(b,"ready")
send(people[4],"ready")
step(1)
assert(effects[a]=="alarm" and not effects[b])
send(a,"sleep")
send(a,"stand")
assert(status[a].self.phase=="bed")
step(2.5)
assert(status[a].self.quiet and not status[b].self.quiet)
-- Los antiguos botones no interrumpen la toma ni adelantan el traslado.
local started=status[a].self.introAt
for _,op in {"stand","sleep","curtains"} do
 send(a,op)
 assert(status[a].self.phase=="bed" and status[a].self.introAt==started)
 assert(a.Character.PrimaryPart.Anchored and effects[a]=="alarm")
end
step(.9)
assert(effects[a]=="sleep" and status[a].self.cp==-1)
-- B completa la misma secuencia sin tocar nada.
step(2.7)
assert(effects[b]=="sleep" and status[b].self.quiet)
step(2)
assert(status[a].self.cp==0 and status[b].self.cp==0)
assert(status[b].self.phase=="waking" and b.Character.Humanoid.WalkSpeed==0)
send(b,"close")
send(b,"join")
assert(status[b].self.phase=="waking" and not b.Character.Humanoid.AutoRotate)
step(6)
assert(status[b].self.phase=="walk" and status[b].self.introAt==nil)
assert(b.Character.Humanoid.WalkSpeed==10 and b.Character.Humanoid.AutoRotate)
for _,bad in {true,42,{},0/0,"stamp","knock","engine","open"} do send(a,bad) end
assert(not status[a].shared.engine and not status[a].shared.stamp)
move(a,road(162).Position)
step(.61)
assert(effects[a]=="motor")
-- Motor solo en la puerta del conductor. Tampoco se puede activar desde el techo.
for _,pos in {point(11,25,3),point(1,21,3),point(1,30,3),point(3,25,7),point(-2,25,3)} do
 move(a,pos)
 send(a,"engine")
 assert(status[a].self.phase=="walk" and not status[a].self.entered)
end
local driver=point(1,25,3)
move(a,driver)
move(b,driver)
local previous=effects[a]
send(a,"horn")
send(a,"tap")
step(1.3)
assert(effects[a]==previous and not status[a].shared.restored.Sun)
send(a,"engine")
assert(status[a].self.phase=="car" and status[a].self.search and a.Character.PrimaryPart.Anchored)
send(b,"engine")
assert(status[b].self.phase=="walk" and status[b].shared.driver.id==a.UserId)
step(9)
assert(status[a].self.phase=="keys" and a.Character.Humanoid.Sit and not world:FindFirstChild("Sun"))
send(a,"close")
send(a,"open")
assert(not status[b].shared.engine and not status[a].shared.restored.Sun)
send(a,"tap")
step(1.3)
assert(world.Sun.Llavero_001:IsA("MeshPart") and status[a].self.phase=="ignition" and not status[b].shared.engine)
-- La llave acaba de aparecer. Ambos clientes reciben el mismo reloj
-- y el motor sigue parado incluso al tiempo del intento antiguo.
local journey=req(S.road.Journey)
local start=status[a].self.carStart
assert(status[b].shared.driver.carStart==start and status[b].shared.driver.search)
assert(journey.carFrame(status[b].shared.driver,start+1)<242)
step(5.4)
assert(effects[a]~="engine" and not status[b].shared.engine and a.Character.Humanoid.Sit)
step(2.55)
assert(effects[a]=="engine" and not status[b].shared.engine)
step(1.7)
assert(status[b].shared.engine)
step(6)
assert(status[a].self.phase=="walk" and not a.Character.PrimaryPart.Anchored and not a.Character.Humanoid.Sit)
move(a,driver)
send(a,"engine")
assert(status[a].self.phase=="walk" and not status[b].shared.driver)
-- El segundo participante encuentra la llave en el contacto.
send(b,"engine")
assert(status[b].self.phase=="car" and not status[b].self.search and status[b].self.inserted)
step(4.2)
assert(status[b].self.phase=="ignition" and status[a].shared.driver.inserted)
step(1.4)
assert(effects[b]=="engine" and status[b].self.phase=="ignition")
step(7.7)
assert(status[b].self.phase=="walk" and not status[a].shared.driver)
move(b,road(797).Position)
step(.62)
assert(math.abs(b.Character.PrimaryPart.Position.X-38)<.1 and effects[b]=="loop")
effects[b]=nil
move(b,road(797).Position)
step(.62)
assert(effects[b]=="loop" and not status[b].shared.route)
assert(world.Bench.FBX and not world.Bench:FindFirstChild("Plano_de_rutas"))
send(a,"sit")
assert(status[a].self.phase=="walk")
move(a,point(46,457,4))
send(a,"tap")
step(1.25)
assert(not status[a].shared.restored.Bench and not world.Road:FindFirstChild("Fork"))
-- Si el pasajero sale antes de terminar, el grupo conserva la parada.
local guest=people[4]
move(guest,point(46,457,4))
send(guest,"sit")
send(a,"sit")
assert(status[a].self.phase=="walk" and status[b].shared.passenger.id==guest.UserId)
step(2.6)
send(guest,"close")
step(1.3)
send(guest,"advance")
assert(world.PassingSedan and not status[b].shared.route)
players.PlayerRemoving:Fire(guest)
guest.Parent=nil
assert(not world:FindFirstChild("PassingSedan") and not status[b].shared.passenger and not status[a].shared.route)
send(a,"sit")
assert(status[a].self.phase=="bench" and a.Character.Humanoid.Sit and a.Character.PrimaryPart.Anchored)
assert(status[b].shared.passenger.id==a.UserId and not status[b].shared.route)
send(a,"close")
send(a,"advance")
assert(status[a].self.phase=="bench")
step(2)
send(a,"close")
send(a,"open")
send(a,"advance")
assert(status[a].self.phase=="boarding" and not status[b].shared.route)
step(.5)
send(a,"advance")
assert(status[a].self.phase=="impact" and not a.Character.Humanoid.Sit and world.PassingSedan)
local started=status[b].shared.passenger.start
local function atStop(f)
 step(started+f/24-game.Workspace:GetServerTimeNow())
 return a.Character.PrimaryPart.Position
end
send(a,"cancel")
send(a,"rise")
send(a,"join")
send(a,"advance")
assert(status[a].self.phase=="impact" and status[b].shared.passenger.start==started)
local contact=atStop(72)
assert((contact-point(34.15,463.66,3)).Magnitude<.01)
local car=world.PassingSedan.PrimaryPart
local front=car.CFrame:PointToWorldSpace(r.Vector3.new(0,3,-8.4))
assert((front-contact).Magnitude<.25)
assert(not car.CanCollide and not car.CanTouch and car.Anchored)
assert(atStop(87).Y>8)
local fallen=atStop(122)
assert(fallen.Y<.6 and (fallen-contact).Magnitude>38)
assert(atStop(145).Y<.6)
assert(atStop(199).Y>atStop(206).Y)
assert(atStop(228).Y>1.5 and atStop(310).Y>2.9)
assert(not status[b].shared.route and not world.Road:FindFirstChild("Fork"))
atStop(337)
assert(status[a].self.phase=="walk" and not a.Character.PrimaryPart.Anchored and a.Character.Humanoid.AutoRotate)
assert(a.Character.Humanoid.Health==100 and not status[b].shared.passenger and not world:FindFirstChild("PassingSedan"))
assert(status[b].shared.route and world.Road.Fork)
local paving=0
for _,p in world.Road.Fork:GetChildren() do
 if p:IsA("WedgePart") and p.Name=="Exit" then
  paving+=1
  assert(p.CanCollide and p.Color==world.Rest.Rest.Estacionamiento.Color and p.Color==world.Rest.Throat.Color)
 end
end
assert(paving==84)
local guard=world.Road.Fork.Divider.Guard
assert(guard.CanCollide)
local gate=point(-27, -road(794).Z, 1.8)
assert(math.abs(guard.CFrame:PointToObjectSpace(gate).X)<.01)
-- Incluso con la salida abierta, la línea doble sigue devolviendo a la banca.
move(b,road(798).Position)
step(.62)
assert(status[b].self.cp==0 and math.abs(b.Character.PrimaryPart.Position.X-38)<.1 and effects[b]=="route")
move(a,point(-38,755,3))
move(a,road(844).Position)
assert(status[a].self.cp==2 and effects[a]=="ring")
send(b,"join")
step(.55)
assert(status[b].self.cp==2 and effects[b]=="ring", "Al reunirse también se oye la cabina")
-- La segunda pista depende de quién ha contestado y de si el grupo
-- ya tiene el barco. El teléfono deja de llamar a quien lo atendió.
move(a,point(-56,878,4))
send(a,"phone")
assert(status[a].self.answered and effects[a]=="phone")
effects[b]=nil
step(req(S.Config).ROAD.reminder+.1)
assert(effects[a]=="tableHint" and effects[b]=="ring")
effects[a],effects[b]=nil,nil
step(req(S.Config).ROAD.reminder+.1)
assert(not effects[a] and not effects[b])
blink(a,"Boat",point(15,883,4))
move(b,road(1033).Position)
step(.55)
assert(effects[b]=="delivery" and not status[b].shared.stamp and status[b].self.cp==2)
move(a,point(-20,886,3))
move(b,point(-19,886,3))
local office=world.Rest.Office
local rest,handle=office.Sello.CFrame,office.Mango.CFrame
send(b,"stamp")
assert(status[b].shared.stamp and world.Rest.Barrier:FindFirstChild("Closed"))
assert(not office:FindFirstChild("Stamp") and effects[b]~="stamp")
net:Fire(a,"stamp")
players.PlayerRemoving:Fire(a)
a.Parent=nil
net:Fire(b,"stamp")
step(.08)
assert(office.Sello.CFrame.Y>rest.Y+.6 and not office:FindFirstChild("Stamp"))
step(.08)
assert(effects[b]=="stamp" and not world.Rest.Barrier:FindFirstChild("Closed"))
assert(math.abs(office.Stamp.CFrame.Y-office.Stamp.Size.Y/2-office.Recibo.CFrame.Y-office.Recibo.Size.Y/2)<.001)
assert(math.abs(office.Sello.CFrame.Y-office.Sello.Size.Y/2-office.Stamp.CFrame.Y-office.Stamp.Size.Y/2)<.001)
step(.59)
assert(office.Sello.CFrame==rest and (office.Mango.CFrame.Position-handle.Position).Magnitude<.001)
local stamps=0
for _,child in office:GetChildren() do if child.Name=="Stamp" then stamps+=1 end end
assert(stamps==1)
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
move(b,road(1560).Position)
assert(effects[b]~="rivets")
move(b,road(1568).Position)
assert(effects[b]=="rivets" and status[b].self.cp==5)
assert(not journey.missing(road(1568).Position,status[b].shared))
effects[b]=nil
move(b,road(1578).Position)
assert(not effects[b] and not status[b].shared.restored.Second)
blink(b,"Second",point(-5,1532,3))
assert(#world.First.FBX:GetChildren()==2 and #world.Second.FBX:GetChildren()==2)
local parking=world.Rest.Rest.Estacionamiento
for _,p in world:GetDescendants() do
 if p:IsA("BasePart") then
  assert(not p.Name:match("^Asfalto_"),p.Name)
  if p.Name=="Asphalt" or p.Name=="Exit" or p.Name=="Throat" or p==parking then
   assert(p.Material==r.Enum.Material.Asphalt and p.Color==parking.Color and p.Transparency==0,p:GetFullName())
  end
 end
end
assert(world.First.Asphalt.CanCollide and world.Second.Asphalt.CanCollide)
-- Muestrear el exterior de cada giro sobre la bisectriz. Los soportes del
-- arcén o la plataforma bajo el puente no deben ocultar grietas del asfalto.
local sections,cliffs,radii={},{},{}
for _,p in world:GetDescendants() do
 if not p:IsA("Part") then continue end
 if p.Name=="Asphalt" then table.insert(sections,p) end
 if p.Name=="Cliff" and p.Transparency==0 then table.insert(cliffs,p) end
 -- Identificar cada tramo por el doble de la distancia de su centro.
 if p.Name=="Verge" then radii[math.round(2*route.distance(p.CFrame.Position))]=p.Size.X/2 end
end
local function covers(pieces,sample)
 for _,piece in pieces do
  local pos=piece.CFrame:PointToObjectSpace(sample)
  local half=piece.Size/2
  if math.abs(pos.X)<=half.X and math.abs(pos.Y)<=half.Y and math.abs(pos.Z)<=half.Z then return true end
 end
 return false
end
for i=2,#route.axis-1 do
 local node=route.axis[i]
 if node.d~=830 and node.d~=1050 then
  local before=(node.p-route.axis[i-1].p).Unit
  local after=(route.axis[i+1].p-node.p).Unit
  local right=(before+after).Unit:Cross(r.Vector3.yAxis)
  local deck=node.d>=1452 and node.d<=1720
  local radius=if deck then 9.95 else 13.95
  local center=node.p-point(0,0,.2)
  for _,side in {-1,1} do
   assert(covers(sections,center+right*(radius*side)),"Grieta en curva "..node.d.." lado "..side)
   if not deck then
    -- La roca debe cubrir la junta justo bajo el borde común de los arcenes.
    local incoming=radii[math.round(route.axis[i-1].d+node.d)]
    local outgoing=radii[math.round(node.d+route.axis[i+1].d)]
    local edge=center+right*((math.min(incoming,outgoing)-.1)*side)
    assert(covers(cliffs,edge),"Orilla abierta en curva "..node.d.." lado "..side)
   end
  end
 end
end
support=floors()
for i=1452*4,1720*4 do
 for _,x in {-8,0,8} do
  assert(support(road(i/4)*point(x,0)), "Falta colisión en puente "..(i/4).." x "..x)
 end
end
send(b,"sprint")
assert(not status[b].self.sprinting and b.Character.Humanoid.WalkSpeed==10)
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
assert(status[b].self.phase=="run" and b.Character.Humanoid.WalkSpeed==10)
send(b,"sprint")
assert(status[b].self.sprinting and b.Character.Humanoid.WalkSpeed==26)
step(5)
assert(effects[b]=="caught" and status[b].self.phase=="caught" and not status[b].self.sprinting)
assert(b.Character.PrimaryPart.Anchored and b.Character.Humanoid.WalkSpeed==10)
net:Fire(b,"sprint")
assert(not status[b].self.sprinting and #journey.options(b.Character.PrimaryPart.Position,status[b].self,status[b].shared)==0)
step(.6)
assert(status[b].self.fails==1 and status[b].self.phase=="warning")
assert(not status[b].self.sprinting)
step(1.6)
step(3)
step(.6)
assert(status[b].self.fails==2 and status[b].self.phase=="warning")
local chase=req(S.road.Journey)
local function lane(d)
 local side=chase.blockedSide(status[b].self,2010)
 local x=math.clamp((d-2090)/60,-1,1)*6*side
 return road(d).Position+point(x,0,3)
end
local function advance(first,last)
 for i=first,last do move(b,lane(1800+i*2.6)) end
end
local function retry()
 step(.6)
 local s=status[b].self
 assert(s.phase=="warning" and not s.repaired and s.pushes==0 and not s.stoodAt)
end
local function toGround(tap)
 advance(1,90)
 assert(effects[b]=="mend")
 net:Fire(b,tap and "tap" or "close")
 advance(91,103)
 if not tap then net:Fire(b,"open") end
 assert(status[b].self.repaired and not status[a].self.repaired)
 advance(104,162)
 assert(status[b].self.phase=="down" and b.Character.PrimaryPart.Anchored)
 assert(effects[b]=="stumble")
end
local function recovered(n)
 local s=status[b].self
 assert(s.phase=="run" and not b.Character.PrimaryPart.Anchored and s.pushes==n)
 assert(chase.resting(s,s.stoodAt+1,2240) and not chase.resting(s,s.stoodAt+4,2300))
 assert(math.abs(chase.pursuit(s,s.stoodAt+5)-chase.pursuit(s,s.stoodAt+4)-31)<.01)
end
net:Fire(b,"sprint")
step(1.55)
local firstLayout=status[b].self.mirrored
net:Fire(b,"getUp")
assert(status[b].self.pushes==0)
advance(1,80)
move(b,road(2011).Position+point(chase.blockedSide(status[b].self,2010)*5,0,3))
assert(route.distance(b.Character.PrimaryPart.Position)<2010)
advance(81,90)
net:Fire(b,"close")
advance(91,94)
net:Fire(b,"open")
assert(not status[b].self.repaired)
advance(95,112)
assert(effects[b]=="fall")
retry()
assert(status[b].self.mirrored~=firstLayout)
net:Fire(b,"sprint")
step(1.55)
toGround(true)
step(6)
assert(effects[b]=="tooLate" and status[b].self.phase=="missed")
net:Fire(b,"getUp")
step(.8)
assert(status[b].self.phase=="missed" and status[b].self.pushes==0)
retry()
net:Fire(b,"sprint")
step(1.55)
toGround(false)
-- La última pulsación entra a dos décimas del alcance, sin perder el lote.
local gap=route.distance(b.Character.PrimaryPart.Position)-chase.pursuit(status[b].self,game.Workspace:GetServerTimeNow())
step((gap-4)/10)
for i=1,5 do net:Fire(b,"getUp") end
recovered(5)
assert(b.Character.Humanoid.WalkSpeed==26 and b.Character.Humanoid.AutoRotate)
local safe=status[b].self
local behind=chase.pursuit(safe,safe.stoodAt)
assert(2220-behind>=48 and chase.pursuit(safe,safe.stoodAt+.84)==behind)
-- Quedarse quieto también al terminar la calma debe acabar en captura.
step(10)
assert(effects[b]=="caught")
retry()
net:Fire(b,"help")
send(b,"sprint")
assert(status[b].self.help and status[b].self.sprinting and b.Character.Humanoid.WalkSpeed==10)
step(1.2)
assert(b.Character.Humanoid.WalkSpeed==26)
toGround(true)
for i=1,4 do net:Fire(b,"getUp") end
assert(status[b].self.phase=="down" and status[b].self.pushes==3)
step(.16)
recovered(3)
advance(163,232)
assert(not status[b].self.sprinting)
assert(status[b].self.cp==7 and b.Character.Humanoid.WalkSpeed==10)
local rules = req(S.Config).ROAD
assert(status[b].self.phase=="vista" and b.Character.PrimaryPart.Anchored)
step(rules.reveal+.1)
assert(status[b].self.phase=="walk" and not b.Character.PrimaryPart.Anchored)
-- Otro participante llega después y supera la carrera sin ayuda.
a.Parent=players
players.PlayerAdded:Fire(a)
step(.6)
send(a,"ready")
send(a,"join")
step(.6)
assert(status[a].self.phase=="warning" and not status[a].self.help)
net:Fire(a,"sprint")
step(2.6)
for i=1,232 do
 local d=1800+i*2.6
 local x=math.clamp((2090-d)/60,-1,1)*6
 move(a,road(d).Position+point(x,0,3))
 if i==90 then net:Fire(a,"tap") end
 if i==162 then
  assert(status[a].self.phase=="down")
  step(.45)
  local low=a.Character.PrimaryPart.Position.Y
  for n=1,5 do
   net:Fire(a,"getUp")
   step(.2)
  end
  assert(a.Character.PrimaryPart.Position.Y>low+1 and not a.Character.PrimaryPart.Anchored)
 end
end
assert(status[a].self.cp==7 and status[a].self.fails==0 and status[b].self.cp==7)
assert(status[a].self.phase=="vista" and status[b].self.phase=="walk")
move(b,route.foot+point(0,0,3))
local function ascent()
 return status[b].shared.climbers[tostring(b.UserId)]
end
assert(status[b].self.phase=="climb" and ascent().height==0)
step(42)
assert(status[b].self.cp==8)
send(b,"pause")
local h=b.Character.PrimaryPart.Position.Y
step(3)
assert(b.Character.PrimaryPart.Position.Y==h)
send(b,"resume")
step(16)
assert(status[b].self.phase=="hang" and ascent().grips==0)
net:Fire(b,"left") -- todavía está cediendo el tramo
net:Fire(b,"pause")
assert(ascent().grips==0 and status[b].self.phase=="hang")
step(rules.hold+rules.slip+.05)
assert(status[b].self.phase=="drop")
step(rules.drop+.01)
assert(effects[b]=="fall" and b.Character.PrimaryPart.Position.Y<h+50)
step(.6)
assert(status[b].self.phase=="pause" and ascent().height==rules.landing)
send(b,"resume")
step(16)
step(rules.slip+.1)
send(b,"right")
assert(ascent().grips==0)
net:Fire(b,"left")
net:Fire(b,"right")
assert(ascent().grips==1)
step(.2)
send(b,"left")
assert(ascent().grips==1)
for i=2,rules.grips do send(b,if i%2==0 then "right" else "left") end
assert(status[b].self.phase=="pull" and status[b].self.cp==8)
assert(not status[a].shared.climbers[tostring(a.UserId)])
step(rules.pull)
assert(status[b].self.phase=="climb")
step(25)
assert(status[b].self.cp==9)
step(42)
assert(status[b].self.phase=="crest" and b.Character.PrimaryPart.Anchored)
step(2)
assert(b.Character.PrimaryPart.Position.Z < route.foot.Z-4)
step(rules.crest-2+.1)
assert(not ascent())
assert(status[b].self.cp==10 and status[b].self.phase=="doubt" and b.Character.PrimaryPart.Anchored)
step(rules.doubt-.25)
assert(status[b].self.phase=="doubt" and not status[people[3]].self)
step(.35)
assert(status[b].self.phase=="walk" and not b.Character.PrimaryPart.Anchored)
local h2=req(S.road.Hills)
local function walk(x,y)
 move(b,h2.hill(x,y,3/h2.metre))
end
local field=world.ElOtroLado
assert(#field.Relieve:GetChildren()==4*(#h2.east-1)*(#h2.north-1))
assert(not world.Wall.Meadow.CanCollide)
-- El respaldo oscuro del muro no debe atravesar la pendiente entre las vallas.
do
 local back=world.Wall.Wall
 local depth=(h2.lip.Z-back.CFrame.Z+back.Size.Z/2)/h2.metre
 local top=back.CFrame.Y+back.Size.Y/2
 for ix=-4,4 do
  for step=0,8 do
   local surface=h2.hill(ix*h2.fence/4,depth*step/8)
   assert(top<surface.Y and top>surface.Y-.7,"El respaldo debe quedar dentro del césped de la cima")
  end
 end
end
for _,p in world.Wall.House:GetDescendants() do
 if p:IsA("BasePart") then assert(not p.CanCollide and not p.CanQuery) end
end
local function barrier(x,y)
 for _,p in field.Limites:GetChildren() do
  local q=p.CFrame:PointToObjectSpace(h2.hill(x,y,1))
  if math.abs(q.X)<p.Size.X/2 and math.abs(q.Y)<p.Size.Y/2 and math.abs(q.Z)<p.Size.Z/2 then
    assert(p.CanCollide)
    return true
  end
 end
 return false
end
for _,y in {1,61,82,83,84,85,130,244} do
 assert(barrier(-2.62,y))
 assert(barrier(2.62,y)==(y~=83 and y~=84),tostring(y))
end
assert(barrier(0,248) and barrier(321.96,151))
walk(0,19)
send(b,"knock")
assert(status[b].self.phase=="walk")
walk(0,84)
assert(b.Character.PrimaryPart.Position.Y<420 and not b.Character.PrimaryPart.Anchored)
walk(0,247)
send(b,"knock")
walk(320,151)
assert(status[b].self.phase=="walk" and status[b].self.cp==10)
walk(0,84)
-- Ni un salto hasta el otro lado ni un cruce por el tramo cerrado valen.
walk(90,84)
assert(status[b].self.cp==10)
walk(2.2,81)
walk(6.25,83.9)
assert(status[b].self.cp==10)
-- La posición en el plano de la abertura se perdió entre dos actualizaciones.
walk(2.25,83.4)
walk(6.25,86.95)
assert(status[b].self.cp==11)
walk(65,109)
move(b,h2.hill(120,115,-4))
step(.61)
assert((b.Character.PrimaryPart.Position-h2.crossing).Magnitude<4 and status[b].self.phase=="walk")
walk(285,145.42)
assert(status[b].self.cp==12 and not b.Character.PrimaryPart.Anchored)
walk(310,151)
assert(status[b].self.phase=="walk")
walk(320,151)
assert(status[b].self.phase=="overlook" and b.Character.PrimaryPart.Anchored)
send(b,"lobby")
step(rules.overlook-.4)
assert(status[b].self.phase=="overlook")
step(.15)
send(people[3],"ready")
assert(status[b].self.phase=="done" and effects[b]=="end" and status[people[3]].self.phase=="bed")
-- El botón de regreso no debe duplicar el viaje aunque expire el límite de pulsaciones.
local places=req(game.ReplicatedStorage.Common.Places).Places
local errors=game:GetService("TeleportService").TeleportInitFailed
assert(#journeys==0)
send(b,"lobby")
assert(status[b].self.returning and #journeys==1 and journeys[1].place==places.LOBBY)
assert(#journeys[1].people==1 and journeys[1].people[1]==b)
step(4)
send(b,"lobby")
errors:Fire(b,nil,"otro lugar",places.GAME)
errors:Fire(a,nil,"otra persona",places.LOBBY)
assert(#journeys==1 and status[b].self.returning and effects[b]=="end")
errors:Fire(b,nil,"prueba",places.LOBBY)
assert(not status[b].self.returning and effects[b]=="failed")
reject=true
send(b,"lobby")
assert(#journeys==2 and not status[b].self.returning and effects[b]=="failed")
reject=false
step(4)
send(b,"lobby")
assert(#journeys==3 and status[b].self.returning)
step(23)
assert(status[b].self.returning, "El plazo del primer viaje afectó al último")
step(8)
assert(not status[b].self.returning and effects[b]=="failed")
send(b,"lobby")
assert(#journeys==4 and status[b].self.returning and status[people[3]].self.phase=="walk")
players.PlayerRemoving:Fire(b)
effects[b]=nil
step(35)
assert(not effects[b] and failedReturns==3)
print("Cinco minutos más y El otro lado · escalera, vaguada, valla, reintento y mirador independiente.")
