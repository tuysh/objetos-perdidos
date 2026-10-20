-- Diálogo con NPCs: caja inferior, texto con máquina de escribir y opciones.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")
local ProximityPromptService = game:GetService("ProximityPromptService")
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Ui = require(ReplicatedStorage.Common.Ui)

local DialogueUi = {}

local MAX_DIST = 14
local player = Players.LocalPlayer

local function start_()
	local gui = Ui.screen("DialogueUi")
	gui.DisplayOrder = 60
	local box = Ui.new("TextButton", {
		Text = "",
		AutoButtonColor = false,
		Size = UDim2.new(0.92, 0, 0, 112),
		Position = UDim2.new(0.5, 0, 1, -10),
		AnchorPoint = Vector2.new(0.5, 1),
		BackgroundColor3 = Color3.fromRGB(14, 10, 16),
		BackgroundTransparency = 0.12,
		Visible = false,
	}, gui)
	Ui.new("UISizeConstraint", { MaxSize = Vector2.new(640, 112) }, box)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 8) }, box)
	Ui.new("UIStroke", { Color = Color3.fromRGB(120, 40, 50), Thickness = 1.5 }, box)
	local nameLabel = Ui.label({
		Size = UDim2.new(1, -20, 0, 22),
		Position = UDim2.fromOffset(10, 6),
		TextXAlignment = Enum.TextXAlignment.Left,
		TextColor3 = Color3.fromRGB(230, 150, 150),
		TextScaled = false,
		TextSize = 18,
	}, box)
	local textLabel = Ui.label({
		Size = UDim2.new(1, -20, 1, -50),
		Position = UDim2.fromOffset(10, 30),
		TextXAlignment = Enum.TextXAlignment.Left,
		TextYAlignment = Enum.TextYAlignment.Top,
		Font = Enum.Font.Gotham,
		TextColor3 = Color3.fromRGB(235, 225, 225),
		TextScaled = false,
		TextSize = 21, -- un poco grande de más
		TextWrapped = true,
	}, box)
	local hint = Ui.label({
		Text = "▼",
		Size = UDim2.fromOffset(24, 18),
		Position = UDim2.new(1, -30, 1, -22),
		TextColor3 = Color3.fromRGB(200, 120, 120),
		TextScaled = false,
		TextSize = 16,
	}, box)
	local optionsFrame = Ui.new("Frame", {
		Size = UDim2.new(0.92, 0, 0, 0),
		AutomaticSize = Enum.AutomaticSize.Y,
		Position = UDim2.new(0.5, 0, 1, -128),
		AnchorPoint = Vector2.new(0.5, 1),
		BackgroundTransparency = 1,
		Visible = false,
	}, gui)
	Ui.new("UISizeConstraint", { MaxSize = Vector2.new(640, 400) }, optionsFrame)
	Ui.new("UIListLayout", { Padding = UDim.new(0, 4), VerticalAlignment = Enum.VerticalAlignment.Bottom, SortOrder = Enum.SortOrder.LayoutOrder }, optionsFrame)

	local current, lineIdx, typing, token = nil, 0, false, 0

	local function close()
		token += 1
		current = nil
		ProximityPromptService.Enabled = true -- con el diálogo abierto, E avanza en vez de volver a "Hablar"
		box.Visible = false
		optionsFrame.Visible = false
		for _, c in optionsFrame:GetChildren() do
			if c:IsA("TextButton") then
				c:Destroy()
			end
		end
	end

	local function showOptions()
		hint.Visible = false
		for i, opt in current.options do
			local npc = current.npc
			Ui.button(opt.label, {
				Size = UDim2.new(1, 0, 0, 44),
				LayoutOrder = i,
				BackgroundColor3 = Color3.fromRGB(60, 24, 34),
			}, optionsFrame, function()
				if current and current.npc == npc then
					Remotes.DialogueChoice:FireServer(npc, opt.id)
					close() -- el servidor responde con otro Dialogue o con nil
				end
			end).TextSize = 20
		end
		optionsFrame.Visible = #current.options > 0
	end

	local function type_(line: string)
		token += 1
		local my = token
		typing = true
		hint.Visible = false
		task.spawn(function()
			local plain = line
			local ends = {} -- fin (byte) de cada carácter UTF-8: no cortar á, ñ, ¿ por la mitad
			for pos, code in utf8.codes(plain) do
				ends[#ends + 1] = pos + #utf8.char(code) - 1
			end
			for i, e in ends do
				if token ~= my then
					return
				end
				textLabel.Text = string.sub(plain, 1, e)
				if math.random() < 0.04 and i > 2 and string.sub(plain, e, e) ~= " " then
					textLabel.Text = string.sub(plain, 1, ends[i - 1]) .. "▮"
					task.wait(0.04)
					if token ~= my then
						return
					end
					textLabel.Text = string.sub(plain, 1, e)
				end
				task.wait(0.028)
			end
			if token == my then
				textLabel.Text = plain
				typing = false
				hint.Visible = true
			end
		end)
	end

	local function advance()
		if not current or not box.Visible then
			return
		end
		if typing then
			token += 1
			typing = false
			textLabel.Text = current.lines[lineIdx]
			hint.Visible = true
			return
		end
		if lineIdx < #current.lines then
			lineIdx += 1
			type_(current.lines[lineIdx])
		elseif optionsFrame.Visible then
			return
		elseif #current.options > 0 then
			showOptions()
		else
			close()
		end
	end

	-- al terminar la última línea se muestran las opciones sin esperar toque
	local function open(data)
		close()
		current = data
		ProximityPromptService.Enabled = false
		lineIdx = 1
		nameLabel.Text = data.speaker
		box.Visible = true
		type_(data.lines[1])
		task.spawn(function()
			local my = current
			while current == my do
				task.wait(0.15)
				if current == my and lineIdx == #my.lines and not typing and #my.options > 0 and not optionsFrame.Visible then
					showOptions()
				end
			end
		end)
	end

	box.Activated:Connect(advance)
	UserInputService.InputBegan:Connect(function(input, processed)
		if processed or not current then
			return
		end
		if input.KeyCode == Enum.KeyCode.E or input.KeyCode == Enum.KeyCode.Return then
			advance()
		end
	end)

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

	RunService.Heartbeat:Connect(function()
		if not current then
			return
		end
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
