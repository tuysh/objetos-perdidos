-- La carta del mazo (docs/diseno-loop.md, sección 6): al amanecer (o al atardecer, si es de
-- noche) aparece una tarjeta con el nombre del evento y su rumor. Nunca la explicación.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local EventCopy = require(ReplicatedStorage.Shared.Story.EventCopy)
local Ui = require(ReplicatedStorage.Common.Ui)

local EventCardUi = {}

local SHOW = 7

function EventCardUi.start()
	local gui = Ui.screen("EventCardUi")
	gui.DisplayOrder = 110
	local card = Ui.new("Frame", {
		Size = UDim2.fromOffset(340, 120),
		AnchorPoint = Vector2.new(1, 0),
		Position = UDim2.new(1, 360, 0, 120),
		BackgroundColor3 = Color3.fromRGB(252, 244, 236),
		Visible = false,
	}, gui)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 14) }, card)
	Ui.new("UIStroke", { Color = Ui.ACCENT, Thickness = 3 }, card)
	local kind = Ui.label({ Size = UDim2.new(1, -24, 0, 18), Position = UDim2.fromOffset(12, 8), TextXAlignment = Enum.TextXAlignment.Left, Font = Enum.Font.GothamBold, TextColor3 = Color3.fromRGB(214, 96, 140) }, card)
	local name = Ui.label({ Size = UDim2.new(1, -24, 0, 32), Position = UDim2.fromOffset(12, 26), TextXAlignment = Enum.TextXAlignment.Left, Font = Enum.Font.FredokaOne, TextColor3 = Color3.fromRGB(70, 44, 70) }, card)
	local rumor = Ui.label({ Size = UDim2.new(1, -24, 0, 50), Position = UDim2.fromOffset(12, 62), TextXAlignment = Enum.TextXAlignment.Left, TextYAlignment = Enum.TextYAlignment.Top, TextScaled = false, TextSize = 17, TextWrapped = true, Font = Enum.Font.Gotham, TextColor3 = Color3.fromRGB(90, 70, 90) }, card)
	local token = 0
	Remotes.EventCard.OnClientEvent:Connect(function(data)
		if type(data) ~= "table" or type(data.id) ~= "string" then
			return
		end
		local copy = EventCopy.cards[data.id]
		if not copy then
			return
		end
		token += 1
		local mine = token
		kind.Text = if data.kind == "night" then "ESTA NOCHE" else "HOY"
		name.Text = copy.name
		rumor.Text = copy.rumor
		card.Visible = true
		card.Position = UDim2.new(1, 360, 0, 120)
		TweenService:Create(card, TweenInfo.new(0.7, Enum.EasingStyle.Back), { Position = UDim2.new(1, -16, 0, 120) }):Play()
		task.delay(SHOW, function()
			if token == mine then
				TweenService:Create(card, TweenInfo.new(0.5), { Position = UDim2.new(1, 360, 0, 120) }):Play()
			end
		end)
	end)
end

return EventCardUi
