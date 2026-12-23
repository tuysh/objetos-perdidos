-- Abrir la puerta es el último gesto del capítulo. La hoja solo gira para quien
-- entra, por lo que el resto del grupo puede probarla en otro momento.
local Storage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Tween = game:GetService("TweenService")
local Config = require(Storage.Shared.Config).DREAM
local Events = require(Storage.Shared.DreamRemotes)
local Copy = require(Storage.Shared.Story.Dream)
local Theme = require(Storage.Common.Theme)
local Ui = require(Storage.Common.Ui)
local Sfx = require(Storage.Common.Sfx)
local Mix = require(script.Parent.Mix)
local C = Theme.color

local function credits(gui)
	local panel = Ui.new("Frame",{
		Name="Credits",Size=UDim2.fromScale(0.85,0.63),AnchorPoint=Vector2.new(0.5,0.5),
		BackgroundTransparency=1,Position=UDim2.fromScale(0.5,0.5),Visible=false,
	},gui)
	Ui.new("UISizeConstraint",{MaxSize=Vector2.new(631,400)},panel)
	local label = Ui.label({
		Text=Copy.lines.End,TextColor3=C.paper,TextTransparency=1,FontFace=Theme.font.type,
		Position=UDim2.fromScale(0,0.27),Size=UDim2.fromScale(1,0.24),
	},panel)
	Ui.new("UITextSizeConstraint",{MaxTextSize=48},label)
	local function stay() Events.Intent:FireServer("Stay") end
	local function button(text,y,onClick)
		Ui.button(text,{
			Size=UDim2.fromScale(0.64,0.14),Position=UDim2.fromScale(0.18,y),BackgroundColor3=C.paper,Modal=true,
		},panel,onClick)
	end
	button(Copy.album.stay,0.66,stay)
	if not RunService:IsStudio() then
		button(Copy.album.leave,0.85,function() Events.Intent:FireServer("Lobby") end)
	end
	Ui.modal(panel,{onBack=stay,silent=true})
	return panel,label
end

local function smooth(x)
	local a = math.clamp(x,0,1)
	return a*a*(3-2*a)
end

return function(director,threshold)
	local serial = director:take("end")
	local camera = workspace.CurrentCamera
	local fov = camera.FieldOfView
	camera.CameraType = Enum.CameraType.Scriptable
	camera.FieldOfView = 71
	local panel,title = credits(director.gui)
	local veil = director.veil
	veil.BackgroundColor3 = C.paper
	local field = workspace.Dream.Field
	local door = field.House.ChapterDoor
	local original = door:GetPivot()
	-- El eje pasa por la esquina interior para que la hoja libre la jamba.
	local hinge = threshold*CFrame.new(-3.54,0,-0.27)
	local relative = hinge:ToObjectSpace(original)
	local start = os.clock()
	local connection
	Mix.isolate(true)
	local creak = Sfx.make("door.open",game:GetService("SoundService"),{volume=0.42,speed=0.82,group=Mix.effects})
	director.cleanup = function()
		if connection then connection:Disconnect() end
		if door.Parent then door:PivotTo(original) end
		creak:Destroy()
		Mix.isolate(false)
		panel:Destroy()
		camera.FieldOfView = fov
		camera.CameraType = Enum.CameraType.Custom
	end
	creak:Play()
	connection = RunService.RenderStepped:Connect(function()
		if director.serial~=serial then return end
		local t = os.clock()-start
		local a = smooth((t-0.18)/(Config.doorTime-0.18))
		local step = smooth((t-0.72)/1.58)
		door:PivotTo(hinge*CFrame.Angles(0,a*math.rad(86),0)*relative)
		camera.CFrame = threshold*CFrame.new(0,4.61+0.045*math.sin(step*10),4.35-step*6.1)
		veil.BackgroundTransparency = 1-smooth((t-1.34)/0.85)
		if t<2.35 then return end
		connection:Disconnect()
		creak:Stop()
		veil.BackgroundColor3 = C.night
		task.delay(0.57,function()
			if director.serial~=serial then return end
			panel.Visible = true
			Tween:Create(title,TweenInfo.new(1),{TextTransparency=0}):Play()
		end)
	end)
end
