-- Al amanecer, a veces: todo se va a negro y un ojo se abre a mirarte. "te vi".
-- Coreografía (~6 s): fundido a negro · se entreabre, se abre del todo · busca a sacudidas ·
-- te encuentra (sigue al ratón) · "te vi" letra por letra · la pupila se dilata de golpe y todo
-- tiembla · dos parpadeos · se cierra despacio · vuelve la luz. El ojo es client/Eye.luau.
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")
local UserInputService = game:GetService("UserInputService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local CollectionRemotes = require(ReplicatedStorage.Common.CollectionRemotes)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local Theme = require(ReplicatedStorage.Common.Theme)
local Input = require(ReplicatedStorage.Common.Input)
local Ui = require(ReplicatedStorage.Common.Ui)
local Sfx = require(ReplicatedStorage.Common.Sfx)
local Eye = require(script.Parent.Eye)

local EyeTransition = {}

local W = 520 -- ancho del ojo (px, antes de ajustarlo a la pantalla)
local BLACK = Color3.fromRGB(6, 4, 8)
local showing = false

local function tween(inst: Instance, t: number, props, style: Enum.EasingStyle?, dir: Enum.EasingDirection?)
	local tw = TweenService:Create(inst, TweenInfo.new(t, style or Enum.EasingStyle.Sine, dir or Enum.EasingDirection.InOut), props)
	tw:Play()
	return tw
end

local function show()
	showing = true
	local gui = Ui.new("ScreenGui", {
		Name = "EyeTransition",
		DisplayOrder = 200,
		IgnoreGuiInset = true,
		ScreenInsets = Enum.ScreenInsets.None,
		ResetOnSpawn = false,
		Interactable = false,
	}, Players.LocalPlayer:WaitForChild("PlayerGui"))
	local bg = Ui.new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundColor3 = BLACK, BackgroundTransparency = 1, BorderSizePixel = 0, Active = false, Interactable = false }, gui)
	local holder = Ui.new("Frame", { Size = UDim2.fromOffset(W, W / 2), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.46), BackgroundTransparency = 1 }, bg)
	local view = workspace.CurrentCamera.ViewportSize
	local fit = math.clamp(math.min(view.X / 640, view.Y / 380), 0.45, 1.4)
	local scale = Ui.new("UIScale", { Scale = fit * 0.94 }, holder)
	local eye = Eye.new(holder, W, { lid = BLACK, veins = 16 })
	local text = Ui.label({
		Text = "",
		Size = UDim2.fromOffset(260, 30),
		AnchorPoint = Vector2.new(0.5, 0),
		Position = UDim2.new(0.5, 0, 0.46, W / 4 * fit + 28),
		FontFace = Theme.font.type,
		TextColor3 = Color3.fromRGB(196, 190, 196),
	}, bg)

	local heart = Sfx.make("heartbeat", gui, { volume = 0, speed = 0.8, looped = true })
	heart:Play()
	tween(heart, 1, { Volume = 0.6 })
	Sfx.make("whisper", gui, { volume = 0.7, looped = false }):Play()
	CollectionRemotes.ClientEvent:FireServer("ojo")

	-- Cuando te encuentra, te sigue (al ratón; con mando o táctil, te mira de frente). `shake`
	-- hace temblar todo un momento.
	local found, shakeUntil = false, 0
	local conn = RunService.RenderStepped:Connect(function()
		if found then
			if UserInputService.MouseEnabled then
				local c = holder.AbsolutePosition + holder.AbsoluteSize / 2
				local d = UserInputService:GetMouseLocation() - c
				eye.look = Vector2.new(math.clamp(d.X / 320, -1, 1), math.clamp(d.Y / 200, -1, 1))
			else
				eye.look = Vector2.new(0, 0.15)
			end
		end
		local k = math.max(0, shakeUntil - os.clock()) * 14
		holder.Position = UDim2.new(0.5, (math.random() - 0.5) * k, 0.46, (math.random() - 0.5) * k)
	end)

	task.spawn(function()
		tween(bg, 0.35, { BackgroundTransparency = 0 }, Enum.EasingStyle.Quad, Enum.EasingDirection.Out)
		task.wait(0.45)
		tween(scale, 5.5, { Scale = fit * 1.05 }) -- se acerca despacio todo el rato
		eye:open(0.3, 0.7) -- se entreabre…
		task.wait(1)
		eye:open(1, 0.55, Enum.EasingStyle.Back) -- …y se abre del todo
		task.wait(1.1) -- busca a sacudidas (Eye mira solo)
		found = true
		task.wait(0.35)
		-- "te vi", letra por letra
		local shown = ""
		for _, code in utf8.codes(Lines.dawnEye) do
			shown ..= utf8.char(code)
			text.Text = shown
			if code ~= 32 then
				Sfx.play("ui.type", { volume = 0.3, vary = 0.08 })
			end
			task.wait(0.11)
		end
		task.wait(0.35)
		eye:dilate(1.9, 0.14) -- la pupila, de golpe
		Input.rumble(0.65, 0.25, true)
		shakeUntil = os.clock() + 0.3
		task.wait(0.7)
		eye:blink()
		task.wait(0.3)
		eye:blink()
		task.wait(0.8)
		eye:open(0, 0.6) -- se cierra despacio
		tween(text, 0.5, { TextTransparency = 1 })
		tween(heart, 1, { Volume = 0 })
		task.wait(0.7)
		tween(bg, 0.8, { BackgroundTransparency = 1 })
		task.wait(0.85)
		conn:Disconnect()
		eye:destroy()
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
