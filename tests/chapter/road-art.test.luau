-- Lune no dispone del renderizador ni de los recursos editables. Las páginas, los
-- vértices, el orden de las caras y el recorrido por los modelos del place son reales.
local r=require("@lune/roblox")
require("../support/compressed-pages")
local rt=require("../support/chapter-runtime")("game")
local game,req=rt.game,rt.req
local shared=game.ReplicatedStorage.Game
local client=game.StarterPlayer.StarterPlayerScripts.Game.road
local api={}
rt.test.services.AssetService=api
rt.test.overrides.Content={fromObject=function(asset)
 if asset.pixels then return r.Content.fromUri("rbxasset://test/"..asset.pixels) end
 return asset
end}

local pbr=0
local mode="Enabled"
function api:CreateSurfaceAppearanceAsync(maps)
 if mode=="ColorOnly" then error("PBR no disponible") end
 assert(maps.ColorMap and maps.NormalMap and maps.RoughnessMap and maps.MetalnessMap)
 pbr+=1
 local surface=r.Instance.new("SurfaceAppearance")
 surface.Color=r.Color3.new(1,1,1)
 return surface
end
local foliages,shaded,panels=0,0,0
local dropPanel=false
local made,images,released,alive,total,peak=0,0,0,0,0,0
local function checkAtlas(pixels)
 local count=0
 for name,rect in req(shared.road.CloudData).tiles do
  local x,y,w,h=table.unpack(rect)
  local dense,soft,shade,light=0,0,255,0
  for row=y,y+h-1,3 do
   for col=x,x+w-1,3 do
    local offset=(row*1024+col)*4
    local opacity=buffer.readu8(pixels,offset+3)
    if row==y or col==x or col==x+w-1 or row==y+h-1 then assert(opacity==0,name) end
    if opacity>10 and opacity<240 then soft+=1 end
    if opacity>200 then
     local red=buffer.readu8(pixels,offset)
     shade,light=math.min(shade,red),math.max(light,red)
     dense+=1
    end
   end
  end
  assert(soft>100,name)
  if name:sub(1,1)~="W" then assert(dense>500 and light-shade>45,name) end
  count+=1
 end
 assert(count==12)
end
function api:CreateEditableImage(opts)
 assert(opts.Size.X==900 or opts.Size.X==1 or opts.Size.X==256 or opts.Size.X==640 or opts.Size.X==320 or opts.Size.X==512 or opts.Size.X==1024 or opts.Size.X==384 or opts.Size.X==768)
 if mode=="Disabled" then error("Imagen desactivada") end
 if mode=="NoColor" and opts.Size.X==512 then return nil end
 if opts.Size.Y==1024 then
  if mode=="ImageDenied" then return nil end
  if mode~="Vapor" then foliages+=1 end
  if mode=="DropPanel" then dropPanel=true end
 end
 images+=1
 if mode=="Limited" and images==3 then return nil end
 return {WritePixelsBuffer=function(obj,origin,size,pixels)
  assert(origin==r.Vector2.zero and size.Y==opts.Size.Y and buffer.len(pixels)==size.X*size.Y*4)
  if mode=="Vapor" then
   assert(size.X==1024 and size.Y==1024)
   checkAtlas(pixels)
  elseif size.X==384 or size.X==768 or (size.X==1024 and size.Y==256) or size.Y==384 then
   assert(buffer.readu8(pixels,3)==0)
  else
   assert(buffer.readu8(pixels,3)==255)
  end
  if size.X==900 then
   assert(size.Y==255)
   local function green(x,y) return buffer.readu8(pixels,4*(x+y*900)+1) end
   local dark,light=0,0
   for row=80,100 do
    for col=0,20 do
     dark+=green(380+col,row)
     light+=green(575+col,row)
    end
   end
   assert(light-dark>441*20,"La sombra de la nube debe distinguirse sobre el prado")
  end
  if size.Y==1024 and mode~="Vapor" then
   local low,high=255,0
   for i=0,buffer.len(pixels)-4,508 do
    local v=buffer.readu8(pixels,i)
    low,high=math.min(low,v),math.max(high,v)
   end
   assert(high-low>125,"La pared ha perdido el detalle del prado")
  end
  obj.pixels=images
 end,Destroy=function()released+=1 end}
end
function api:CreateEditableMesh()
 made+=1
 if dropPanel and panels>0 then dropPanel=false return nil end
 if mode=="Disabled" then error("API desactivada") end
 if mode=="Limited" and made==2 then return nil end
 local item={nv=0,nc=0,nn=0,nu=0,nf=0}
 function item:AddVertex(p)
  assert(p.Magnitude<1000)
  self.nv+=1
  return self.nv
 end
 function item:AddNormal(n)
  assert(not n or math.abs(n.Magnitude-1)<.001)
  self.nn+=1
  return self.nn
 end
 function item:AddUV(uv)
  assert(uv.Magnitude<1000)
  self.nu+=1
  return self.nu
 end
 function item:AddColor(c,a)
  assert(c and a==1)
  self.nc+=1
  return self.nc
 end
 function item:AddTriangle(a,b,c)
  assert(math.min(a,b,c)>=1 and math.max(a,b,c)<=self.nv and a~=b and a~=c and b~=c)
  self.nf+=1
  return self.nf
 end
 function item:SetFaceNormals(id,idx)
  assert(id==self.nf and #idx==3 and math.max(table.unpack(idx))<=self.nn)
 end
 function item:SetFaceUVs(id,idx)
  assert(id==self.nf and #idx==3 and math.max(table.unpack(idx))<=self.nu)
 end
 function item:SetFaceColors(id,idx)
  assert(id==self.nf and #idx==3 and math.min(table.unpack(idx))>0 and math.max(table.unpack(idx))<=self.nc)
  if idx[1]~=idx[2] then shaded+=1 end
 end
 function item:Destroy()
  assert(not self.released)
  self.released=true
  alive-=self.nf
 end
 return item
end
function api:CreateMeshPartAsync(item,opts)
 assert(item.nv>0 and item.nv<=60000 and item.nf>0 and item.nf<=20000)
 assert(opts.RenderFidelity==r.Enum.RenderFidelity.Precise)
 if dropPanel then panels+=1 end
 total+=item.nf
 alive+=item.nf
 peak=math.max(peak,alive)
 return r.Instance.new("MeshPart")
end
local sky=req(client.Resources)
mode="Limited"
assert(not sky.installDaylight() and released==2)
mode="Enabled"
images=0
local releaseSky = assert(sky.installDaylight())
assert(images==6 and not game.Lighting:FindFirstChildOfClass("Sky").CelestialBodiesShown)

local cube=game.Lighting:FindFirstChildOfClass("Sky")
assert(cube.SkyboxOrientation==r.Vector3.new(0,-90,0))
assert(cube.SkyboxRightContent==r.Content.fromUri("rbxasset://test/1"))
assert(cube.SkyboxBackContent==r.Content.fromUri("rbxasset://test/4"))

-- Las doce siluetas comparten una imagen en todo el recorrido. Sin acceso
-- a la API se conservan las posiciones con la textura de humo de Roblox.
local function cloudField()
 local route=req(shared.road.Route)
 local CloudField=req(shared.appearances.road.CloudField).CloudField
 local data=req(shared.road.CloudData)
 assert(#data.formations==180)
 for _,row in data.formations do
  assert(data.tiles[row[2]] and row[6]>0 and row[7]>0 and row[8]>0)
 end
 local page=sky.Tile.new(1024,req(client.baked.Vapor).vapor)
 local most=0
 for _,setting in {"Vapor","Disabled","ImageDenied"} do
  mode=setting
  local before=images
  local atlas=page:acquire()
  local enabled=setting=="Vapor"
  assert((atlas~=nil)==enabled)
  local parent=r.Instance.new("Model")
  local field=CloudField.new(parent,atlas)
  local eye=route.point(0,5,5)
  field:update(0,nil,false)
  assert(#parent:GetChildren()==0)
  field:update(0,eye,false)
  local banks=parent.Banks
  local sedan=banks.sedan
  local origin=sedan.CFrame.Position
  field:update(2,eye,false)
  assert(sedan.CFrame.Y==origin.Y and sedan.CFrame.X~=origin.X)
  field:update(6,eye,false)
  assert(sedan.CFrame.Y==origin.Y)
  -- El eje vertical no debe hacer girar la nube encima del ojo.
  local center=sedan.CFrame.Position
  field:update(6,center+r.Vector3.new(0,31,0),false)
  assert(not sedan.Parent)
  field:update(6,center+r.Vector3.new(0,0,180),false)
  local fade=sedan.SurfaceGui.ImageLabel.ImageTransparency
  assert(sedan.Parent==banks and fade>0.1 and fade<0.9)
  field:update(6,center+r.Vector3.new(0,0,223),false)
  assert(not sedan.Parent)
  local seen={}
  for d=0,2600,40 do
   local pos=route.road(d).Position+r.Vector3.new(0,5,0)
   field:update(d/10,pos,false)
   local active=banks:GetChildren()
   most=math.max(most,#active)
   assert(#active>0 and #active<100)
   for _,cloud in active do
    seen[cloud.Name]=true
    assert(cloud.Anchored and not cloud.CanCollide and not cloud.CanTouch and not cloud.CanQuery)
    assert(cloud.Transparency==1 and not cloud.CastShadow)
    local screen=cloud.SurfaceGui
    assert(not screen.AlwaysOnTop and screen.Face==r.Enum.NormalId.Back)
    local toward=pos-cloud.CFrame.Position
    assert(toward.Magnitude>3 and cloud.CFrame.LookVector:Dot(toward.Unit)<0)
    local label=screen.ImageLabel
    assert(label.ImageTransparency>=0 and label.ImageTransparency<1)
    if enabled then
     local edge=label.ImageRectOffset+label.ImageRectSize
     assert(edge.X<=1024 and edge.Y<=1024 and label.ImageRectSize==screen.CanvasSize)
     assert(#screen:GetChildren()==1 and label.ImageContent==atlas)
    else
     assert(#screen:GetChildren()>=2 and label:FindFirstChild("UIGradient"))
     assert(label.Image=="rbxasset://textures/particles/smoke_main.dds")
    end
   end
  end
  assert(seen.tower and seen.ribbon and seen.sea and seen.shadow and seen.foam and seen.bank)
  assert(sedan.Parent==nil and seen.cirrus and seen.crosswind)
  -- Desde la curva y el espejo hay mar inferior y vapor a ras de carretera.
  for _,eye in {route.point(38.306,170.94,44),route.point(-15.098,1096.73,5.63)} do
   field:update(25,eye,false)
   assert(banks:FindFirstChild("sea") and banks:FindFirstChild("tower"))
   local ribbon=banks:FindFirstChild("ribbon")
   local high=banks:FindFirstChild("cirrus")
   assert(ribbon and high and high.CFrame.Y>eye.Y)
   local x=ribbon.CFrame.X
   field:update(27,eye,false)
   assert(math.abs(ribbon.CFrame.X-x)>.01)
  end
  field:update(270,route.point(-11,2316,5),false)
  assert(#parent.Curtain:GetChildren()>0)
  field:update(271,req(shared.road.Framing).framing.wall.origin,true)
  assert(not parent:FindFirstChild("Curtain"))
  -- Ningún extremo de los bancos altos cruza el eje de la escalera.
  for t=0,200,10 do
   field:update(t,req(shared.road.Framing).framing.wall.origin,true)
   local sides={}
   local near,far=math.huge,-math.huge
   for _,card in banks:GetChildren() do
    if card.Name=="crosswind" then
     local x=card.CFrame.X-route.foot.X
     assert(math.abs(x)>card.Size.X/2+5)
     sides[math.sign(x)]=true
     near,far=math.min(near,card.CFrame.Z),math.max(far,card.CFrame.Z)
    end
   end
   assert(sides[-1] and sides[1] and far-near>60)
  end
  field:update(300,route.foot+r.Vector3.new(0,315,0),false)
  assert(banks:FindFirstChild("upper"))
  field:update(315,eye,false)
  assert(banks.sedan==sedan and not banks:FindFirstChild("upper"))
  field:update(316,nil,false)
  assert(#parent:GetChildren()==0)
  field:update(317,eye,false)
  assert(parent.Banks.sedan==sedan)
  assert(images==before+(if enabled then 1 else 0))
  local loop=req(shared.appearances.road.LoopMist).LoopMist.new(parent)
  if atlas then loop:useAtlas(atlas) end
  loop:update(1,770,route.point(-19,725,3),true,true)
  local drift=parent.LoopMist.Drift.BillboardGui.ImageLabel
  local crown=parent.LoopMist.Crown.BillboardGui.ImageLabel
  if atlas then
   assert(drift.ImageContent==atlas and crown.ImageContent==atlas)
   assert(drift.ImageRectSize.Y==96 and crown.ImageRectSize.Y==288)
  else
   assert(drift.Image=="rbxasset://textures/particles/smoke_main.dds")
  end
  parent:Destroy()
  if atlas then page:release() end
 end
 mode="Enabled"
 print("Bancos del capítulo · viento, carretera, sedán, pared y ascenso.",most,"superficies como máximo en la muestra.")
end
cloudField()

-- Dos sectores del mismo firme comparten una imagen hasta salir del último.
local asphalt=sky.Tile.new(512,req(client.baked.Paving).paving.asphalt)
local initial,freed=images,released
assert(asphalt:acquire() and asphalt:acquire() and images==initial+1)
asphalt:release()
assert(released==freed)
asphalt:release()
assert(released==freed+1)
local art=req(shared.appearances.road.World)
local route=req(shared.road.Route)
-- El FBX y el relieve local se estrechan antes del puente. Mirar hacia
-- los dos extremos desde el tablero no debe dejar a la vista el cielo.
local function checkBanks(bridge)
 local function covered(name,point)
  for _,part in bridge:GetChildren() do
   if part.Name~=name or part.Transparency~=0 or part.LocalTransparencyModifier~=0 then continue end
   local p=part.CFrame:PointToObjectSpace(point)
   local half=part.Size/2
   if math.abs(p.X)<=half.X and math.abs(p.Y)<=half.Y and math.abs(p.Z)<=half.Z then
    assert(part.CanCollide==(name=="Verge"))
    return true
   end
  end
  return false
 end
 for _,d in {1449,1721} do
  for _,side in {-1,1} do
   local at=route.road(d)
   assert(covered("Verge",at*route.point(20*side,0,-.2)), "Arcén invisible en "..d)
   assert(covered("Cliff",at*route.point(15*side,0,-120)), "Risco abierto en "..d)
  end
 end
end
-- El recorrido y la prueba del cliente usan los FBX. Ejercitar aquí también el
-- montaje completo de reserva en un lugar sin las plantillas de ServerStorage.
local templates=game.ServerStorage.ChapterFBX
templates.Parent=nil
local chapter=art.RoadWorld.new()
chapter:build().Parent=game.Workspace
local world=chapter.root
local room=art.bedroom(world,1)
for _,id in {"First","Second"} do chapter:restore(id) end
for _,p in world:GetDescendants() do
 if p:IsA("BasePart") then p.LocalTransparencyModifier=0 end
end
local reflections=req(client.Reflection).Reflection.new()
local function turn(index)
 chapter:rotate(index)
 local target=world.Mirror
 for _,p in target:GetChildren() do p.LocalTransparencyModifier=0 end
 reflections:update(target)
 rt.task.wait(.2)
 return target
end
for i=0,2 do
 local target=turn(i)
 assert(target:FindFirstChild("Vista") and target.Slope.LocalTransparencyModifier==1 and target.Pointer.LocalTransparencyModifier==0)
end
reflections:update(nil)
assert(not world.Mirror:FindFirstChild("Vista") and world.Mirror.Slope.LocalTransparencyModifier==0)
local mirage=req(client.Mirage).Mirage.new()
for _,setting in {"Disabled","Enabled"} do
 mode=setting
 local was=released
 mirage:update(true,false,route.foot)
 rt.task.wait(.2)
 rt.task.wait(.2)
 assert(not game.Workspace:FindFirstChild("Cornice"))
 rt.task.wait(.2)
 mirage:update(true,true,route.road(2420).Position)
 local ridge=game.Workspace.Cornice
 local front=ridge.DistantHouse
 assert(not front.CanCollide and not front.CanQuery and front.CFrame.Z<-2524)
 if setting=="Enabled" then
  assert(ridge.FirstLight.SurfaceGui.CanvasSize==r.Vector2.new(1024,256))
  rt.task.wait(.2)
  rt.task.wait(.2)
  local views=ridge.CloudBanks.SurfaceGui:GetChildren()
  assert(#views==2 and views[1].UIGradient.Rotation~=views[2].UIGradient.Rotation)
  assert(ridge.CloudBanks.CFrame.Z < ridge.OuterClouds.CFrame.Z)
  assert(ridge.OuterClouds.SurfaceGui.CanvasSize==r.Vector2.new(1024,384))
  assert(ridge.OuterClouds.Size.Y==ridge.Crosswind.Size.Y and ridge.OuterClouds.CFrame.Z<ridge.Crosswind.CFrame.Z)
  assert(ridge.CloudSea.CFrame.UpVector.Z<-.99 and not ridge.CloudSea.CanCollide)
  assert(ridge.CloudSea.CFrame.Y < ridge.Crosswind.CFrame.Y-ridge.Crosswind.Size.Y/2)
  local cloud=ridge.Crosswind.SurfaceGui.ImageLabel
  assert(cloud.ImageTransparency==0 and front.SurfaceGui:FindFirstChild("ImageLabel"))
  assert(cloud.UIGradient.Transparency.Keypoints[2].Value==1)
  local shade=ridge.CloudShade.SurfaceGui:GetChildren()[1]
  local before=shade.Position
  rt.task.wait(.5)
  mirage:update(true,true,route.road(2420).Position)
  assert(shade.Position~=before)
  local frame,size=front.CFrame,front.Size
  mirage:update(true,true,route.road(2480).Position,true)
  assert(front.Size.X<size.X and front.CFrame.Z>frame.Z)
  local zoom=front.CFrame
  mirage:update(true,true,route.road(2480).Position,true)
  assert(front.CFrame==zoom)
  mirage:update(true,true,route.foot)
  assert(front.CFrame==frame and front.Size==size)
  assert(cloud.ImageTransparency==1 and ridge.FirstLight.SurfaceGui.ImageLabel.ImageTransparency==1)
  assert(ridge.OuterClouds.SurfaceGui.ImageLabel.ImageTransparency==1)
  assert(views[1].ImageTransparency==1 and views[2].ImageTransparency==1)
 else
  assert(not ridge:FindFirstChild("WallClouds") and front.SurfaceGui.ViewportFrame.House:FindFirstChild("Puerta"))
 end
 mirage:update(false,false,route.door)
 assert(not game.Workspace:FindFirstChild("Cornice"))
 assert(released-was==(if setting=="Enabled" then 4 else 0))
end
local bank=world.Wall.Bank
assert(world.Wall.Landing.CanCollide and world.Wall.Landing.Transparency==1)
assert(world.Wall.Wall.CanCollide and bank.Loam.CanCollide and not world.Wall:FindFirstChild("Ivy"))
local Detail=req(client.Detail).Detail
local pos=route.point(-575,190,214)
local function tick(job,inside,d,p,count)
 for _=1,count do
  rt.task.wait(.25)
  job:update(world,1,inside,d,p,rt.test.overrides.os.clock())
 end
end
for _,case in {"Disabled","Limited"} do
 made=0
 mode=case
 local fallback=Detail.new()
 tick(fallback,true,0,pos,1)
 if case=="Disabled" then tick(fallback,true,0,pos,100) end
 assert(room:FindFirstChild("Quilt") and room["Edredón_plisado"].CanCollide)
 assert(made==(if case=="Disabled" then 1 else 2) and alive==0,case)
 assert(not room:FindFirstChild("Blender"))
 if case=="Disabled" then
  tick(fallback,false,2610,route.foot,14)
  assert(#bank.Loam.CloudShade:GetChildren()>200 and bank.Loam.LocalTransparencyModifier==0)
  assert(#world.Wall.Blades.Sprigs:GetChildren()>100 and made==1)
  tick(fallback,false,2620,route.foot+r.Vector3.new(0,300,0),4)
  assert(#world.Wall.Blades:GetChildren()==3)
  tick(fallback,true,0,pos,2)
  assert(not bank.Loam:FindFirstChild("CloudShade") and #world.Wall.Blades:GetChildren()==0)
 end
end
-- Lune carece del valor predeterminado de esta propiedad local.
for _,p in room:GetChildren() do
 if p.Name=="Quilt" then p.LocalTransparencyModifier=0 end
end
made,total,peak=0,0,0
mode="Enabled"
local function countParts(model,prefix)
 local count=0
 for _,p in model:GetChildren() do
  if string.sub(p.Name,1,#prefix)==prefix and p:IsA("BasePart") then count+=1 end
 end
 return count
end
local function checkCopy(owner,name,original)
 local skin
 for _,copy in owner:GetChildren() do
  if copy.Name=="Lunarc_"..name and copy.CFrame==original.CFrame then
   assert(not skin, "Copia duplicada en "..original.Name)
   skin=copy
  end
 end
 assert(skin,original.Name)
 assert(skin.Anchored and not skin.CanQuery and not skin.CanCollide and not skin.CanTouch)
 assert(skin:FindFirstChildOfClass("SurfaceAppearance") and skin.TextureContent)
 assert(original.LocalTransparencyModifier==1 and original.Size==skin.Size and original.CFrame==skin.CFrame)
end
local job=Detail.new()
tick(job,true,0,pos,14)
assert(room:FindFirstChild("Blender") and room["Edredón_plisado"].LocalTransparencyModifier==1)
assert(room.Blender.CFrame.Position.Y>200 and world.Wake.Car:FindFirstChild("Blender"))
checkCopy(room,"Headboard",room.Cabecera)
assert(countParts(room,"Lunarc_Wallpaper")==2)
local samples={{0,world.Wake.Car},{490,world.Bench},{900,world.Rest.Phone},{1195,world.Crash.Crash},
 {1490,world.First},{1660,world.Second},{2010,world.Chase.Wreck},{2290,world.Chase},{2610,world.Wall.Ladder}}
for _,sample in samples do
 local d,target=table.unpack(sample)
 tick(job,false,d,route.road(d).Position,26)
 if d==1490 then checkBanks(world.Bridge) end
 if d==0 then checkCopy(target,"Hood",target.Cofre) end
 if target:FindFirstChild("Asphalt") then
  assert(target.Asphalt.Transparency==0 and target.Asphalt.LocalTransparencyModifier==0)
 end
 local detail=target:FindFirstChild("Blender")
 assert(detail and not detail.CanCollide and not detail.CanTouch and not detail.CanQuery,target.Name)
end
assert(bank:FindFirstChild("Blender") and bank.Loam.LocalTransparencyModifier==1)
assert(not bank.Loam:FindFirstChild("CloudShade") and foliages==1 and shaded>58000)
assert(world.Wall.Blades:FindFirstChild("Blender") and #world.Wall.Blades:GetChildren()<=5)
local sheetCount=0
for _,p in bank:GetChildren() do
 if p.Name=="Blender" then
  sheetCount+=1
  assert(p.Material==r.Enum.Material.Grass and p.TextureContent~=nil and p.CFrame.Z < -2523 and p.CFrame.Z > -2524)
  assert(not p.CanCollide and not p.CanQuery)
 end
end
assert(sheetCount==4)
local verge=false
for _,p in world.Wall:GetChildren() do
 if p.Name=="Blender" and p.Material==r.Enum.Material.Grass then
  assert(p.TextureContent==bank.Blender.TextureContent)
  verge=true
 end
end
assert(verge,"Falta la hierba del arcén en la llegada")
local ladder=world.Wall.Ladder
local atFoot=countParts(ladder,"Lunarc_Rung")
assert(atFoot>=28 and atFoot<=32 and ladder["Peldaño"].LocalTransparencyModifier==1,tostring(atFoot))
tick(job,false,2620,route.foot+r.Vector3.new(0,316,0),20)
local aloft=countParts(ladder,"Lunarc_Rung")
assert(aloft>=58 and aloft<=78 and ladder["Peldaño"].LocalTransparencyModifier==0,tostring(aloft))
for _,part in ladder:GetChildren() do
 if part.Name=="Lunarc_Rung" then
  assert(math.abs(part.CFrame.Y-316)<46)
  assert(part.SurfaceAppearance.Color==r.Color3.new(1,1,1))
  local tint=part.Color
  assert(tint.R==tint.G and tint.G==tint.B and tint.R>=.45 and tint.R<=1)
 end
end
assert(#world.Wall.Blades:GetChildren()==5)
for _,p in world.Wall.Blades:GetChildren() do
 assert(math.abs(p.CFrame.Y-316)<42 and math.abs(p.CFrame.Z+2523)<1 and not p.CastShadow)
end
tick(job,false,2620,route.door,24)
assert(#world.Wall.Blades:GetChildren()==0 and countParts(ladder,"Lunarc_Rung")==0)
checkCopy(world.Wall.House,"Door",world.Wall.House.Puerta)
assert(world.Wall.House:FindFirstChild("Blender") and world.Wall.Yard:FindFirstChild("Blender"))
assert(world.First.Asphalt.CanCollide and world.Second.Asphalt.CanCollide)
assert(not room:FindFirstChild("Blender") and room["Edredón_plisado"].LocalTransparencyModifier==0)
local expected=0
assert(world.Chase.Wreck:IsA("Model") and world.Chase.WreckCollision.CanCollide)
for _,batch in req(client.baked.Sculptures).sculptures do
 if batch.path~="Grass" then
  local node=world
  for _,key in string.split(batch.path,"/") do
   local target=if key=="Room" then "Room1" else key
   local matches=0
   for _,child in node:GetChildren() do
    if child.Name==target then matches+=1 end
   end
   assert(matches==1, batch.path.." · nombre ambiguo en la jerarquía")
   node=node[target]
   assert(node:IsA("Model"),batch.path)
  end
 end
 for _,pages in batch.pages do
  local faces=buffer.readu16(sky.unpackPage(pages),28)
  if batch.material~=r.Enum.Material.Asphalt then expected+=faces end
 end
end
-- Los 16 prototipos conservan escala, biseles y UV. Los dos coches
-- reutilizan el respaldo en momentos distintos del recorrido.
local finishes=req(client.baked.finishes.Catalog).finishes
local named,anchors={},0
for _,batch in finishes do
 local sample=batch.finish
 local raw=sky.unpackPage(sample.geometry)
 local nv,nf=buffer.readu16(raw,26),buffer.readu16(raw,28)
 local uv=33+9*nv+8*nf
 assert(buffer.len(raw)==uv+4*nv)
 local lo,hi=65535,0
 for i=uv,buffer.len(raw)-2,2 do
  local n=buffer.readu16(raw,i)
  lo,hi=math.min(lo,n),math.max(hi,n)
 end
 assert(hi-lo>32768,sample.name)
 expected+=nf
 local size=r.Vector3.new(buffer.readf32(raw,12),buffer.readf32(raw,16),buffer.readf32(raw,20))*65534
 local owner=world
 for _,key in string.split(batch.path,"/") do owner=owner[if key=="Room" then "Room1" else key] end
 for _,name in string.split(batch.hide," ") do
  local part=assert(owner:FindFirstChild(name),batch.path.." / "..name)
  assert(not named[part] and part:IsA("BasePart"))
  assert((part.Size-size).Magnitude<.01,name.." dimensión "..tostring(part.Size).." vs "..tostring(size))
  named[part]=true
  anchors+=1
 end
end
assert(anchors==450 and pbr==#finishes,tostring(anchors).." posiciones, "..tostring(pbr).." materiales")
print("Lunarc ·",anchors,"posiciones,",pbr,"montajes PBR. Peldaños cercanos al pie y en la subida",atFoot,aloft)
assert(total==expected and peak<total/2, tostring(total).." esperado "..expected.." máximo "..peak)
assert(world.Wall.Cliff.LocalTransparencyModifier==0)
local function printed(model,text)
 for _,item in model:GetDescendants() do
  if item:IsA("TextLabel") and item.Text==text then return true end
 end
 return false
end
assert(countParts(room,"LED_")==22 and countParts(room,"Dos_puntos")==2)
assert(room.LED_horizontal.Material==r.Enum.Material.Neon)
assert(countParts(world.Wake.Car,"División")==38)
assert(printed(world.Wake.Car,"FM  97.9") and printed(world.Chase.Wreck,"OP-07-99"))
assert(printed(world.Rest.Phone,"TELÉFONO") and printed(world.Rest.Office,"OBJETOS PERDIDOS"))
assert(printed(world.Road.Stop,"Servicio cada cinco minutos"))
assert(printed(world.Rest.Office,"FOLIO   07"))
chapter:restore("Boat")
assert(countParts(world.Boat,"Fold")==20 and countParts(world.Boat,"Coffee")==14)
local measured,simultaneous=total,peak
-- Cerca de la pared y con la carretera fuera de alcance. Una reserva que
-- falla en el segundo panel no debe esconder la hierba ni retener la imagen.
local far=route.foot+r.Vector3.new(290,202,160)
local exit=route.point(0,30,2600)
tick(job,false,1,exit,4)
assert(not bank:FindFirstChild("Blender") and bank.Loam.LocalTransparencyModifier==0)
for _,case in {"ColorOnly","NoColor"} do
 mode=case
 local created,freed=images,released
 local session=Detail.new()
 tick(session,true,0,pos,18)
 if case=="NoColor" then
  assert(not room:FindFirstChild("Lunarc_Rug") and room.Alfombra.LocalTransparencyModifier==0)
 else
  assert(room.Lunarc_Rug.TextureContent and not room.Lunarc_Rug:FindFirstChildOfClass("SurfaceAppearance"))
 end
 tick(session,false,1,exit,4)
 assert(images-created==released-freed and room.Alfombra.LocalTransparencyModifier==0,case)
end
local previous=released
mode="DropPanel"
tick(job,false,2510,far,7)
assert(panels==1 and released==previous+1 and not bank:FindFirstChild("Blender"))
assert(bank.Loam:FindFirstChild("CloudShade") and bank.Loam.LocalTransparencyModifier==0)
assert(bank.Loam.CloudShade:FindFirstChild("Meadow") and #bank.Loam.CloudShade:GetChildren()==1)
assert(bank.Loam.CloudShade.Meadow.ImageContent and bank.Loam.CloudShade.Meadow.ImageTransparency>0)
mode="ImageDenied"
tick(job,false,2510,far,80)
assert(bank:FindFirstChild("Blender") and bank.Blender.Material==r.Enum.Material.Grass)
assert(not bank.Loam:FindFirstChild("CloudShade") and released==previous+2)
tick(job,false,1,exit,2)
assert(bank.Loam.LocalTransparencyModifier==0)
print("Detalle local · cielo, reflejos, calzadas, prado, cornisa y recuperación sin permisos o memoria.",measured,"triángulos cargados en el recorrido.",simultaneous,"simultáneos sin contar instancias.")


-- Con el catálogo y las plantillas a la vez, el cliente no debe dibujar
-- una segunda carretera, ni tapar la tapicería o las piezas del dormitorio.
templates.Parent=game.ServerStorage
local imported=art.RoadWorld.new()
world=imported:build()
world.Parent=game.Workspace
local bedroom=art.bedroom(world,1)
for _,id in {"First","Second"} do imported:restore(id) end
for _,p in world:GetDescendants() do
 if p:IsA("BasePart") then p.LocalTransparencyModifier=0 end
end
-- El cliente puede conservar un solo molde editable. Tras crear la pieza
-- fija, debe quedar sitio para el panel siguiente y los acabados de cerca.
local frozen,baseline=0,alive
local editable=api.CreateEditableMesh
function api:CreateEditableMesh()
 if mode=="Enabled" and alive>baseline then return nil end
 return editable(self)
end
function api:CreateDataModelContentAsync(source)
 if type(source)~="table" or not source.nf then error("Solo mallas") end
 frozen+=1
 return r.Enum.CreateContentResult.Success,table.clone(source)
end
for _,setting in {"Enabled","Disabled"} do
 mode=setting
 local detail=Detail.new()
 tick(detail,true,0,pos,15)
 assert(not bedroom:FindFirstChild("Quilt") and not bedroom:FindFirstChild("Blender"))
 assert(countParts(bedroom,"Lunarc_")==0 and bedroom.FBX.Cama_Cuerpo_001.Transparency==0)
 tick(detail,false,24,route.point(1,24,3),16)
 assert(countParts(world.Wake.Car,"Lunarc_")==0 and not world.Wake.Car:FindFirstChild("Blender"))
 assert(world.Wake.Car.Contact.SurfaceGui and world.Wake.Car.FBX.Cuerpo_001.LocalTransparencyModifier==0)
 for _,part in world.Wake:GetChildren() do
  if part.Name=="Blender" then assert(part.Material==r.Enum.Material.Metal) end
 end
 tick(detail,false,490,route.point(47,456,3),18)
 assert(not world.Bench:FindFirstChild("Blender") and not world.Road:FindFirstChild("Blender"))
 tick(detail,false,900,route.point(15,883,4),20)
 assert(not world.Rest.Tables:FindFirstChild("Blender") and not world:FindFirstChild("Boat"))
 if setting=="Enabled" then
  assert(countParts(world.Rest.Tables,"Lunarc_Table")==15,"Mallas fijas "..frozen..", triángulos editables "..(alive-baseline))
  for _,p in world.Rest.Tables:GetChildren() do
   if string.match(p.Name,"^Mesa") then checkCopy(world.Rest.Tables,"Table",p) end
  end
 else
  assert(world.Rest.Tables.Mesa.LocalTransparencyModifier==0)
 end
 tick(detail,false,1490,route.road(1490).Position,16)
 checkBanks(world.Bridge)
 assert(not world.First:FindFirstChild("Blender") and world.First.Asphalt.Transparency==0 and world.First.FBX.Pintura_001.Transparency==0)
 assert(world.Rest.Tables.Mesa.LocalTransparencyModifier==0)
 if setting=="Enabled" then
  tick(detail,false,2620,route.foot,24)
  assert(countParts(world.Wall.Bank,"Blender")==4 and alive==baseline)
  assert(frozen>4 and countParts(world.Wall.Ladder,"Lunarc_Rung")>=28)
  tick(detail,false,2620,route.foot+r.Vector3.new(0,105,0),10)
  local shade=false
  for _,part in world.Wall.Ladder:GetChildren() do
   if part.Name=="Lunarc_Rung" and part.Color.G<.8 then
    assert(part.SurfaceAppearance.Color==r.Color3.new(1,1,1))
    shade=true
   end
  end
  assert(shade,"Falta la sombra del prado sobre la madera")
  tick(detail,false,2620,route.door,24)
  checkCopy(world.Wall.House,"Door",world.Wall.House.Puerta)
  assert(alive==baseline)
 end
 tick(detail,true,0,pos,3)
end

-- El suelo nativo sostiene al avatar durante la preparación de las mallas.
-- El recorrido usa las páginas reales de El otro lado, con un solo molde disponible.
do
 mode="Enabled"
 local hills=req(shared.road.Hills)
 local prairie=req(shared.appearances.road.Prairie).prairie(world)
 local field=prairie.Relieve
 local blades=req(client.OtherSide).OtherSide.new()
 local job2=Detail.new()
 local p=hills.hill(0,5,1)
 for _,part in field:GetChildren() do part.LocalTransparencyModifier=0 end
 blades:update(world,true,p)
 for i=1,22 do job2:update(world,1,false,2640,p,i,true) end
 assert(countParts(field,"Blender")==9 and field.Hierba.LocalTransparencyModifier==1)
 local pradera=game.Workspace.Pradera
 local before=total
 blades:update(world,true,hills.hill(150,115,1))
 assert(not pradera:FindFirstChild("Ciudad hundida"))
 blades:update(world,true,hills.rim)
 local city=pradera:FindFirstChild("Ciudad hundida")
 assert(city and countParts(city,"Blender")==9 and total-before>120000)
 assert(city.Talud.Transparency==0 and not city.Talud.CanCollide and not city.Fondo.CanQuery)
 assert(not pradera:FindFirstChild("Anillos") and alive==baseline)
 blades:update(world,true,hills.highField)
 assert(not city.Parent)
 blades:update(world,false,route.foot)
 job2:update(world,1,false,2590,route.foot,38,false)
 assert(not pradera.Parent and field.Hierba.Transparency==1 and field.Hierba.LocalTransparencyModifier==0)
 job2:clear()
 job2:clear()
 assert(not field:FindFirstChild("Blender") and alive==baseline)
 print("El otro lado · relieve, casas y cambio de mapa.",total-before,"triángulos en la ciudad.")
end

local atEnd=released
releaseSky()
assert(not cube.Parent and released==atEnd+6)
releaseSky()
assert(released==atEnd+6)
