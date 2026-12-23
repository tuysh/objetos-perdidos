local Players = game:GetService("Players")
local Storage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Ui = require(Storage.Common.Ui)
local Copy = require(Storage.Shared.Story.Dream)
local Events = require(Storage.Shared.DreamRemotes)
local Album = require(script.Album)
local Ambience = require(script.Ambience)
local Captions = require(script.Captions)
local Director = require(script.Director)
local Finale = require(script.Finale)
local Motion = require(script.Motion)
local Score = require(script.Score)
local Dream = {}

function Dream.start()
	Score.start()
	local gui = Ui.screen("DreamAlbum")
	gui.DisplayOrder = 12
	local album = Album.new(gui)
	local director = Director.new(album)
	local captions = Captions.new()
	local room,model,home
	local data = {flags={},found={},count=0}
	local function enter(id,pose)
		local previous = room
		room,model,home = id,nil,nil
		captions:clear()
		album:setRoom(id)
		director:release(pose)
		Ambience:enter(id,pose)
		Motion.clear()
		if previous~=id then captions:show(Copy.places[id],true) end
	end
	album.panel:GetPropertyChangedSignal("Visible"):Connect(function()
		if album.panel.Visible then captions:clear() end
	end)

	Events.Update.OnClientEvent:Connect(function(op,a,b,c)
		if op=="Album" then
			data = a
			album:setData(a)
		elseif op=="Here" then
			enter(a,b)
		elseif op=="Fade" then
			captions:clear()
			Score.prepare(a)
			director:cross(a,b,c)
		elseif op=="Stay" then
			director:release()
			captions:line("Stay")
		elseif op=="Line" then
			Motion.show(a)
			if not album.panel.Visible and (director.mode~="end" or a=="Failed" or a=="Studio") then
				-- Todos leen lo ocurrido. El sonido de la acción se queda con quien la hizo.
				captions:line(a,b~=nil and b~=Players.LocalPlayer,model)
			end
		elseif op=="View" then
			Motion.show(a)
			director:view(a,b)
		elseif op=="Finale" then
			captions:clear()
			Score.quiet(true)
			Finale(director,a)
		end
	end)
	local last = 0
	RunService.Heartbeat:Connect(function()
		local now = os.clock()
		if not room or now-last<1/30 then return end
		last = now
		Score.update()
		local character = Players.LocalPlayer.Character
		local root = character and character:FindFirstChild("HumanoidRootPart")
		if director.mode=="end" or not root then
			captions:bearing(nil,nil)
			return
		end
		if not model or not model.Parent then
			local world = workspace:FindFirstChild("Dream")
			model = world and world:FindFirstChild(room)
			if not model then return end
			home = model:GetAttribute("WayBack")
			Motion.enter(model)
		end
		local pos = root.Position
		if room=="Field" and pos.Y<4 and math.max(pos.X,pos.Z)>83 and pos.Magnitude<180 then director:fall() end
		Motion.update(now,pos,data.flags,data.count)
		if not director.mode and not album.panel.Visible then
			Ambience:approach(pos,Motion.doors,data.count==8)
		end
		local compass = data.found.Brujula and not director.mode
		captions:bearing(root.Position,if compass then home else nil)
	end)
	-- El servidor puede estar construyendo las salas o el cliente haber llegado tarde.
	if not Events.Intent:GetAttribute("Open") then Events.Intent:GetAttributeChangedSignal("Open"):Wait() end
	Events.Intent:FireServer("Sync")
end

return Dream
