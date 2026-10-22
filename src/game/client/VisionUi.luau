-- Visión de la Luna roja (ojos que miran: client/Eye.luau) y carta de amor a Sol.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")
local TweenService = game:GetService("TweenService")
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Visions = require(ReplicatedStorage.Shared.Story.Visions)
local Ui = require(ReplicatedStorage.Common.Ui)
local Theme = require(ReplicatedStorage.Common.Theme)
local Sfx = require(ReplicatedStorage.Common.Sfx)
local Eye = require(script.Parent.Eye)

local VisionUi = {}

local LINES = Visions.moon
local RED = Color3.fromRGB(14, 0, 2)
local MOON_IRIS = ColorSequence.new({
	ColorSequenceKeypoint.new(0, Color3.fromRGB(90, 0, 0)),
	ColorSequenceKeypoint.new(0.5, Color3.fromRGB(255, 120, 60)),
	ColorSequenceKeypoint.new(1, Color3.fromRGB(90, 0, 0)),
})

local function sound(parent: Instance, name: string, volume: number, speed: number, looped: boolean): Sound
	local s = Sfx.make(name, parent, { volume = volume, speed = speed, looped = looped })
	s:Play()
	return s
end

local playing = false

local function runVision()
	if playing then
		return
	end
	playing = true
	local gui = Ui.screen("VisionUi", true)
	gui.DisplayOrder = 220
	local bg = Ui.new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundColor3 = RED, BackgroundTransparency = 1, Active = true }, gui)
	TweenService:Create(bg, TweenInfo.new(1.5), { BackgroundTransparency = 0 }):Play()
	local drone = sound(gui, "amb.drone", 0.5, 0.6, true)
	local cry = sound(gui, "cry.moon", 0.5, 0.8, true)

	-- Los ojos, cerrados, por toda la pantalla (los grandes atrás)
	local eyes = {}
	local rng = Random.new()
	for _ = 1, rng:NextInteger(24, 32) do
		local e = Eye.new(bg, rng:NextInteger(70, 190), { lid = RED, iris = MOON_IRIS, ring = Color3.fromRGB(60, 0, 0), veins = 6 })
		e.root.Position = UDim2.fromScale(rng:NextNumber(0.04, 0.96), rng:NextNumber(0.06, 0.94))
		e.root.ZIndex = 2 + math.floor((190 - e.w) / 20) -- los chicos delante; el texto (20) encima de todos
		table.insert(eyes, e)
	end

	-- Te siguen con la mirada (al ratón; si no hay, miran a sacudidas); `center` = todos al centro
	local center = false
	local conn = RunService.RenderStepped:Connect(function()
		local m = if center then bg.AbsoluteSize / 2 elseif UserInputService.MouseEnabled then UserInputService:GetMouseLocation() else nil
		for _, e in eyes do
			if m then
				local d = m - (e.root.AbsolutePosition + e.root.AbsoluteSize / 2)
				e.look = Vector2.new(math.clamp(d.X / 300, -1, 1), math.clamp(d.Y / 220, -1, 1))
			else
				e.look = nil
			end
		end
	end)

	-- Se abren uno a uno durante unos 7 s y luego parpadea cada uno a su ritmo
	local blinking = true
	task.spawn(function()
		task.wait(1.5)
		for _, e in eyes do
			e:open(1, 0.45, Enum.EasingStyle.Back)
			task.spawn(function()
				while blinking do
					task.wait(rng:NextNumber(2, 7))
					if blinking then
						e:blink()
					end
				end
			end)
			task.wait(7 / #eyes)
		end
	end)

	local text = Ui.label({
		Size = UDim2.fromScale(0.8, 0.3),
		Position = UDim2.fromScale(0.5, 0.5),
		AnchorPoint = Vector2.new(0.5, 0.5),
		FontFace = Theme.font.hand,
		TextColor3 = Color3.fromRGB(255, 235, 225),
		TextStrokeTransparency = 0.3,
		TextWrapped = true,
		ZIndex = 20,
		TextTransparency = 1,
	}, bg)
	Ui.new("UITextSizeConstraint", { MaxTextSize = 34, MinTextSize = 14 }, text)
	local close
	local function endVision()
		if not playing then
			return
		end
		playing = false
		conn:Disconnect()
		for _, e in eyes do
			e:destroy()
		end
		drone:Destroy()
		cry:Destroy()
		bg.Visible = false
		gui:Destroy()
	end
	close = Ui.button(Visions.wake, {
		Size = UDim2.fromOffset(170, 48),
		Position = UDim2.new(0.5, 0, 1, -32),
		AnchorPoint = Vector2.new(0.5, 1),
		BackgroundColor3 = Color3.fromRGB(120, 16, 30),
		Modal = true,
		Visible = false,
		ZIndex = 30,
	}, bg, endVision)
	Ui.fit(close)
	Ui.hint(close, Enum.KeyCode.Return, Enum.KeyCode.ButtonA)
	Ui.modal(bg, {
		select = false,
		onBack = function()
			if close.Visible then
				endVision()
			end
		end,
	})

	task.wait(2)
	for i, line in LINES do
		text.Text = line
		TweenService:Create(text, TweenInfo.new(0.6), { TextTransparency = 0 }):Play()
		task.wait(if i == #LINES then 2.2 else 1.8 + #line * 0.025) -- ~20s en total
		if i < #LINES then
			TweenService:Create(text, TweenInfo.new(0.5), { TextTransparency = 1 }):Play()
			task.wait(0.5)
		end
	end
	-- todos miran al centro y se cierran, de afuera hacia adentro
	center, blinking = true, false
	task.wait(1.2)
	local mid = bg.AbsoluteSize / 2
	table.sort(eyes, function(x, y)
		return (x.root.AbsolutePosition - mid).Magnitude > (y.root.AbsolutePosition - mid).Magnitude
	end)
	for _, e in eyes do
		e:open(0, 0.5)
		task.wait(0.6 / #eyes)
	end
	task.wait(1)
	TweenService:Create(text, TweenInfo.new(1.2), { TextTransparency = 1 }):Play()
	close.Visible = true
	Ui.selectFirst(bg)
end

local LETTER = Visions.letter

function VisionUi.start()
	Remotes.Vision.OnClientEvent:Connect(function()
		task.spawn(runVision)
	end)
	task.spawn(function()
		local gui = Ui.screen("LetterUi")
		gui.DisplayOrder = 70
		local frame, body = Ui.panel(gui, Visions.letterTitle, Vector2.new(500, 460))
		frame.BackgroundColor3 = Color3.fromRGB(240, 226, 196) -- papel de carta, más viejo
		Ui.label({
			Text = LETTER,
			RichText = true,
			FontFace = Theme.font.hand,
			TextColor3 = Color3.fromRGB(60, 35, 30),
			TextScaled = false,
			TextSize = 22,
			TextWrapped = true,
			TextXAlignment = Enum.TextXAlignment.Left,
			TextYAlignment = Enum.TextYAlignment.Top,
			Size = UDim2.new(1, -8, 0, 0),
			AutomaticSize = Enum.AutomaticSize.Y,
		}, body)
		Remotes.Letter.OnClientEvent:Connect(function()
			Ui.fontsReady()
			body.CanvasPosition = Vector2.zero
			Sfx.play("ui.page", { volume = 0.5 })
			frame.Visible = true
		end)
	end)
end

return VisionUi
