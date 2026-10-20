-- Nota de Sol: se muestra al entrar y al recibir OpenNote.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local SolNotes = require(ReplicatedStorage.Shared.Story.SolNotes)
local Ui = require(ReplicatedStorage.Common.Ui)

local NoteUi = {}

function NoteUi.start()
	local gui = Ui.screen("NoteUi")
	local frame = Ui.new("Frame", {
		Size = UDim2.fromScale(0.9, 0.85),
		Position = UDim2.fromScale(0.5, 0.5),
		AnchorPoint = Vector2.new(0.5, 0.5),
		BackgroundColor3 = Color3.fromRGB(232, 224, 205),
		Visible = false,
	}, gui)
	Ui.new("UISizeConstraint", { MaxSize = Vector2.new(460, 420) }, frame)
	Ui.new("UIStroke", { Color = Color3.fromRGB(90, 75, 55), Thickness = 2 }, frame)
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
		BackgroundColor3 = Color3.fromRGB(110, 80, 55),
	}, scroll, close)
	-- X siempre visible dentro de la esquina superior derecha (encima del texto)
	Ui.button("X", {
		Size = UDim2.fromOffset(44, 44),
		Position = UDim2.new(1, -48, 0, 2),
		BackgroundColor3 = Color3.fromRGB(150, 50, 50),
		ZIndex = 10,
	}, frame, close)

	local function show(day)
		label.Text = SolNotes.forDay(day)
		scroll.CanvasPosition = Vector2.zero
		frame.Visible = true
	end
	Remotes.OpenNote.OnClientEvent:Connect(show)
	task.delay(2, show, 1)
end

return NoteUi
