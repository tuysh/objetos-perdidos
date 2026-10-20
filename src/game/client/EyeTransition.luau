-- Al amanecer, a veces: pantalla negra con un ojo que te mira. "te vi".
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local SoundService = game:GetService("SoundService")
local TweenService = game:GetService("TweenService")
local UserInputService = game:GetService("UserInputService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local CollectionRemotes = require(ReplicatedStorage.Common.CollectionRemotes)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local Ui = require(ReplicatedStorage.Common.Ui)

local EyeTransition = {}

local W, H = 500, 240
local showing = false

local function tween(inst: Instance, t: number, props, style: Enum.EasingStyle?)
	TweenService:Create(inst, TweenInfo.new(t, style or Enum.EasingStyle.Quad), props):Play()
end

local function show()
	showing = true
	local gui = Ui.new("ScreenGui", {
		Name = "EyeTransition",
		DisplayOrder = 200,
		IgnoreGuiInset = true,
		ScreenInsets = Enum.ScreenInsets.None,
		ResetOnSpawn = false,
	}, Players.LocalPlayer:WaitForChild("PlayerGui"))
	local bg = Ui.new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.new(0, 0, 0), BorderSizePixel = 0, Active = false, Interactable = false }, gui)
	local holder = Ui.new("Frame", { Size = UDim2.fromOffset(W, H), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), BackgroundTransparency = 1 }, bg)
	Ui.new("UIScale", { Scale = math.clamp(math.min(workspace.CurrentCamera.ViewportSize.X / 600, workspace.CurrentCamera.ViewportSize.Y / 340), 0.4, 1.4) }, holder)

	local eye = Ui.new("CanvasGroup", { Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.fromRGB(232, 222, 214), GroupTransparency = 1 }, holder)
	Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, eye)
	Ui.new("UIGradient", { Color = ColorSequence.new(Color3.fromRGB(255, 245, 240), Color3.fromRGB(200, 170, 165)), Rotation = 90 }, eye)
	for i = 1, 16 do -- venas rojas
		local left = i % 2 == 0
		local len = math.random(50, 110)
		Ui.new("Frame", {
			Size = UDim2.fromOffset(len, math.random(1, 2)),
			AnchorPoint = Vector2.new(left and 0 or 1, 0.5),
			Position = UDim2.new(left and 0 or 1, left and math.random(0, 30) or -math.random(0, 30), 0.5, math.random(-45, 45)),
			Rotation = math.random(-35, 35),
			BackgroundColor3 = Color3.fromRGB(170, 25, 25),
			BackgroundTransparency = 0.3 + math.random() * 0.3,
			BorderSizePixel = 0,
		}, eye)
	end
	local iris = Ui.new("Frame", { Size = UDim2.fromOffset(150, 150), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), BackgroundColor3 = Color3.fromRGB(70, 110, 60) }, eye)
	Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, iris)
	Ui.new("UIStroke", { Color = Color3.fromRGB(15, 25, 15), Thickness = 5 }, iris)
	Ui.new("UIGradient", { Color = ColorSequence.new({ ColorSequenceKeypoint.new(0, Color3.fromRGB(30, 50, 25)), ColorSequenceKeypoint.new(0.5, Color3.fromRGB(150, 160, 70)), ColorSequenceKeypoint.new(1, Color3.fromRGB(35, 55, 30)) }), Rotation = 90 }, iris)
	local pupil = Ui.new("Frame", { Size = UDim2.fromOffset(60, 60), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), BackgroundColor3 = Color3.new(0, 0, 0) }, iris)
	Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, pupil)
	local lids = {}
	for i = 1, 2 do -- párpados (negros como el fondo)
		lids[i] = Ui.new("Frame", { Size = UDim2.fromScale(1, 0.52), Position = UDim2.fromScale(0, i == 1 and -0.52 or 1), BackgroundColor3 = Color3.new(0, 0, 0), BorderSizePixel = 0, ZIndex = 5 }, eye)
	end
	local text = Ui.label({ Size = UDim2.fromOffset(200, 22), AnchorPoint = Vector2.new(0.5, 1), Position = UDim2.new(0.5, 0, 1, -24), Text = Lines.dawnEye, TextTransparency = 1, TextColor3 = Color3.fromRGB(190, 190, 190) }, bg)

	local id, custom = Config.sound("Whisper")
	local snd = Ui.new("Sound", { SoundId = id, Volume = 0.8 }, gui)
	if not custom then
		snd.PlaybackSpeed = 0.5
		Instance.new("ReverbSoundEffect", snd)
		Instance.new("PitchShiftSoundEffect", snd).Octave = 0.6
		Instance.new("DistortionSoundEffect", snd).Level = 0.4
	end
	snd:Play()
	CollectionRemotes.ClientEvent:FireServer("ojo")

	local t0 = os.clock()
	local pos = Vector2.zero
	local conn = RunService.RenderStepped:Connect(function(dt)
		local t = os.clock() - t0
		local target = Vector2.new(math.sin(t * 0.9) * 0.5, math.cos(t * 0.6) * 0.3) -- a la deriva
		if UserInputService.MouseEnabled then
			local c = holder.AbsolutePosition + holder.AbsoluteSize / 2
			local d = UserInputService:GetMouseLocation() - c
			target = Vector2.new(math.clamp(d.X / 300, -1, 1), math.clamp(d.Y / 200, -1, 1))
		end
		pos = pos:Lerp(target, math.min(1, dt * 3))
		iris.Position = UDim2.new(0.5, pos.X * 130, 0.5, pos.Y * 28)
	end)

	task.spawn(function()
		tween(eye, 0.5, { GroupTransparency = 0 })
		task.wait(0.8)
		tween(text, 1.2, { TextTransparency = 0.2 })
		task.wait(0.6)
		tween(pupil, 0.12, { Size = UDim2.fromOffset(115, 115) }, Enum.EasingStyle.Back) -- se dilata de golpe
		task.wait(0.7)
		tween(lids[1], 0.12, { Position = UDim2.fromScale(0, 0) })
		tween(lids[2], 0.12, { Position = UDim2.fromScale(0, 0.48) })
		task.wait(0.25)
		tween(lids[1], 0.25, { Position = UDim2.fromScale(0, -0.52) })
		tween(lids[2], 0.25, { Position = UDim2.fromScale(0, 1) })
		task.wait(1.0)
		tween(eye, 0.6, { GroupTransparency = 1 })
		tween(text, 0.6, { TextTransparency = 1 })
		tween(bg, 0.6, { BackgroundTransparency = 1 })
		task.wait(0.7)
		conn:Disconnect()
		gui:Destroy()
		showing = false
	end)
end

function EyeTransition.start()
	local last = workspace:GetAttribute("Phase")
	workspace:GetAttributeChangedSignal("Phase"):Connect(function()
		local phase = workspace:GetAttribute("Phase")
		if last == "Night" and phase == "Day" and not showing and math.random() < Config.DAWN_EYE_CHANCE then
			show()
		end
		last = phase
	end)
end

return EyeTransition
