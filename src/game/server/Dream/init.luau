local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local Storage = game:GetService("ReplicatedStorage")
local Teleport = game:GetService("TeleportService")
local Places = require(Storage.Common.Places)
local Shared = Storage.Shared
local Config = require(Shared.Config).DREAM
local Map = require(Shared.DreamMap)
local Copy = require(Shared.Story.Dream)
local Events = require(Shared.DreamRemotes)
local Journey = require(script.Journey)
local World = require(script.World)
local Travel = require(script.Travel)
local Passages = require(script.Passages)
local Dream = {}

local function beds(first)
	local data = first:GetJoinData().TeleportData
	local n = if typeof(data)=="table" then data.beds else nil
	return if n==2 or n==4 or n==6 then n else 1
end

local function wake(player)
	if RunService:IsStudio() or Places.LOBBY==0 then
		Events.Update:FireClient(player,"Line","Studio")
		return
	end
	local ok = pcall(function() Teleport:TeleportAsync(Places.LOBBY,{player}) end)
	if not ok then Events.Update:FireClient(player,"Line","Failed") end
end

function Dream.start()
	local first = Players:GetPlayers()[1] or Players.PlayerAdded:Wait()
	local rng = Random.new()
	local map = Map.generate(Config.mapId or rng:NextInteger(0,Map.count-1))
	local row = ({1,map.shortcut,4})[rng:NextInteger(1,3)]
	local run = Journey.new(map,map.routes[map.rows[row][1]].cross.id)
	local rooms,folder = World.build(run,beds(first),rng)
	World.host(rooms.Field)
	if RunService:IsStudio() then print(string.format("[Dream] Mapa %03d",map.seed)) end

	local function changed(line,player)
		World.refresh(rooms,run)
		local pending = false
		for item in run.found do
			if not run.delivered[item] then
				pending = true
				break
			end
		end
		rooms.Field.actions.Table.prompt.ActionText = Copy.prompt("Table",pending)[1]
		Events.Update:FireAllClients("Album",run:album())
		if line then Events.Update:FireAllClients("Line",line,player) end
		if line=="Memory" then Events.Update:FireClient(player,"View",line,rooms.Bedroom.views.Bed) end
	end
	local travel = Travel.new(rooms,run,changed)
	local function interact(player,room,id)
		local line,update = run:act(id)
		if not line then return end
		if line=="End" then
			travel:finish(player)
			return
		end
		if update then
			changed(line,player)
		else
			Events.Update:FireClient(player,"Line",line)
		end
		if room.views[id] then Events.Update:FireClient(player,"View",id,room.views[id]) end
	end

	for name,room in rooms do
		for id,action in room.actions do
			local text = Copy.prompt(id)
			local prompt = Instance.new("ProximityPrompt")
			prompt.ActionText,prompt.ObjectText = text[1],text[2]
			prompt.MaxActivationDistance = action.radius
			prompt.RequiresLineOfSight = false -- también bajo la mesa o detrás del papel
			prompt.KeyboardKeyCode = Enum.KeyCode.E
			prompt.Parent = action.part
			action.prompt = prompt
			prompt.Triggered:Connect(function(player)
				local state = travel:ready(player)
				if not state or state.room~=name or not prompt.Enabled then return end
				if not Passages.inReach(room,action,state.root.Position) then return end
				if os.clock()<(state.nextAction or 0) then return end
				state.nextAction = os.clock()+0.35
				interact(player,room,id)
			end)
		end
	end
	World.refresh(rooms,run)
	folder.Parent = workspace
	local nextSync,nextExit = {},{}
	Events.Intent.OnServerEvent:Connect(function(player,op,value)
		if op=="Ready" then
			travel:confirm(player,value)
		elseif op=="Sync" and os.clock()>=(nextSync[player] or 0) then
			nextSync[player] = os.clock()+1
			Events.Update:FireClient(player,"Album",run:album())
			local state = travel:ready(player)
			if state then Events.Update:FireClient(player,"Here",state.room,state.root.CFrame) end
		elseif op=="Photo" then
			travel:move(player)
		elseif op=="Stay" then
			travel:stay(player)
		elseif op=="Lobby" and travel.people[player] and travel.people[player].ending
			and os.clock()>=(nextExit[player] or 0) then
			nextExit[player] = os.clock()+4
			wake(player)
		end
	end)
	Events.Intent:SetAttribute("Open",true)
	Teleport.TeleportInitFailed:Connect(function(player)
		Events.Update:FireClient(player,"Line","Failed")
	end)
	local dreamers = {}
	Players.PlayerRemoving:Connect(function(player)
		travel.people[player],nextSync[player],nextExit[player] = nil,nil,nil
		local index = table.find(dreamers,player)
		if index then
			table.remove(dreamers,index)
			World.sleepers(rooms.Bedroom,dreamers)
		end
	end)
	local function join(player)
		if table.find(dreamers,player) then return end
		table.insert(dreamers,player)
		World.sleepers(rooms.Bedroom,dreamers)
		task.spawn(function() travel:spawn(player) end)
	end
	Players.PlayerAdded:Connect(join)
	for _,player in Players:GetPlayers() do join(player) end

	local elapsed = 0
	RunService.Heartbeat:Connect(function(dt)
		elapsed += dt
		if elapsed>=Config.tick then
			elapsed = 0
			travel:tick(interact)
		end
	end)
end

return Dream
