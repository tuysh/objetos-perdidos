-- La carta del mazo (docs/diseno-loop.md, sección 6): al amanecer (o al atardecer, si es de
-- noche) entra una carta de papel con el nombre del evento y su rumor. Nunca la explicación.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local EventCopy = require(ReplicatedStorage.Shared.Story.EventCopy)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local Theme = require(ReplicatedStorage.Common.Theme)
local Ui = require(ReplicatedStorage.Common.Ui)
local Sfx = require(ReplicatedStorage.Common.Sfx)

local EventCardUi = {}

local C = Theme.color
local SHOW = 7
local OUT = UDim2.new(1, 380, 0, 150)
local IN = UDim2.new(1, -16, 0, 150)

function EventCardUi.start()
	local gui = Ui.screen("EventCardUi")
	gui.DisplayOrder = 110
	gui.Interactable = false
	local card = Ui.card({
		Size = UDim2.fromOffset(350, 0),
		AutomaticSize = Enum.AutomaticSize.Y,
		AnchorPoint = Vector2.new(1, 0),
		Position = OUT,
		Rotation = 2,
		Visible = false,
	}, gui)
	Ui.fit(card)
	local sticker = Ui.card({ Size = UDim2.fromOffset(0, 26), AutomaticSize = Enum.AutomaticSize.X, Position = UDim2.fromOffset(12, -13), BackgroundColor3 = C.rose, ZIndex = 3 }, card)
	local kind = Ui.label({ Size = UDim2.fromOffset(0, 26), AutomaticSize = Enum.AutomaticSize.X, TextScaled = false, TextSize = 16, FontFace = Theme.font.title, TextColor3 = C.paper, ZIndex = 3 }, sticker)
	Ui.new("UIPadding", { PaddingLeft = UDim.new(0, 10), PaddingRight = UDim.new(0, 10) }, kind)
	local content = Ui.new("Frame", { Size = UDim2.new(1, 0, 0, 0), AutomaticSize = Enum.AutomaticSize.Y, BackgroundTransparency = 1 }, card)
	Ui.new("UIPadding", { PaddingLeft = UDim.new(0, 16), PaddingRight = UDim.new(0, 16), PaddingTop = UDim.new(0, 20), PaddingBottom = UDim.new(0, 14) }, content)
	Ui.new("UIListLayout", { Padding = UDim.new(0, 4), SortOrder = Enum.SortOrder.LayoutOrder }, content)
	local name = Ui.label({ Size = UDim2.new(1, 0, 0, 34), LayoutOrder = 1, TextXAlignment = Enum.TextXAlignment.Left, FontFace = Theme.font.title }, content)
	local rumor = Ui.label({
		Size = UDim2.new(1, 0, 0, 0),
		AutomaticSize = Enum.AutomaticSize.Y,
		LayoutOrder = 2,
		TextXAlignment = Enum.TextXAlignment.Left,
		TextYAlignment = Enum.TextYAlignment.Top,
		TextScaled = false,
		TextSize = 20,
		TextWrapped = true,
		FontFace = Theme.font.hand,
		TextColor3 = C.inkSoft,
	}, content)
	local token = 0
	Remotes.EventCard.OnClientEvent:Connect(function(data)
		if type(data) ~= "table" or type(data.id) ~= "string" then
			return
		end
		local copy = EventCopy.cards[data.id]
		if not copy then
			return
		end
		Ui.fontsReady() -- la carta se mide con su fuente de verdad, no con la de respaldo
		token += 1
		local mine = token
		kind.Text = if data.kind == "night" then Lines.eventCard.night else Lines.eventCard.day
		sticker.BackgroundColor3 = if data.kind == "night" then C.plum else C.rose
		name.Text = copy.name
		rumor.Text = copy.rumor
		card.Visible = true
		card.Position = OUT
		Sfx.play("ui.card", { volume = 0.6 })
		TweenService:Create(card, TweenInfo.new(0.7, Enum.EasingStyle.Back), { Position = IN }):Play()
		task.delay(SHOW, function()
			if token == mine then
				TweenService:Create(card, TweenInfo.new(0.5), { Position = OUT }):Play()
			end
		end)
	end)
end

return EventCardUi
