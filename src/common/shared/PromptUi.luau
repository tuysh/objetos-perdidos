-- Prompts propios (docs/direccion-arte.md, secciones 8 y 9): en vez del globo negro de Roblox,
-- una tarjeta de papel con la tecla o el botón del mando, la acción, el objeto y una barrita
-- cuando hay que mantener. En pantallas táctiles (y con el ratón) se toca la tarjeta.
--
-- Los prompts del juego solo dicen su tecla (E, R o F). Aquí se les pone el botón del mando
-- (X, Y o B: Input.PAD_FOR_KEY), así dos prompts en la misma cosa (Eco, el bote) no comparten
-- la X y los dos se pueden usar con mando.
-- El estilo Custom se pone aquí, en el cliente: si este módulo fallara, los prompts seguirían
-- viéndose con el globo de Roblox en vez de desaparecer.
local Players = game:GetService("Players")
local ProximityPromptService = game:GetService("ProximityPromptService")
local TweenService = game:GetService("TweenService")

local Theme = require(script.Parent.Theme)
local Input = require(script.Parent.Input)
local Ui = require(script.Parent.Ui)
local Sfx = require(script.Parent.Sfx)

local PromptUi = {}

local C = Theme.color
local WIDTH, HEIGHT = 250, 70

local function adopt(prompt: ProximityPrompt)
	prompt.Style = Enum.ProximityPromptStyle.Custom
	local pad = Input.PAD_FOR_KEY[prompt.KeyboardKeyCode]
	if pad and prompt.GamepadKeyCode == Enum.KeyCode.ButtonX then
		prompt.GamepadKeyCode = pad
	end
end

local function build(prompt: ProximityPrompt, inputType: Enum.ProximityPromptInputType, parent: Instance): () -> ()
	local ten = Input.tenFoot()
	local mult = if ten then 1.2 else 1
	local bb = Instance.new("BillboardGui")
	bb.Name = "Prompt"
	bb.AlwaysOnTop = true
	bb.ResetOnSpawn = false
	bb.LightInfluence = 0
	bb.Size = UDim2.fromOffset(math.round(WIDTH * mult), math.round(HEIGHT * mult))
	bb.SizeOffset = Vector2.new(prompt.UIOffset.X / WIDTH, prompt.UIOffset.Y / HEIGHT)
	bb.Adornee = prompt.Parent
	bb.Active = true

	local card = Ui.new("TextButton", {
		Text = "",
		AutoButtonColor = false,
		Size = UDim2.fromScale(1, 1),
		BackgroundTransparency = 1,
		Selectable = false,
	}, bb)
	local scale = Ui.new("UIScale", { Scale = 0 }, card)

	-- La tecla: un círculo de papel (o la imagen del botón del mando)
	local key = Ui.new("Frame", {
		Size = UDim2.fromOffset(52, 52),
		Position = UDim2.new(0, 4, 0.5, 0),
		AnchorPoint = Vector2.new(0, 0.5),
		BackgroundColor3 = C.paper,
		ZIndex = 3,
	}, card)
	Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, key)
	Ui.new("UIStroke", { Color = C.ink, Thickness = 2.5 }, key)
	local keyText = Ui.label({ Size = UDim2.fromScale(0.7, 0.7), Position = UDim2.fromScale(0.15, 0.15), FontFace = Theme.font.bodyBold, ZIndex = 4 }, key)
	local keyImage = Ui.new("ImageLabel", { Size = UDim2.fromScale(0.82, 0.82), Position = UDim2.fromScale(0.09, 0.09), BackgroundTransparency = 1, ZIndex = 4 }, key)

	-- La acción y el objeto en una tarjeta que sale de la tecla
	local tag = Ui.new("Frame", {
		Size = UDim2.new(1, -40, 0, 50),
		Position = UDim2.new(0, 36, 0.5, 0),
		AnchorPoint = Vector2.new(0, 0.5),
		BackgroundColor3 = C.paper,
		ZIndex = 2,
	}, card)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 12) }, tag)
	Ui.new("UIStroke", { Color = C.ink, Thickness = 2 }, tag)
	local objectText = Ui.label({
		Size = UDim2.new(1, -36, 0, 16),
		Position = UDim2.fromOffset(28, 4),
		TextXAlignment = Enum.TextXAlignment.Left,
		TextColor3 = C.inkSoft,
		ZIndex = 3,
	}, tag)
	local actionText = Ui.label({
		Size = UDim2.new(1, -36, 0, 24),
		Position = UDim2.fromOffset(28, 19),
		TextXAlignment = Enum.TextXAlignment.Left,
		FontFace = Theme.font.bodyBold,
		ZIndex = 3,
	}, tag)
	local bar = Ui.new("Frame", { Size = UDim2.new(1, -36, 0, 4), Position = UDim2.new(0, 28, 1, -7), BackgroundColor3 = C.paperDim, BorderSizePixel = 0, ZIndex = 3 }, tag)
	Ui.new("UICorner", { CornerRadius = UDim.new(1, 0) }, bar)
	local fill = Ui.new("Frame", { Size = UDim2.fromScale(0, 1), BackgroundColor3 = C.rose, BorderSizePixel = 0, ZIndex = 4 }, bar)
	Ui.new("UICorner", { CornerRadius = UDim.new(1, 0) }, fill)

	local function texts()
		actionText.Text = prompt.ActionText
		objectText.Text = prompt.ObjectText
		objectText.Visible = prompt.ObjectText ~= ""
		actionText.Position = if prompt.ObjectText ~= "" then UDim2.fromOffset(28, 19) else UDim2.fromOffset(28, 12)
		bar.Visible = prompt.HoldDuration > 0
	end
	local function glyph()
		local mode = Input.mode()
		local t, img
		if mode == "gamepad" or (mode ~= "keyboard" and mode ~= "touch" and inputType == Enum.ProximityPromptInputType.Gamepad) then
			t, img = Input.glyph(nil, prompt.GamepadKeyCode)
			if not t and not img then
				t = "X"
			end
		elseif mode == "keyboard" or inputType == Enum.ProximityPromptInputType.Keyboard then
			t = Input.glyph(prompt.KeyboardKeyCode, nil) or prompt.KeyboardKeyCode.Name
		else
			t = "•" -- táctil: se toca la tarjeta
		end
		keyText.Text = t or ""
		keyText.Visible = img == nil
		keyImage.Image = img or ""
		keyImage.Visible = img ~= nil
		key.BackgroundTransparency = if img then 1 else 0
	end
	texts()
	glyph()

	local conns = {}
	local holding: Tween? = nil
	table.insert(conns, prompt:GetPropertyChangedSignal("ActionText"):Connect(texts))
	table.insert(conns, prompt:GetPropertyChangedSignal("ObjectText"):Connect(texts))
	table.insert(conns, Input.Changed.Event:Connect(glyph))
	table.insert(conns, prompt.PromptButtonHoldBegan:Connect(function()
		fill.Size = UDim2.fromScale(0, 1)
		local tween = TweenService:Create(fill, TweenInfo.new(prompt.HoldDuration, Enum.EasingStyle.Linear), { Size = UDim2.fromScale(1, 1) })
		holding = tween
		tween:Play()
	end))
	table.insert(conns, prompt.PromptButtonHoldEnded:Connect(function()
		if holding then
			holding:Cancel()
		end
		fill.Size = UDim2.fromScale(0, 1)
	end))
	table.insert(conns, prompt.Triggered:Connect(function()
		Sfx.play("ui.click", { volume = 0.3, vary = 0.05 })
		Input.rumble(0.16, 0.05, false)
		scale.Scale = 1.15 * mult
		TweenService:Create(scale, TweenInfo.new(0.2, Enum.EasingStyle.Back), { Scale = mult }):Play()
	end))
	-- Tocar o hacer clic en la tarjeta = mantener la tecla
	if prompt.ClickablePrompt then
		local down = false
		table.insert(conns, card.InputBegan:Connect(function(input)
			if input.UserInputType == Enum.UserInputType.Touch or input.UserInputType == Enum.UserInputType.MouseButton1 then
				down = true
				prompt:InputHoldBegin()
			end
		end))
		table.insert(conns, card.InputEnded:Connect(function(input)
			if down and (input.UserInputType == Enum.UserInputType.Touch or input.UserInputType == Enum.UserInputType.MouseButton1) then
				down = false
				prompt:InputHoldEnd()
			end
		end))
	end

	bb.Parent = parent
	TweenService:Create(scale, TweenInfo.new(0.18, Enum.EasingStyle.Back, Enum.EasingDirection.Out), { Scale = mult }):Play()
	Sfx.play("ui.prompt", { volume = 0.18, vary = 0.08 })

	return function()
		for _, c in conns do
			c:Disconnect()
		end
		local out = TweenService:Create(scale, TweenInfo.new(0.1), { Scale = 0 })
		out.Completed:Connect(function()
			bb:Destroy()
		end)
		out:Play()
	end
end

function PromptUi.start()
	local playerGui = Players.LocalPlayer:WaitForChild("PlayerGui")
	local folder = Instance.new("Folder")
	folder.Name = "Prompts"
	folder.Parent = playerGui

	workspace.DescendantAdded:Connect(function(d)
		if d:IsA("ProximityPrompt") then
			adopt(d)
		end
	end)
	for _, d in workspace:GetDescendants() do
		if d:IsA("ProximityPrompt") then
			adopt(d)
		end
	end

	ProximityPromptService.PromptShown:Connect(function(prompt, inputType)
		if prompt.Style ~= Enum.ProximityPromptStyle.Custom then
			return
		end
		local cleanup = build(prompt, inputType, folder)
		local done = false
		local function finish()
			if not done then
				done = true
				cleanup()
			end
		end
		prompt.PromptHidden:Once(finish)
		prompt.Destroying:Once(finish)
	end)
end

return PromptUi
