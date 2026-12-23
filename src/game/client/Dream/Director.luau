-- Las cámaras de pista son breves y solo se aplican a quien interactúa.
local Players = game:GetService("Players")
local Storage = game:GetService("ReplicatedStorage")
local Tween = game:GetService("TweenService")
local Input = game:GetService("UserInputService")
local Ui = require(Storage.Common.Ui)
local Sfx = require(Storage.Common.Sfx)
local C = require(Storage.Common.Theme).color
local Config = require(Storage.Shared.Config).DREAM
local Copy = require(Storage.Shared.Story.Dream)
local Events = require(Storage.Shared.DreamRemotes)
local Director = {}
Director.__index = Director

local function fade(veil,opacity,time)
	Tween:Create(veil,TweenInfo.new(time),{BackgroundTransparency=1-opacity}):Play()
end

function Director.new(album)
	local gui = Ui.screen("DreamCut",true)
	gui.DisplayOrder = 50
	local self = setmetatable({gui=gui,album=album,serial=0},Director)
	self.veil = Ui.new("Frame",{
		Name="Blink",Size=UDim2.fromScale(1,1),BackgroundColor3=C.night,BorderSizePixel=0,BackgroundTransparency=1,
	},gui)
	local function back()
		if self.mode=="view" then self:release() end
	end
	self.skip = Ui.button(Copy.album.go,{
		Name="Back",Position=UDim2.fromScale(0.5,0.86),AnchorPoint=Vector2.new(0.5,0.5),
		Size=UDim2.fromOffset(122,40),Visible=false,BackgroundColor3=C.paper,
	},gui,back)
	Ui.hint(self.skip,Enum.KeyCode.Space,Enum.KeyCode.ButtonB)
	Input.InputBegan:Connect(function(key)
		if Input:GetFocusedTextBox() then return end
		if key.KeyCode==Enum.KeyCode.Space or key.KeyCode==Enum.KeyCode.ButtonB then back() end
	end)
	return self
end

function Director:release(arrival)
	self.serial += 1
	if self.cleanup then
		self.cleanup()
		self.cleanup = nil
	end
	for p,before in self.hidden or {} do
		if p.Parent then p.LocalTransparencyModifier = before end
	end
	for tag,enabled in self.tags or {} do
		if tag.Parent then tag.Enabled = enabled end
	end
	self.hidden,self.tags = nil,nil
	local falling = self.mode=="fall"
	self.mode,self.skip.Visible = nil,false
	self.album:hide(false)
	Ui.blockPrompts("Dream",false)
	if arrival then
		local camera = workspace.CurrentCamera
		camera.CameraType = Enum.CameraType.Custom
		camera.CFrame = CFrame.lookAt(arrival*Vector3.new(0,6.5,5),arrival*Vector3.new(0,3.5,-14))
	end
	self.veil.BackgroundColor3 = if falling then C.paper else C.night
	fade(self.veil,0,if falling then 0.64 else 0.34)
end

function Director:take(mode)
	self:release()
	-- En los primeros planos un pijama o un nombre sobre la puerta taparía la pista.
	if mode=="view" or mode=="end" then
		self.hidden,self.tags = {},{}
		for _,player in Players:GetPlayers() do
			local avatar = player.Character
			if not avatar then continue end
			for _,p in avatar:GetDescendants() do
				if p:IsA("BasePart") and p.Transparency<1 then
					self.hidden[p] = p.LocalTransparencyModifier
					p.LocalTransparencyModifier = 1
				end
			end
		end
		for _,gui in self.gui.Parent:GetChildren() do
			if gui.Name=="NameTag" and gui:IsA("BillboardGui") then
				self.tags[gui] = gui.Enabled
				gui.Enabled = false
			end
		end
	end
	self.mode = mode
	self.album:hide(true)
	Ui.blockPrompts("Dream",true)
	return self.serial
end

-- La pantalla se cubre al entrar en las nubes, antes de pasar bajo la escenografía.
-- El servidor sigue a cargo del regreso. El velo también caduca si se retrasa la red.
function Director:fall()
	if self.mode or os.clock()<(self.nextFall or 0) then return end
	self.nextFall = os.clock()+3
	local serial = self:take("fall")
	self.veil.BackgroundColor3 = C.paper
	fade(self.veil,1,0.18)
	task.delay(1.8,function()
		if self.serial==serial then self:release() end
	end)
end

function Director:cross(name,ticket,landing)
	local serial = self:take("cross")
	fade(self.veil,1,Config.fade)
	Sfx.play("jump",{speed=0.32,volume=0.09})
	Sfx.play("ui.page",{speed=0.37,volume=0.026})
	task.spawn(function()
		-- Una carpeta puede replicarse antes que su contenido. Busca suelo sólido
		-- bajo la llegada, sin contar personajes, adornos ni otros escenarios.
		local untilTime = os.clock()+Config.streamTimeout
		local filter = RaycastParams.new()
		filter.FilterType = Enum.RaycastFilterType.Include
		filter.RespectCanCollide = true
		local down = Vector3.new(0,-5,0)
		while self.serial==serial and os.clock()<untilTime do
			local folder = workspace:FindFirstChild("Dream")
			local room = folder and folder:FindFirstChild(name)
			if room then
				filter.FilterDescendantsInstances = {room}
				local hit = workspace:Raycast(landing+Vector3.yAxis*2.5,down,filter)
				if hit and math.abs(hit.Position.Y-landing.Y)<1 and hit.Normal.Y>0.5 then
					Events.Intent:FireServer("Ready",ticket)
					return
				end
			end
			task.wait(0.05)
		end
	end)
end

function Director:view(id,pose)
	if self.mode=="end" or self.mode=="cross" then return end
	local serial = self:take("view")
	local camera = workspace.CurrentCamera
	local old,fov = camera.CFrame,camera.FieldOfView
	local player = Players.LocalPlayer
	local body = player.Character and player.Character:FindFirstChildOfClass("Humanoid")
	local speed = body and body.WalkSpeed
	if body then body.WalkSpeed=0 end
	camera.CameraType = Enum.CameraType.Scriptable
	camera.CFrame = pose
	camera.FieldOfView = if id=="Board" then 81 else 70
	self.skip.Visible = id~="Memory"
	self.cleanup = function()
		if body and body.Parent then body.WalkSpeed=speed end
		camera.FieldOfView,camera.CFrame = fov,old
		camera.CameraType = Enum.CameraType.Custom
	end
	task.delay(if id=="Memory" then 1.38 else 3.26,function()
		if self.serial==serial then self:release() end
	end)
end

return Director
