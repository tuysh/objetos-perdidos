local Storage = game:GetService("ReplicatedStorage")
local Physics = game:GetService("PhysicsService")
local GROUP = "Dreamers"
local Config = require(Storage.Shared.Config).DREAM
local Events = require(Storage.Shared.DreamRemotes)
local Passages = require(script.Parent.Passages)
local Travel = {}
Travel.__index = Travel

local function place(character,root,cf)
	root.AssemblyLinearVelocity = Vector3.zero
	root.AssemblyAngularVelocity = Vector3.zero
	character:PivotTo(cf*CFrame.new(0,3.4,0))
end

function Travel.new(rooms,run,onChange)
	-- Varios jugadores pueden aparecer en la misma salida sin empujarse al otro lado.
	if not Physics:IsCollisionGroupRegistered(GROUP) then Physics:RegisterCollisionGroup(GROUP) end
	Physics:CollisionGroupSetCollidable(GROUP,GROUP,false)
	return setmetatable({
		rooms=rooms,run=run,onChange=onChange,people={},serial=0,
	},Travel)
end

function Travel:spawn(player)
	local state = { room="Field", moving=true }
	self.people[player] = state
	local ok,err = pcall(function() player:LoadCharacterAsync() end)
	if self.people[player]~=state then return end
	local function retry()
		task.delay(Config.respawn,function()
			if self.people[player]==state then self:spawn(player) end
		end)
	end
	if not ok then
		warn("[Dream] "..tostring(err))
		retry()
		return
	end
	local character = player.Character
	local body = character and character:FindFirstChildOfClass("Humanoid")
	local root = character and character:FindFirstChild("HumanoidRootPart")
	if not root or not body or body.Health<=0 then
		retry()
		return
	end
	for _,p in character:GetDescendants() do
		if p:IsA("BasePart") then p.CollisionGroup = GROUP end
	end
	body.Died:Once(retry)
	state.body,state.root = body,root
	self:reset(player,state)
end

function Travel:reset(player,state)
	state.pause = nil
	local cf = self.rooms.Field.spawn
	place(player.Character,state.root,cf)
	state.moving,state.room,state.after = false,"Field",os.clock()+Config.reentry
	Events.Update:FireClient(player,"Here","Field",cf)
end

function Travel:ready(player)
	local state = self.people[player]
	if state and not state.moving and state.body.Health>0 and state.root.Parent and state.root.Parent==player.Character then
		return state
	end
	return nil
end

function Travel:confirm(player,serial)
	local state = self.people[player]
	if state and state.ticket==serial and state.moving then state.loaded = true end
end

-- El destino es una conexión del propio servidor, o la foto validada por el álbum.
function Travel:move(player, step)
	local state = self:ready(player)
	if not state or os.clock()<state.after then return end
	if not step and (state.room=="Bedroom" or not self.run:photo()) then return end
	state.pause = nil
	local origin = state.room
	local dest = if step then step.room else "Bedroom"
	local arrival = Passages.landing(self.rooms[dest],step and step.port)
	local root = state.root
	self.serial += 1
	state.ticket,state.moving,state.loaded = self.serial,true,false
	root.Anchored = true
	Events.Update:FireClient(player,"Fade",dest,state.ticket,arrival.Position)
	local start = os.clock()
	local ok = pcall(function()
		if workspace.StreamingEnabled then
			player:RequestStreamAroundAsync(arrival.Position,Config.streamTimeout)
		end
	end)
	while ok and self.people[player]==state and os.clock()-start<Config.streamTimeout do
		if state.loaded and os.clock()-start>=Config.fade then break end
		task.wait()
	end
	if self.people[player]~=state or not root.Parent then return end
	state.moving,state.ticket,state.after = false,nil,os.clock()+Config.reentry
	if state.body.Health<=0 or not ok or not state.loaded then
		state.blocked = step -- Se rearma al alejarse del umbral.
		root.Anchored = false
		Events.Update:FireClient(player,"Stay")
		return
	end
	place(player.Character,root,arrival)
	root.Anchored = false
	state.room = dest
	Events.Update:FireClient(player,"Here",dest,arrival)
	local story,changed = self.run:arrive(origin,step)
	if changed then self.onChange(story,player) end
end

-- Cada jugador abre la puerta en su momento. No hay una pantalla final global.
function Travel:finish(player)
	local state = self:ready(player)
	if not state or state.room~="Field" or self.run.count~=8 then return end
	local threshold = self.rooms.Field.threshold
	state.moving,state.ending = true,true
	state.root.Anchored = true
	place(player.Character,state.root,threshold*CFrame.new(0,0,5.7))
	Events.Update:FireClient(player,"Finale",threshold)
	task.delay(Config.doorTime,function()
		if self.people[player]==state and state.ending and state.root.Parent then
			place(player.Character,state.root,threshold*CFrame.new(0,0,-3))
		end
	end)
end

function Travel:stay(player)
	local state = self.people[player]
	if state and state.ending and state.body.Health>0 then
		state.ending = false
		self:reset(player,state)
		state.root.Anchored = false
	end
end

function Travel:tick(discover)
	for player in self.people do
		local state = self:ready(player)
		if not state or os.clock()<state.after then continue end
		local room = self.rooms[state.room]
		local p = state.root.Position
		local step = Passages.at(room,p)
		if state.blocked and state.blocked==step then continue end
		state.blocked = nil
		if p.Y<Config.rescue or (p-room.cf.Position).Magnitude>Config.spacing/2 then
			self:reset(player,state)
			Events.Update:FireClient(player,"Line","Fell")
		elseif state.room=="Field" and Passages.beyondFence(room,p,self.run.count==8) then
			self:reset(player,state)
			Events.Update:FireClient(player,"Line","Fence")
		elseif step then
			task.spawn(function() self:move(player,step) end)
		elseif not self.run.flags.Skip and Passages.onSquare(room,p)
			and state.body.FloorMaterial~=Enum.Material.Air then
			discover(player,room,"Skip")
		elseif room.still and not self.run.flags.Reflection
			and Passages.paused(room,state,p,state.body.FloorMaterial~=Enum.Material.Air,os.clock()) then
			discover(player,room,"Reflection")
		end
	end
end

return Travel
