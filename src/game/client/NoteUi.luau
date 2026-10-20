-- Notas de Sol: la del día (al leerla en la mesa) y la que deja Sol al entregarle un objeto
-- (el fragmento "nota_N", con su sonido único de fragmento lo da CollectionUi).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local SolNotes = require(ReplicatedStorage.Shared.Story.SolNotes)
local Fragments = require(ReplicatedStorage.Common.Fragments)
local Ui = require(ReplicatedStorage.Common.Ui)

local NoteUi = {}

function NoteUi.start()
	local gui = Ui.screen("NoteUi")
	gui.DisplayOrder = 60
	local frame = Ui.new("Frame", {
		Size = UDim2.fromScale(0.9, 0.85),
		Position = UDim2.fromScale(0.5, 0.5),
		AnchorPoint = Vector2.new(0.5, 0.5),
		BackgroundColor3 = Color3.fromRGB(240, 232, 214),
		Visible = false,
	}, gui)
	Ui.new("UISizeConstraint", { MaxSize = Vector2.new(460, 440) }, frame)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 6) }, frame)
	Ui.new("UIStroke", { Color = Color3.fromRGB(214, 150, 180), Thickness = 2 }, frame)
	local heading = Ui.label({
		Size = UDim2.new(1, -64, 0, 30),
		Position = UDim2.fromOffset(14, 10),
		TextXAlignment = Enum.TextXAlignment.Left,
		Font = Enum.Font.FredokaOne,
		TextColor3 = Color3.fromRGB(190, 90, 130),
	}, frame)
	local scroll = Ui.new("ScrollingFrame", {
		Size = UDim2.new(1, -24, 1, -56),
		Position = UDim2.fromOffset(12, 48),
		BackgroundTransparency = 1,
		BorderSizePixel = 0,
		ScrollBarThickness = 5,
		AutomaticCanvasSize = Enum.AutomaticSize.Y,
		CanvasSize = UDim2.new(),
	}, frame)
	Ui.new("UIListLayout", { Padding = UDim.new(0, 12), SortOrder = Enum.SortOrder.LayoutOrder }, scroll)
	local label = Ui.new("TextLabel", {
		Size = UDim2.new(1, -8, 0, 0),
		AutomaticSize = Enum.AutomaticSize.Y,
		BackgroundTransparency = 1,
		Text = "",
		RichText = true,
		TextColor3 = Color3.fromRGB(40, 32, 25),
		Font = Enum.Font.Antique,
		TextSize = 20,
		TextWrapped = true,
		TextXAlignment = Enum.TextXAlignment.Left,
		TextYAlignment = Enum.TextYAlignment.Top,
	}, scroll)
	local function close()
		frame.Visible = false
	end
	Ui.button("Cerrar", {
		Size = UDim2.new(0, 140, 0, 44),
		LayoutOrder = 2,
		BackgroundColor3 = Color3.fromRGB(190, 110, 140),
	}, scroll, close)
	Ui.button("X", {
		Size = UDim2.fromOffset(44, 44),
		Position = UDim2.new(1, -48, 0, 2),
		BackgroundColor3 = Color3.fromRGB(214, 96, 140),
		ZIndex = 10,
	}, frame, close)

	local function show(headText: string, text: string)
		heading.Text = headText
		label.Text = text
		scroll.CanvasPosition = Vector2.zero
		frame.Visible = true
	end
	Remotes.OpenNote.OnClientEvent:Connect(function(info)
		local day = type(info) == "table" and info.day or 1
		show(string.format("Nota del día %d", tonumber(day) or 1), SolNotes.forDay(if type(info) == "table" then info else { day = 1 }))
	end)
	-- Al entregar el objeto N: la Nota N de Sol
	Remotes.SolNote.OnClientEvent:Connect(function(k)
		local f = Fragments.byId[Fragments.noteFor(tonumber(k) or 1)]
		if f then
			show(f.title, f.text)
		end
	end)
	task.delay(2, function()
		show("Nota del día 1", SolNotes.forDay({ day = 1 }))
	end)
end

return NoteUi
