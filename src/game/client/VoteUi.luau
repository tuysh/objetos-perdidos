-- Votación de grupo (server/Vote.luau): la pregunta, los botones y la cuenta atrás.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local Ui = require(ReplicatedStorage.Common.Ui)

local VoteUi = {}

function VoteUi.start()
	local gui = Ui.screen("VoteUi")
	gui.DisplayOrder = 130
	local frame = Ui.new("Frame", {
		Size = UDim2.new(0.9, 0, 0, 170),
		Position = UDim2.new(0.5, 0, 0.62, 0),
		AnchorPoint = Vector2.new(0.5, 0),
		BackgroundColor3 = Ui.PANEL,
		Visible = false,
	}, gui)
	Ui.new("UISizeConstraint", { MaxSize = Vector2.new(520, 170) }, frame)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 14) }, frame)
	Ui.new("UIStroke", { Color = Ui.ACCENT, Thickness = 2 }, frame)
	local question = Ui.label({ Size = UDim2.new(1, -24, 0, 56), Position = UDim2.fromOffset(12, 8), TextScaled = false, TextSize = 19, TextWrapped = true, Font = Enum.Font.GothamBold }, frame)
	local timer = Ui.label({ Size = UDim2.new(0, 60, 0, 20), Position = UDim2.new(1, -70, 0, 4), Font = Enum.Font.FredokaOne, TextColor3 = Ui.ACCENT }, frame)
	local buttons = Ui.new("Frame", { Size = UDim2.new(1, -24, 0, 50), Position = UDim2.fromOffset(12, 72), BackgroundTransparency = 1 }, frame)
	Ui.new("UIListLayout", { FillDirection = Enum.FillDirection.Horizontal, Padding = UDim.new(0, 8), HorizontalAlignment = Enum.HorizontalAlignment.Center }, buttons)
	local status = Ui.label({ Size = UDim2.new(1, -24, 0, 22), Position = UDim2.fromOffset(12, 132), Font = Enum.Font.Gotham, TextColor3 = Color3.fromRGB(214, 196, 222) }, frame)
	local token = 0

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
			return
		end
		question.Text = tostring(data.question or Lines.vote.title)
		status.Text = ""
		local n = #data.options
		for _, o in data.options do
			if type(o) == "table" and type(o.id) == "string" then
				local b = Ui.button(tostring(o.label), {
					Size = UDim2.new(1 / n, -8, 1, 0),
					BackgroundColor3 = Color3.fromRGB(214, 96, 140),
				}, buttons, function()
					Remotes.VoteCast:FireServer(data.id, o.id)
					status.Text = Lines.vote.voted
					for _, c in buttons:GetChildren() do
						if c:IsA("TextButton") then
							c.AutoButtonColor = false
							c.BackgroundTransparency = if c.Text == tostring(o.label) then 0 else 0.6
						end
					end
				end)
				b.Font = Enum.Font.FredokaOne
			end
		end
		frame.Visible = true
		local seconds = tonumber(data.seconds) or 10
		task.spawn(function()
			for t = seconds, 0, -1 do
				if token ~= mine then
					return
				end
				timer.Text = string.format(Lines.vote.seconds, t)
				task.wait(1)
			end
		end)
	end)
end

return VoteUi
