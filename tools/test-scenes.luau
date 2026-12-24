-- npm run build && lune run tools/test-scenes
-- Usa los constructores del place compilado. No simula la física de Humanoid.
local r=require("@lune/roblox")
local test=require("./load-place")("game.rbxlx")
local check=require("./check-landing")
local place,loadModule=test.place,test.load
local D = place.ServerScriptService.Game.dream
local Map = loadModule(place.ReplicatedStorage.Game.dream.Map)
local Search = loadModule(place.ReplicatedStorage.Game.dream.Search)
local Config = loadModule(place.ReplicatedStorage.Game.Config)
local World = loadModule(D.World)
local Journey = loadModule(D.Journey).Journey
local Passages = loadModule(D.Passages)
local keyCFrames = {}
local count = 0
local arrivals = 0
local function checkParty(room,center,port)
	local occupied = {}
	local label = room.name.."."..(port or (if room.spawn then "spawn" else "print"))
	local solids = {}
	for _,part in room.model:GetDescendants() do
		if part:IsA("BasePart") and part.CanCollide then table.insert(solids,part) end
	end
	for i=1,6 do
		local place = Passages.apart(room,center,occupied,port)
		if i==1 then assert(place==center) end
		local feet = place.Position
		local body = feet+r.Vector3.new(0,3,0)
		for _,pos in occupied do assert((pos-body).Magnitude>=Config.DREAM.arrivalGap-0.01,label) end
		table.insert(occupied,body)
		check.landing(room,place,solids)
		assert(not Passages.at(room,body),label.." rebota")
		local margin = if i==1 and not port and not room.spawn then 1.65 else 1.22
		for _,part in solids do
			local delta=part.CFrame:PointToObjectSpace(body)
			local w=part.Size*0.5
			assert(math.abs(delta.X)>=w.X+margin or math.abs(delta.Z)>=w.Z+margin or math.abs(delta.Y)>=w.Y+2.6,label.." / "..i.." / "..part.Name)
		end
		if room.name=="Field" and not port then
			local note=room.actions.Table
			assert((note.part.CFrame.Position-body).Magnitude<=note.radius)
			assert((room.actions.Eco.part.CFrame.Position-body).Magnitude>room.actions.Eco.radius)
		end
		arrivals+=1
	end
end
local function checkRoom(rooms,room)
	for _,part in room.model:GetDescendants() do
		if part:IsA("BasePart") then
			for _,n in {part.CFrame:GetComponents()} do
				assert(n==n and math.abs(n)<5000,part:GetFullName())
			end
		end
	end
	for port,gate in room.gates do
		local name = room.name.."."..port
		local to = room.routes[port]
		local frame = room.model:FindFirstChild(port,true)
		assert((frame:FindFirstChild("Slipper")~=nil)==(to.id==room.stitch),name)
		assert(Passages.at(room,gate*r.Vector3.new(0,2.5,-1.5))==to,name)
		assert(not Passages.at(room,gate*r.Vector3.new(4,2.5,0)),name)
		local dst = rooms[to.room]
		local point = Passages.landing(dst,to.port)
		checkParty(dst,point,to.port)
		if to.port then
			assert(dst.routes[to.port].room==room.name)
			assert(point.LookVector:Dot(dst.gates[to.port].LookVector)>0.99)
		else
			assert(room.name=="Bedroom" and point==rooms.Field.spawn)
		end
		count += 1
	end
	for id,action in room.actions do
		local p = action.part.CFrame.Position
		assert(not Passages.inReach(room,action,p+r.Vector3.new(60,0,0)),id)
	end
end

-- Dejar margen para los reflejos. Tanto los bancos bajos como las nubes
-- altas tienen que conservar dos tonos distinguibles sin el filtro.
local function checkWhites(room,names)
	local lo,hi={},{}
	for _,p in room.model:GetDescendants() do
		local key=p.Name
		if names[key] and p:IsA("BasePart") then
			local c=p.Color
			assert(math.max(c.R,c.G,c.B)<=240/255,room.name.."."..key)
			-- Luma Rec. 709 de la paleta, antes de la iluminación de Roblox.
			local y=0.2126*c.R+0.7152*c.G+0.0722*c.B
			lo[key]=math.min(lo[key] or 1,y)
			hi[key]=math.max(hi[key] or 0,y)
		end
	end
	for key in names do
		assert(hi[key],key)
		if key=="Cloud" or key=="CloudBank" then assert(hi[key]-lo[key]>0.15,key) end
	end
end

for i,seed in {2,119,32,64,167,16} do
	local variant = (i-1)%2
	local beds = ({1,6,4,2,6,1})[i]
	local run = Journey.new(Map.generateMap(seed),9+i%3)
	local built = World.build(run,beds,{NextInteger=function() return variant end})
	local rooms,world = built.rooms,built.folder
	World.host(rooms.Field)
	local players = {}
	for j=1,beds do table.insert(players,{UserId=j}) end
	World.sleepers(rooms.Bedroom,players)
	local figures = rooms.Bedroom.figures
	assert(#figures:GetChildren()==beds and figures.Sleeper:GetAttribute("Tint")==figures.Sleeper.Pajamas.Color)
	World.sleepers(rooms.Bedroom,{players[1]})
	assert(#rooms.Bedroom.figures:GetChildren()==1)
	world.Parent = place.Workspace
	assert(rooms.Field.model.Spawn and rooms.Field.model.Eco)
	local eco
	for _,child in rooms.Field.model:GetChildren() do
		if child.Name=="Eco" and child:IsA("Model") then eco=child end
	end
	assert(eco and eco:GetAttribute("Rig")=="eco")
	local pupils=0
	for _,p in eco:GetDescendants() do
		if p.Name=="Optic" then
			pupils+=1
			assert(not p.Anchored and not p.CanCollide and p.WeldConstraint.Part0==eco.Head)
		end
	end
	assert(pupils==2)
	check.plaque(rooms.Field)
	assert(rooms.Pool.model.ClosedGate.Closed.Sign.TextLabel.Text=="CERRADO DESDE 1996")
	for _,room in rooms do
		checkRoom(rooms,room)
		for key,group in room.details do
			assert((group.Parent~=nil)==(run:visible(key)==true),key)
		end
	end
	checkParty(rooms.Bedroom,rooms.Bedroom.spawn)
	local square = rooms.School.square
	assert(Passages.onSquare(rooms.School,square*r.Vector3.new(0,2.5,0)))
	assert(not Passages.onSquare(rooms.School,square*r.Vector3.new(0,5,0)))
	local gallery = rooms.Gallery
	local foot = gallery.still*r.Vector3.new(0,2.5,0)
	local waiting,moving = {},{}
	local pause = Passages.paused
	assert(not pause(gallery,waiting,foot,true,0))
	assert(not pause(gallery,moving,foot,true,1))
	assert(not pause(gallery,moving,foot+r.Vector3.new(0,0,2),true,3))
	assert(not pause(gallery,moving,foot,false,8))
	assert(pause(gallery,waiting,foot,true,Config.DREAM.stillTime))
	assert(not pause(gallery,waiting,foot+r.Vector3.new(0,0,8),true,4))
	local function checkTrace(room,id,shown)
		local action = assert(rooms[room].actions[id],room.."."..id)
		assert(Passages.inReach(rooms[room],action,action.part.CFrame.Position)==shown,id)
		if not shown then return end
		if i==1 then keyCFrames[id] = action.part.CFrame end
		if i==2 then assert(keyCFrames[id]~=action.part.CFrame,id.." sin variante") end
	end
	for _,row in {
		{"Hall","Lift","HallCorner"}, {"Pool","Board","PoolCorner"}, {"School","Skip","Diario"},
		{"Park","Swing","Reloj"}, {"Gallery","Reflection","Anillo"}, {"Party","Chair","Caja"},
		{"Station","Shadow","Medalla"}, {"Beach","Beacon","Brujula"},
	} do
		local room,clue,id = table.unpack(row)
		checkTrace(room,id,false)
		assert(run:act(clue).line)
		if clue=="Shadow" then
			local n=assert(Search.ticket(run.flags))
			World.refresh(rooms,run)
			assert(rooms.Station.details["Ticket"..n].Parent)
			assert(not rooms.Station.details.Letter.Parent)
			assert(run:act("Case"..n).line=="Shadow")
		elseif clue=="Beacon" then
			local beach=rooms.Beach
			for j=0,1 do
				local target=Search.litSand(beach.cf:PointToObjectSpace(beach.sand),j)
				local step=beach.cf*(target+r.Vector3.new(0,2.42,0))
				assert(not Passages.onSand(beach,step+r.Vector3.new(8,0,0),run.flags))
				assert(Passages.onSand(beach,step,run.flags))
				assert(run:act("Follow").line)
				assert(not Passages.onSand(beach,step,run.flags))
			end
		end
		World.refresh(rooms,run)
		checkTrace(room,id,true)
		assert(run:act(id).line)
		World.refresh(rooms,run)
		checkTrace(room,id,false)
	end
	assert(run:arrive("Bedroom").line=="Foto")
	assert(run:act("Table").line=="MissingBoth")
	local bedroom=rooms.Bedroom
	assert(not bedroom.details.Ninth.Parent)
	for n,name in {"Pool","Hall","Party","Station","Park","Gallery","Beach","School"} do
		local room=rooms[name]
		assert(room.views["Print"..name] and room.actions["Print"..name],name)
		checkParty(room,Passages.byCamera(room))
		assert(not room.details["Proof"..name].Parent and not bedroom.details["Negative"..name].Parent)
		assert(not room.details["Evidence"..name].Parent)
		assert(run:act("Print"..name).changed)
		World.refresh(rooms,run)
		assert(room.details["Proof"..name].Parent and bedroom.details["Negative"..name].Parent)
		assert(room.details["Evidence"..name].Parent)
		assert((bedroom.details.Ninth.Parent~=nil)==(n==8))
		assert((bedroom.details.Llave.Parent~=nil)==(n==8))
		if n==7 then assert(run:act("Table").line=="MissingFeather") end
	end
	assert(bedroom.details.Feather.Parent and bedroom.details.Petal.Parent)
	assert(run:act("Table").line=="Under")
	World.refresh(rooms,run)
	local view = bedroom.model:GetAttribute("Memory")
	assert((view.Position-bedroom.views.Bed.pose.Position).Magnitude<0.001)
	assert(view.LookVector:Dot(bedroom.views.Bed.pose.LookVector)>0.9999)
	assert(bedroom.details.ExtraBed.Parent and bedroom.details.Llave.Parent)
	assert(run:act("Llave").line)
	World.refresh(rooms,run)
	assert(not bedroom.details.Sealed.Parent and not bedroom.details.Llave.Parent)
	assert(run:act("Table").line=="Path" and run.count==#Config.LOST_ITEMS)
	World.refresh(rooms,run)
	local field = rooms.Field
	assert(not field.details.Latch.Parent and field.details.LastPath.Parent)
	if i==1 then
		checkWhites(field,{Cloud=true,CloudBank=true,CloudSea=true,Wire=true,Picket=true,Gable=true})
		checkWhites(rooms.Pool,{Deck=true,Window=true,Skylight=true,Floor=true})
		checkWhites(rooms.Beach,{Curve=true,Glow=true,Tower=true})
	end
	assert(not Passages.beyondFence(field,r.Vector3.new(0,4,-109),false))
	assert(Passages.beyondFence(field,r.Vector3.new(0,4,-112),false))
	assert(not Passages.beyondFence(field,r.Vector3.new(-112,11,0),true))
	assert(not Passages.beyondFence(field,r.Vector3.new(Config.VIGIL.west+2,18,0),false))
	assert(Passages.beyondFence(field,r.Vector3.new(Config.VIGIL.west-2,18,0),true))
	assert(Passages.beyondFence(field,r.Vector3.new(8,4,-127),true))
	for z=-110,-233,-1 do
		assert(not Passages.beyondFence(field,r.Vector3.new(0,4,z),true))
	end
	assert(Passages.inReach(field,field.actions.EnterHouse,field.threshold*r.Vector3.new(0,3,5)))
	assert(run:act("EnterHouse").line=="End")
	world:Destroy()
end
assert(count==6*23)
assert(arrivals==6*(count+6*9))
print("10 lugares, 6 partidas, 138 extremos y",arrivals,"llegadas. Ocho pistas verificadas en ambas variantes.")
