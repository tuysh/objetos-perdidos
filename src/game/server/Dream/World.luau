local Storage = game:GetService("ReplicatedStorage")
local Shared = Storage.Shared
local Scenes = Shared.Appearances.Dream
local Stage = require(Scenes.Stage)
local Map = require(Shared.DreamMap)
local Look = require(Shared.Appearances.Companion)
local Config = require(Shared.Config).DREAM
local Avatar = require(game:GetService("ServerScriptService").Common.Avatar)
local Sleeper = require(Scenes.Sleeper)
local World = {}

-- El cuarto recuerda las camas elegidas en el vestíbulo. En la hierba, en cambio,
-- se ve a los jugadores que entraron, incluso si había camas vacías.
function World.sleepers(bedroom, players)
	if bedroom.figures then bedroom.figures:Destroy() end
	local room = bedroom.lookout:at(CFrame.identity,"Dreamers")
	bedroom.figures = room.parent
	for i,player in players do
		Avatar.paint(Sleeper(room,i,#players),player.UserId)
	end
end

-- Las mismas referencias se conservan al retirar las pistas, incluso si son hijas
-- de un mueble. No se destruyen prompts ni se duplican conexiones al cambiar de estado.
function World.refresh(rooms, run)
	for _, room in rooms do
		for key, detail in room.details do
			local parent = if run:visible(key) then room.parents[key] else nil
			if detail.Parent ~= parent then detail.Parent = parent end
		end
		for key, action in room.actions do
			if action.prompt then
				action.prompt.Enabled = (key ~= "Window" or run:visible(key) == true)
					and (key ~= "EnterHouse" or run:visible(key))
					and (key ~= "Lift" or not run.flags.Lift)
			end
		end
	end
end

function World.build(run, beds, rng)
	local rooms = {}
	local folder = Instance.new("Folder")
	folder.Name = "Dream"
	local function add(id, index)
		local cf = CFrame.new(index%3*Config.spacing,0,math.floor(index/3)*Config.spacing)
		local s = Stage.new(id,cf,run.map.routes[id],Config.variant or rng:NextInteger(0,1))
		s.stitch = run.stitch
		require(Scenes[id])(s,beds)
		s.model.ModelStreamingMode = if id=="Bedroom" then Enum.ModelStreamingMode.Persistent else Enum.ModelStreamingMode.Atomic
		if s.gates.near then s.model:SetAttribute("WayBack",s.gates.near.Position) end
		s.parents = {}
		for key, group in s.details do s.parents[key] = group.Parent end
		for port in s.routes do assert(s.gates[port],id.."."..port) end
		rooms[id] = s
		s.model.Parent = folder
	end
	for i,id in Map.rooms do add(id,i-1) end
	add("Bedroom",#Map.rooms)
	World.refresh(rooms,run)
	return rooms,folder
end

function World.host(field)
	local pos = Vector3.new(-8,Look.HIP+Look.BODY.Y/2,-2)
	local cf = field.cf*CFrame.lookAt(pos,Vector3.new(0,pos.Y,11))
	local model,root = Look.assemble("Eco",cf,false,0)
	root.Anchored,root.CanCollide = true,false
	model.Parent = field.model

	-- CharacterAutoLoads está apagado. Incluso antes del primer PivotTo se pisa el llano.
	local spawn = Instance.new("SpawnLocation")
	spawn.Name,spawn.CFrame = "Spawn",field.spawn*CFrame.new(0,-0.2,0)
	spawn.Size = Vector3.new(7,0.4,6)
	spawn.Anchored,spawn.Transparency,spawn.Duration = true,1,0
	spawn.Parent = field.model
end

return World
