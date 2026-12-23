-- rojo build game.project.json -o game.rbxlx && lune run tools/test-scenes
-- Ejecuta el código de geometría del place compilado. No simula la física de Humanoid.
local fs = require("@lune/fs")
local checkLanding = require("./check-landing")
local luau = require("@lune/luau")
local r = require("@lune/roblox")
local place = r.deserializePlace(fs.readFile("game.rbxlx"))
local modules = {}
local function loadModule(m)
	if modules[m] then return modules[m] end
	local env = table.clone(r)
	env.game,env.workspace,env.script,env.require = place,place.Workspace,m,loadModule
	-- Sin ruido en los vértices de LowPoly. Las variantes de la partida se fuerzan debajo.
	env.Random = {new=function()
		return {NextInteger=function(_,a) return a end,NextNumber=function(_,a,b) return if a then (a+b)/2 else 0.5 end}
	end}
	local chunk = luau.load(m.Source,{debugName=m:GetFullName(),environment=env})
	modules[m] = chunk()
	return modules[m]
end

local D = place.ServerScriptService.Server.Dream
local Map = loadModule(place.ReplicatedStorage.Shared.DreamMap)
local Config = loadModule(place.ReplicatedStorage.Shared.Config)
local World = loadModule(D.World)
local Journey = loadModule(D.Journey)
local Passages = loadModule(D.Passages)
local keyCFrames = {}
local count = 0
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
		assert(Passages.at(room,gate*r.Vector3.new(0,2.5,-1.5))==to,name)
		assert(not Passages.at(room,gate*r.Vector3.new(4,2.5,0)),name)
		local dst = rooms[to.room]
		local point = Passages.landing(dst,to.port)
		checkLanding(dst,point)
		assert(not Passages.at(dst,point*r.Vector3.new(0,2.5,0)),name.." rebota")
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

for i,seed in {2,119,32,64,167,16} do
	local variant = (i-1)%2
	local beds = ({1,6,4,2,6,1})[i]
	local run = Journey.new(Map.generate(seed),9+i%3)
	local rooms,world = World.build(run,beds,{NextInteger=function() return variant end})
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
	for _,room in rooms do
		checkRoom(rooms,room)
		for key,group in room.details do
			assert((group.Parent~=nil)==(run:visible(key)==true),key)
		end
	end
	checkLanding(rooms.Bedroom,rooms.Bedroom.spawn)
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
	local function check(room,id,shown)
		local action = rooms[room].actions[id]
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
		check(room,id,false)
		assert(run:act(clue))
		World.refresh(rooms,run)
		check(room,id,true)
		assert(run:act(id))
		World.refresh(rooms,run)
		check(room,id,false)
	end
	assert(run:arrive("Bedroom")=="Foto")
	assert(run:act("Table")=="Under")
	World.refresh(rooms,run)
	local bedroom = rooms.Bedroom
	local view = bedroom.model:GetAttribute("Memory")
	assert((view.Position-bedroom.views.Bed.Position).Magnitude<0.001)
	assert(view.LookVector:Dot(bedroom.views.Bed.LookVector)>0.9999)
	assert(bedroom.details.ExtraBed.Parent and bedroom.details.Llave.Parent)
	assert(run:act("Llave"))
	World.refresh(rooms,run)
	assert(not bedroom.details.Sealed.Parent and not bedroom.details.Llave.Parent)
	assert(run:act("Table")=="Path" and run.count==#Config.LOST_ITEMS)
	World.refresh(rooms,run)
	local field = rooms.Field
	assert(not field.details.Latch.Parent and field.details.LastPath.Parent)
	assert(not Passages.beyondFence(field,r.Vector3.new(0,4,-109),false))
	assert(Passages.beyondFence(field,r.Vector3.new(0,4,-112),false))
	assert(Passages.beyondFence(field,r.Vector3.new(-112,4,0),true))
	assert(Passages.beyondFence(field,r.Vector3.new(8,4,-127),true))
	for z=-110,-233,-1 do
		assert(not Passages.beyondFence(field,r.Vector3.new(0,4,z),true))
	end
	assert(Passages.inReach(field,field.actions.EnterHouse,field.threshold*r.Vector3.new(0,3,5)))
	assert(run:act("EnterHouse")=="End")
	world:Destroy()
end
assert(count==6*23)
print("10 lugares, 6 partidas, 138 extremos y sus llegadas. Ocho pistas verificadas en ambas variantes.")
