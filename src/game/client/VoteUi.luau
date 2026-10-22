-- Votación de grupo (server/Vote.luau): la pregunta, los botones y la cuenta atrás.
-- Votar no roba el stick: con mando se vota con la cruceta (← la primera, → la segunda, ↑ ↓
-- las demás); con teclado, 1 · 2 · 3 · 4; o con un clic.
local ContextActionService = game:GetService("ContextActionService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local Theme = require(ReplicatedStorage.Common.Theme)
local Input = require(ReplicatedStorage.Common.Input)
local Ui = require(ReplicatedStorage.Common.Ui)
local Sfx = require(ReplicatedStorage.Common.Sfx)

local VoteUi = {}

local C = Theme.color
local KEYS = { Enum.KeyCode.One, Enum.KeyCode.Two, Enum.KeyCode.Three, Enum.KeyCode.Four }
local PADS = { Enum.KeyCode.DPadLeft, Enum.KeyCode.DPadRight, Enum.KeyCode.DPadUp, Enum.KeyCode.DPadDown }

function VoteUi.start()
	local gui = Ui.screen("VoteUi")
	gui.DisplayOrder = 130
	local frame = Ui.card({
		Size = UDim2.new(0.9, 0, 0, 176),
		Position = UDim2.new(0.5, 0, 0.6, 0),
		AnchorPoint = Vector2.new(0.5, 0),
		Visible = false,
	}, gui)
	Ui.new("UISizeConstraint", { MaxSize = Vector2.new(540, 176) }, frame)
	Ui.fit(frame)
	local band = Ui.new("Frame", { Size = UDim2.new(1, -14, 0, 8), Position = UDim2.fromOffset(7, 7), BackgroundColor3 = Color3.new(1, 1, 1) }, frame)
	Ui.new("UICorner", { CornerRadius = UDim.new(1, 0) }, band)
	Ui.new("UIGradient", { Color = ColorSequence.new(C.pink, C.lavender) }, band)
	local question = Ui.label({ Size = UDim2.new(1, -90, 0, 58), Position = UDim2.fromOffset(14, 20), TextScaled = false, TextSize = 20, TextWrapped = true, TextXAlignment = Enum.TextXAlignment.Left, FontFace = Theme.font.bodyBold }, frame)
	local timer = Ui.label({ Size = UDim2.new(0, 60, 0, 30), Position = UDim2.new(1, -72, 0, 22), FontFace = Theme.font.title, TextColor3 = C.rose }, frame)
	local buttons = Ui.new("Frame", { Size = UDim2.new(1, -60, 0, 50), Position = UDim2.fromOffset(44, 84), BackgroundTransparency = 1 }, frame)
	Ui.new("UIListLayout", { FillDirection = Enum.FillDirection.Horizontal, Padding = UDim.new(0, 40), HorizontalAlignment = Enum.HorizontalAlignment.Center }, buttons)
	local status = Ui.label({ Size = UDim2.new(1, -24, 0, 20), Position = UDim2.fromOffset(12, 144), TextColor3 = C.inkSoft }, frame)
	local token = 0
	local current = nil -- { id, options = { { id, label, button } } }

	local function cast(i: number)
		local opt = current and current.options[i]
		if not opt then
			return
		end
		Remotes.VoteCast:FireServer(current.id, opt.id)
		Sfx.play("ui.vote", { volume = 0.6 })
		Input.rumble(0.2, 0.06, false)
		status.Text = Lines.vote.voted
		for k, o in current.options do
			o.button.BackgroundTransparency = if k == i then 0 else 0.6
			o.button.BackgroundColor3 = if k == i then C.rose else C.lavender
		end
	end

	Remotes.Vote.OnClientEvent:Connect(function(data)
		token += 1
		local mine = token
		for _, c in buttons:GetChildren() do
			if c:IsA("TextButton") then
				c:Destroy()
			end
		end
		if type(data) ~= "table" or type(data.options) ~= "table" then
			frame.Visible = false
			current = nil
			ContextActionService:UnbindAction("VoteKeys")
			return
		end
		current = { id = data.id, options = {} }
		question.Text = tostring(data.question or Lines.vote.title)
		status.Text = ""
		local n = #data.options
		for i, o in data.options do
			if type(o) == "table" and type(o.id) == "string" then
				local b = Ui.button(tostring(o.label), {
					Size = UDim2.new(1 / n, -40, 1, 0),
					LayoutOrder = i,
					BackgroundColor3 = C.pink,
				}, buttons, function()
					cast(i)
				end)
				Ui.hint(b, KEYS[i], PADS[i])
				table.insert(current.options, { id = o.id, label = o.label, button = b })
			end
		end
		frame.Visible = true
		Sfx.play("ui.toast", { volume = 0.5 })
		local scale = frame:FindFirstChild("Fit")
		if scale and scale:IsA("UIScale") then
			local s = Ui.scale()
			scale.Scale = s * 0.9
			TweenService:Create(scale, TweenInfo.new(0.2, Enum.EasingStyle.Back), { Scale = s }):Play()
		end
		local keys = {}
		for i = 1, #current.options do
			if KEYS[i] then
				table.insert(keys, KEYS[i])
			end
			if PADS[i] then
				table.insert(keys, PADS[i])
			end
		end
		ContextActionService:BindActionAtPriority("VoteKeys", function(_, state, input)
			if Ui.isModalOpen() then
				return Enum.ContextActionResult.Pass
			end
			local idx = table.find(KEYS, input.KeyCode) or table.find(PADS, input.KeyCode) or 0
			if idx < 1 or not current or idx > #current.options then
				return Enum.ContextActionResult.Pass
			end
			if state == Enum.UserInputState.Begin then
				cast(idx)
			end
			return Enum.ContextActionResult.Sink
		end, false, 2500, table.unpack(keys))
		local seconds = tonumber(data.seconds) or 10
		task.spawn(function()
			for t = seconds, 0, -1 do
				if token ~= mine then
					return
				end
				timer.Text = string.format(Lines.vote.seconds, t)
				if t <= 3 and t > 0 then
					Sfx.play("ui.tick", { volume = 0.4 })
				end
				task.wait(1)
			end
		end)
	end)
end

return VoteUi
