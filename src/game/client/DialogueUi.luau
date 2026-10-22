-- Diálogo con NPCs (docs/direccion-arte.md, sección 8): una tarjeta de papel abajo con el retrato
-- del que habla (su modelo de verdad, en 3D), su nombre en una etiqueta, el texto a máquina con
-- la voz de cada personaje (balbuceo de Common.Sfx) y las opciones encima.
--   Pasar el texto: clic / tocar · E o Enter · A con mando
--   Elegir: clic · 1-4 · con mando, la cruceta y A (la primera ya está elegida)
--   Cerrar: B / Retroceso (es un modal de Common.Ui: mientras está abierto no hay prompts)
local ContextActionService = game:GetService("ContextActionService")
local GuiService = game:GetService("GuiService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Theme = require(ReplicatedStorage.Common.Theme)
local Input = require(ReplicatedStorage.Common.Input)
local Ui = require(ReplicatedStorage.Common.Ui)
local Sfx = require(ReplicatedStorage.Common.Sfx)

local DialogueUi = {}

local C = Theme.color
local MAX_DIST = 14
local LETTER = 0.028
local NUMBERS = { Enum.KeyCode.One, Enum.KeyCode.Two, Enum.KeyCode.Three, Enum.KeyCode.Four }
-- La voz de cada quien (los Otros susurran; lo que late en la alcantarilla también)
local VOICES = { Cartero = "voice.cartero", Oculista = "voice.oculista", Visitante = "voice.visitante", Late = "voice.otro", Batida = "voice.otro" }
local player = Players.LocalPlayer

local function voiceFor(npc: string): string
	return VOICES[npc] or (if string.sub(npc, 1, 4) == "Otro" then "voice.otro" else "voice.generic")
end

local function start_()
	local gui = Ui.screen("DialogueUi")
	gui.DisplayOrder = 60

	local box = Ui.new("TextButton", {
		Name = "Dialogue",
		Text = "",
		AutoButtonColor = false,
		Selectable = false,
		Modal = true, -- libera el ratón en primera persona
		Size = UDim2.new(0.92, 0, 0, 158),
		Position = UDim2.new(0.5, 0, 1, -16),
		AnchorPoint = Vector2.new(0.5, 1),
		BackgroundColor3 = C.paper,
		Visible = false,
	}, gui)
	Ui.new("UISizeConstraint", { MaxSize = Vector2.new(780, 158) }, box)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 18) }, box)
	Ui.new("UIStroke", { Color = C.ink, Thickness = 2.5, ApplyStrokeMode = Enum.ApplyStrokeMode.Border }, box)
	Ui.fit(box)

	-- Retrato: el modelo del que habla, en una ventanita redonda
	local frame = Ui.new("Frame", { Size = UDim2.fromOffset(122, 122), Position = UDim2.fromOffset(16, 18), BackgroundColor3 = C.lavender }, box)
	Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, frame)
	Ui.new("UIStroke", { Color = C.ink, Thickness = 2.5 }, frame)
	Ui.new("UIGradient", { Color = ColorSequence.new(C.lavender, C.pink), Rotation = 90 }, frame)
	local view = Ui.new("ViewportFrame", {
		Size = UDim2.fromScale(1, 1),
		BackgroundTransparency = 1,
		Ambient = Color3.fromRGB(200, 190, 210),
		LightColor = Color3.fromRGB(255, 244, 236),
		LightDirection = Vector3.new(-0.5, -1, -0.6),
	}, frame)
	Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, view)
	local camera = Ui.new("Camera", { FieldOfView = 28 }, view)
	view.CurrentCamera = camera
	local initial = Ui.label({ Size = UDim2.fromScale(0.6, 0.6), Position = UDim2.fromScale(0.2, 0.2), FontFace = Theme.font.title, TextColor3 = C.ink, Visible = false }, frame)

	local tag = Ui.card({ Size = UDim2.fromOffset(0, 32), AutomaticSize = Enum.AutomaticSize.X, Position = UDim2.fromOffset(150, -16), BackgroundColor3 = C.rose, ZIndex = 3 }, box)
	local nameLabel = Ui.label({
		Size = UDim2.fromOffset(0, 32),
		AutomaticSize = Enum.AutomaticSize.X,
		TextScaled = false,
		TextSize = 20,
		FontFace = Theme.font.title,
		TextColor3 = C.paper,
		ZIndex = 3,
	}, tag)
	Ui.new("UIPadding", { PaddingLeft = UDim.new(0, 14), PaddingRight = UDim.new(0, 14) }, nameLabel)

	local textLabel = Ui.label({
		Size = UDim2.new(1, -176, 1, -52),
		Position = UDim2.fromOffset(156, 26),
		TextXAlignment = Enum.TextXAlignment.Left,
		TextYAlignment = Enum.TextYAlignment.Top,
		TextScaled = false,
		TextSize = 22,
		TextWrapped = true,
	}, box)
	local hint = Ui.new("Frame", { Size = UDim2.fromOffset(60, 26), Position = UDim2.new(1, -14, 1, -10), AnchorPoint = Vector2.new(1, 1), BackgroundTransparency = 1 }, box)
	Ui.glyph(Enum.KeyCode.E, Enum.KeyCode.ButtonA, { Size = UDim2.fromOffset(0, 24) }, hint)
	local arrow = Ui.icon("diamond", 13, C.rose, hint)
	arrow.Position = UDim2.new(1, -7, 0.5, 0)

	local optionsFrame = Ui.new("Frame", {
		Size = UDim2.new(0.6, 0, 0, 0),
		AutomaticSize = Enum.AutomaticSize.Y,
		Position = UDim2.new(1, -18, 0, -14),
		AnchorPoint = Vector2.new(1, 1),
		BackgroundTransparency = 1,
		Visible = false,
	}, box)
	Ui.new("UISizeConstraint", { MaxSize = Vector2.new(400, 400) }, optionsFrame)
	Ui.new("UIListLayout", { Padding = UDim.new(0, 8), VerticalAlignment = Enum.VerticalAlignment.Bottom, SortOrder = Enum.SortOrder.LayoutOrder }, optionsFrame)

	local current, lineIdx, typing, token = nil, 0, false, 0

	local function close()
		token += 1
		current = nil
		box.Visible = false
		optionsFrame.Visible = false
		ContextActionService:UnbindAction("DialogueNext")
		ContextActionService:UnbindAction("DialogueNumbers")
		for _, c in optionsFrame:GetChildren() do
			if c:IsA("TextButton") then
				c:Destroy()
			end
		end
	end
	Ui.modal(box, { select = false, silent = true, onBack = close })

	local function portrait(npc: string, speaker: string)
		for _, c in view:GetChildren() do
			if not c:IsA("Camera") then
				c:Destroy()
			end
		end
		local folder = workspace:FindFirstChild("Npcs")
		local model = folder and folder:FindFirstChild(npc)
		local head = model and model:FindFirstChild("Head", true)
		initial.Visible = not (model and head)
		initial.Text = string.upper(utf8.char(utf8.codepoint(speaker, 1) or 63))
		if not (model and head and model:IsA("Model") and head:IsA("BasePart")) then
			return
		end
		local clone = model:Clone()
		for _, d in clone:GetDescendants() do
			if d:IsA("BillboardGui") or d:IsA("ProximityPrompt") or d:IsA("Sound") or d:IsA("ParticleEmitter") or d:IsA("Light") or d:IsA("Script") or d:IsA("LocalScript") then
				d:Destroy()
			end
		end
		clone.Parent = view
		local focus = head.CFrame
		camera.CFrame = CFrame.lookAt((focus * CFrame.new(0.4, 0.25, -4.2)).Position, focus.Position + Vector3.new(0, -0.1, 0))
	end

	local function next_()
		if not current or not box.Visible then
			return
		end
		if typing then -- primero termina de escribir la línea
			token += 1
			typing = false
			textLabel.MaxVisibleGraphemes = -1
			hint.Visible = true
			return
		end
		if lineIdx < #current.lines then
			lineIdx += 1
			DialogueUi.type(current.lines[lineIdx])
		elseif #current.options == 0 then
			close()
		end
	end

	local function choose(i: number)
		local opt = current and current.options[i]
		if opt and optionsFrame.Visible then
			Remotes.DialogueChoice:FireServer(current.npc, opt.id)
			close() -- el servidor responde con otro Dialogue o con nil
		end
	end

	local function showOptions()
		hint.Visible = false
		local btns = {}
		for i, opt in current.options do
			local b = Ui.button(opt.label, {
				Name = "Option" .. i,
				Size = UDim2.new(1, 0, 0, 44),
				LayoutOrder = i,
				BackgroundColor3 = if i == 1 then C.pink else C.lavender,
			}, optionsFrame, function()
				choose(i)
			end)
			if NUMBERS[i] then
				Ui.hint(b, NUMBERS[i], nil)
			end
			btns[i] = b
		end
		for i, b in btns do
			b.NextSelectionUp = btns[i - 1]
			b.NextSelectionDown = btns[i + 1]
		end
		optionsFrame.Visible = #current.options > 0
		if Input.mode() == "gamepad" and not Ui.isCursorActive() then
			GuiService.SelectedObject = optionsFrame:FindFirstChild("Option1")
		end
	end

	Input.Changed.Event:Connect(function(mode)
		if mode == "gamepad" and optionsFrame.Visible and not Ui.isCursorActive() then
			local sel = GuiService.SelectedObject
			if not sel or not sel:IsDescendantOf(optionsFrame) then
				GuiService.SelectedObject = optionsFrame:FindFirstChild("Option1")
			end
		end
	end)

	-- Escribe la línea letra por letra; cada dos letras, una sílaba de la voz del que habla
	function DialogueUi.type(line: string)
		token += 1
		local my = token
		typing = true
		hint.Visible = false
		textLabel.Text = line
		textLabel.MaxVisibleGraphemes = 0
		local voice = voiceFor(current.npc)
		task.spawn(function()
			local i = 0
			for _, code in utf8.codes(line) do
				if token ~= my then
					return
				end
				i += 1
				textLabel.MaxVisibleGraphemes = i
				if i % 2 == 1 and code ~= 32 then
					Sfx.play(voice, { volume = 0.5, vary = 0.06 })
				end
				task.wait(if code == 46 or code == 44 or code == 63 then LETTER * 6 else LETTER) -- pausa en . , ?
			end
			if token == my then
				typing = false
				textLabel.MaxVisibleGraphemes = -1
				hint.Visible = true
				if lineIdx == #current.lines and #current.options > 0 and not optionsFrame.Visible then
					showOptions()
				end
			end
		end)
	end

	local function open(data)
		close()
		current = data
		lineIdx = 1
		nameLabel.Text = data.speaker
		portrait(data.npc, data.speaker)
		box.Visible = true
		Sfx.play("ui.page", { volume = 0.35 })
		local scale = box:FindFirstChild("Fit")
		if scale and scale:IsA("UIScale") then
			local s = Ui.scale()
			scale.Scale = s * 0.94
			TweenService:Create(scale, TweenInfo.new(0.18, Enum.EasingStyle.Back), { Scale = s }):Play()
		end
		-- A / E / Enter pasan el texto (y no saltan ni cavan); con las opciones a la vista, A elige
		-- la seleccionada (la maneja la selección del mando). 1-4 eligen.
		ContextActionService:BindActionAtPriority("DialogueNext", function(_, state, input)
			if optionsFrame.Visible then
				if input.KeyCode == Enum.KeyCode.ButtonA then
					if Ui.isCursorActive() then
						return Enum.ContextActionResult.Pass
					end
					local sel = GuiService.SelectedObject
					if sel and sel:IsDescendantOf(optionsFrame) then
						return Enum.ContextActionResult.Pass
					end
					if state == Enum.UserInputState.Begin then
						local first = optionsFrame:FindFirstChild("Option1")
						if first and first:IsA("GuiObject") then
							GuiService.SelectedObject = first
						else
							choose(1)
						end
					end
					return Enum.ContextActionResult.Sink
				end
				return Enum.ContextActionResult.Sink
			end
			if state == Enum.UserInputState.Begin then
				next_()
			end
			return Enum.ContextActionResult.Sink
		end, false, 3000, Enum.KeyCode.ButtonA, Enum.KeyCode.E, Enum.KeyCode.Return)
		ContextActionService:BindActionAtPriority("DialogueNumbers", function(_, state, input)
			if state == Enum.UserInputState.Begin then
				local i = table.find(NUMBERS, input.KeyCode)
				if i then
					choose(i)
				end
			end
			return Enum.ContextActionResult.Pass
		end, false, 3000, table.unpack(NUMBERS))
		DialogueUi.type(data.lines[1])
	end

	Ui.bindClick(box, next_)

	Remotes.Dialogue.OnClientEvent:Connect(function(data)
		if data == nil then
			close()
			return
		end
		if type(data) ~= "table" or type(data.npc) ~= "string" or type(data.lines) ~= "table" or #data.lines == 0 then
			return
		end
		local lines, options = {}, {}
		for _, l in data.lines do
			if type(l) == "string" then
				table.insert(lines, l)
			end
		end
		if type(data.options) == "table" then
			for _, o in data.options do
				if type(o) == "table" and type(o.id) == "string" and type(o.label) == "string" then
					table.insert(options, { id = o.id, label = o.label })
				end
			end
		end
		if #lines == 0 then
			return
		end
		open({ npc = data.npc, speaker = if type(data.speaker) == "string" then data.speaker else "???", lines = lines, options = options })
	end)

	-- Te alejas: se cierra. La flechita salta.
	RunService.Heartbeat:Connect(function()
		if not current then
			return
		end
		arrow.Position = UDim2.new(1, -7, 0.5, math.sin(os.clock() * 6) * 3)
		local npcs = workspace:FindFirstChild("Npcs")
		local model = npcs and npcs:FindFirstChild(current.npc)
		local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
		if model and root then
			local pos = if model:IsA("Model") then model:GetPivot().Position elseif model:IsA("BasePart") then model.Position else nil
			if pos and (pos - root.Position).Magnitude > MAX_DIST then
				close()
			end
		end
	end)
end

function DialogueUi.start()
	task.spawn(start_)
end

return DialogueUi
