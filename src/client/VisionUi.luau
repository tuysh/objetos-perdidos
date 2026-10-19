-- Visión de la Luna roja (ojos que miran) y carta de amor a Sol.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")
local TweenService = game:GetService("TweenService")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Ui = require(script.Parent.Ui)

local VisionUi = {}

local LINES = {
	"Sol y la Luna tuvieron un bebé.",
	"El bebé no tenía cara. Tenía todo lo demás.",
	"Sol, que tiene muchas, le dio una de las suyas. Sol no la echó de menos. Sol la echa de menos.",
	"La Luna lloró. Lloró tanto que el bebé aprendió a caminar sobre las lágrimas. Solo de noche.",
	"Ya no es un bebé. Sigue siendo un bebé.",
	"Se lleva las cosas. Las cosas de Sol, las de todos. Para que Sol no deje nunca de buscar.",
	"Sol no deja de buscar. Eso es lo único que Sol sabe hacer bien.",
	"Nadie ha visto su cara. Todos han visto su cara.",
	"Ahora también te está buscando a ti.",
	"¿Lo vas a cuidar?",
}

local function sound(parent: Instance, name: string, volume: number, speed: number, looped: boolean)
	local id, custom = Config.sound(name)
	local s = Ui.new("Sound", { SoundId = id, Volume = volume, Looped = looped, PlaybackSpeed = speed }, parent)
	if not custom then
		Ui.new("PitchShiftSoundEffect", { Octave = 0.6 }, s)
		Ui.new("ReverbSoundEffect", { DecayTime = 5, Wetness = 0.6 }, s)
	end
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
	local bg = Ui.new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.fromRGB(14, 0, 2), BackgroundTransparency = 1, Active = true }, gui)
	TweenService:Create(bg, TweenInfo.new(1.5), { BackgroundTransparency = 0 }):Play()
	local drone = sound(gui, "Drone", 0.5, 0.35, true)
	local cry = sound(gui, "Cry", 0.35, 0.5, true)

	local eyes = {}
	local rng = Random.new()
	for i = 1, rng:NextInteger(26, 36) do
		local w = rng:NextInteger(70, 190)
		local root = Ui.new("Frame", {
			Size = UDim2.fromOffset(w, w * 0.5),
			Position = UDim2.fromScale(rng:NextNumber(0.03, 0.97), rng:NextNumber(0.05, 0.95)),
			AnchorPoint = Vector2.new(0.5, 0.5),
			BackgroundColor3 = Color3.fromRGB(235, 225, 215),
			BorderSizePixel = 0,
			Rotation = rng:NextInteger(-12, 12),
			ClipsDescendants = true,
			ZIndex = 2,
		}, bg)
		Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, root)
		local scale = Ui.new("UIScale", { Scale = 0 }, root) -- 0 = cerrado
		local iris = Ui.new("Frame", {
			Size = UDim2.fromScale(0.42, 0.84),
			Position = UDim2.fromScale(0.5, 0.5),
			AnchorPoint = Vector2.new(0.5, 0.5),
			BackgroundColor3 = Color3.fromRGB(200, 40, 40),
			BorderSizePixel = 0,
			ZIndex = 3,
		}, root)
		Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, iris)
		Ui.new("UIAspectRatioConstraint", {}, iris)
		Ui.new("UIGradient", { Color = ColorSequence.new(Color3.fromRGB(255, 120, 60), Color3.fromRGB(90, 0, 0)), Rotation = 45 }, iris)
		local pupil = Ui.new("Frame", {
			Size = UDim2.fromScale(0.4, 0.6),
			Position = UDim2.fromScale(0.5, 0.5),
			AnchorPoint = Vector2.new(0.5, 0.5),
			BackgroundColor3 = Color3.new(0, 0, 0),
			BorderSizePixel = 0,
			ZIndex = 4,
		}, iris)
		Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, pupil)
		table.insert(eyes, { root = root, scale = scale, iris = iris, w = w, open = false, nextBlink = 0, target = Vector2.zero })
	end

	local look = nil -- nil: sigue el puntero; Vector2: mira ahí
	local conn = RunService.RenderStepped:Connect(function()
		local m = if look then look else UserInputService:GetMouseLocation()
		local t = os.clock()
		for _, e in eyes do
			if e.open then
				local c = e.root.AbsolutePosition + e.root.AbsoluteSize / 2
				local d = m - c
				local mag = math.max(d.Magnitude, 1)
				local r = math.min(0.28, mag / 600) -- desplazamiento relativo del iris
				e.iris.Position = UDim2.fromScale(0.5 + d.X / mag * r, 0.5 + d.Y / mag * r * 0.8)
				if t > e.nextBlink and look == nil then
					e.nextBlink = t + rng:NextNumber(2, 7)
					task.spawn(function()
						TweenService:Create(e.scale, TweenInfo.new(0.07), { Scale = 0.12 }):Play()
						task.wait(0.1)
						if e.open then
							TweenService:Create(e.scale, TweenInfo.new(0.1), { Scale = 1 }):Play()
						end
					end)
				end
			end
		end
	end)

	-- los ojos se abren uno a uno durante unos 8s
	task.spawn(function()
		task.wait(1.5)
		for _, e in eyes do
			e.open = true
			e.nextBlink = os.clock() + rng:NextNumber(1, 5)
			TweenService:Create(e.scale, TweenInfo.new(0.5, Enum.EasingStyle.Back), { Scale = 1 }):Play()
			task.wait(7 / #eyes)
		end
	end)

	local text = Ui.label({
		Size = UDim2.fromScale(0.8, 0.3),
		Position = UDim2.fromScale(0.5, 0.5),
		AnchorPoint = Vector2.new(0.5, 0.5),
		Font = Enum.Font.Garamond,
		TextColor3 = Color3.fromRGB(255, 235, 225),
		TextStrokeTransparency = 0.3,
		TextWrapped = true,
		ZIndex = 20,
		TextTransparency = 1,
	}, bg)
	Ui.new("UITextSizeConstraint", { MaxTextSize = 34, MinTextSize = 14 }, text)
	local close = Ui.button("Despertar", {
		Size = UDim2.fromOffset(140, 48),
		Position = UDim2.new(0.5, 0, 1, -20),
		AnchorPoint = Vector2.new(0.5, 1),
		BackgroundColor3 = Color3.fromRGB(80, 10, 20),
		Visible = false,
		ZIndex = 30,
	}, bg, function()
		conn:Disconnect()
		drone:Destroy()
		cry:Destroy()
		gui:Destroy()
		playing = false
	end)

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
	-- todos miran al centro y cierran
	look = bg.AbsoluteSize / 2
	task.wait(1.2)
	for _, e in eyes do
		e.open = false
		TweenService:Create(e.scale, TweenInfo.new(0.6), { Scale = 0 }):Play()
	end
	task.wait(1)
	TweenService:Create(text, TweenInfo.new(1.2), { TextTransparency = 1 }):Play()
	close.Visible = true
end

local LETTER = "Mi querido Sol:\n\n"
	.. "Te escribo porque hoy me atreví a mirarte de frente. <s>Eres demasiado grande.</s> Eres lo más hermoso que he visto.\n\n"
	.. "Guardaré esto en un sobre, y el sobre en un bolsillo, y el bolsillo en un lugar al que nadie llega. <s>Nunca lo enviaré.</s> Lo enviaré mañana.\n\n"
	.. "Dicen que la Luna llora por las noches. Yo creo que llora por ti. <s>Yo creo que llora por mí.</s>\n\n"
	.. "Si algún día tienen un bebé, prométeme que le darán un nombre antes que una cara. <s>Prométeme que sabrás cuál es.</s>\n\n"
	.. "Te esperaré cuando vuelvas a tener cara. Mientras tanto, <s>no me busques</s> búscame.\n\n"
	.. "Tuyo, de quien ya no recuerdas.\n\n"
	.. "P.D.: el bebé está en la puerta. Tiene mi letra."

function VisionUi.start()
	Remotes.Vision.OnClientEvent:Connect(function()
		task.spawn(runVision)
	end)
	task.spawn(function()
		local gui = Ui.screen("LetterUi")
		gui.DisplayOrder = 70
		local frame, body = Ui.panel(gui, "Carta de amor a Sol", Vector2.new(480, 420))
		frame.BackgroundColor3 = Color3.fromRGB(226, 212, 180)
		for _, c in frame:GetChildren() do
			if c:IsA("TextLabel") then
				c.TextColor3 = Color3.fromRGB(70, 40, 30)
			end
		end
		Ui.label({
			Text = LETTER,
			RichText = true,
			Font = Enum.Font.IndieFlower,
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
			body.CanvasPosition = Vector2.zero
			frame.Visible = true
		end)
	end)
end

return VisionUi
