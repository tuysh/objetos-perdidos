-- Notas de Sol: la del día (al leerla en la mesa) y la que deja Sol al entregarle un objeto
-- (el fragmento "nota_N", con su sonido único de fragmento lo da CollectionUi).
-- Una hoja de papel un poco torcida, pegada con cinta, con letra a mano. Se cierra con B / A / ✕.
local ContextActionService = game:GetService("ContextActionService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local SolNotes = require(ReplicatedStorage.Shared.Story.SolNotes)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local Fragments = require(ReplicatedStorage.Common.Fragments)
local Theme = require(ReplicatedStorage.Common.Theme)
local Ui = require(ReplicatedStorage.Common.Ui)
local Sfx = require(ReplicatedStorage.Common.Sfx)

local NoteUi = {}

local C = Theme.color
local PAPER = Color3.fromRGB(250, 244, 226)
local LINES = Color3.fromRGB(196, 214, 236)

function NoteUi.start()
	local gui = Ui.screen("NoteUi")
	gui.DisplayOrder = 60
	local frame = Ui.new("Frame", {
		Size = UDim2.fromScale(0.9, 0.84),
		Position = UDim2.fromScale(0.5, 0.5),
		AnchorPoint = Vector2.new(0.5, 0.5),
		BackgroundColor3 = PAPER,
		Rotation = -1.5,
		Active = true,
		Visible = false,
	}, gui)
	Ui.new("UISizeConstraint", { MaxSize = Vector2.new(470, 470) }, frame)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 6) }, frame)
	Ui.new("UIStroke", { Color = C.ink, Thickness = 2 }, frame)
	Ui.fit(frame)
	-- Renglones de cuaderno y dos tiras de cinta en las esquinas
	for i = 1, 14 do
		Ui.new("Frame", { Size = UDim2.new(1, -24, 0, 1), Position = UDim2.new(0, 12, 0, 60 + i * 26), BackgroundColor3 = LINES, BorderSizePixel = 0 }, frame)
	end
	Ui.new("Frame", { Size = UDim2.new(0, 2, 1, -10), Position = UDim2.fromOffset(40, 5), BackgroundColor3 = C.pink, BorderSizePixel = 0 }, frame)
	for _, t in { { UDim2.new(0, -12, 0, -8), -32 }, { UDim2.new(1, -60, 0, -10), 28 } } do
		local tape = Ui.new("Frame", { Size = UDim2.fromOffset(78, 24), Position = t[1], Rotation = t[2], BackgroundColor3 = C.butter, BackgroundTransparency = 0.25, ZIndex = 5 }, frame)
		Ui.new("UIStroke", { Color = C.warn, Thickness = 1, Transparency = 0.5 }, tape)
	end
	local heading = Ui.label({
		Size = UDim2.new(1, -110, 0, 34),
		Position = UDim2.fromOffset(52, 14),
		TextXAlignment = Enum.TextXAlignment.Left,
		FontFace = Theme.font.hand,
		TextColor3 = C.rose,
	}, frame)
	local scroll = Ui.new("ScrollingFrame", {
		Size = UDim2.new(1, -72, 1, -70),
		Position = UDim2.fromOffset(52, 56),
		BackgroundTransparency = 1,
		BorderSizePixel = 0,
		ScrollBarThickness = 6,
		ScrollBarImageColor3 = C.rose,
		AutomaticCanvasSize = Enum.AutomaticSize.Y,
		CanvasSize = UDim2.new(),
		Active = true,
		Selectable = false,
	}, frame)
	Ui.new("UIListLayout", { Padding = UDim.new(0, 14), SortOrder = Enum.SortOrder.LayoutOrder }, scroll)
	local label = Ui.new("TextLabel", {
		Size = UDim2.new(1, -8, 0, 0),
		AutomaticSize = Enum.AutomaticSize.Y,
		BackgroundTransparency = 1,
		Text = "",
		RichText = true,
		TextColor3 = Color3.fromRGB(46, 38, 60),
		FontFace = Theme.font.hand,
		TextSize = 23,
		TextWrapped = true,
		TextXAlignment = Enum.TextXAlignment.Left,
		TextYAlignment = Enum.TextYAlignment.Top,
	}, scroll)
	local function close()
		frame.Visible = false
	end
	local foldBtn = Ui.button(Lines.noteClose, {
		Name = "Close",
		Size = UDim2.new(0, 150, 0, 44),
		LayoutOrder = 2,
		BackgroundColor3 = C.pink,
		Modal = true,
	}, scroll, close)
	Ui.hint(foldBtn, Enum.KeyCode.Return, Enum.KeyCode.ButtonA)
	local xBtn = Ui.button("X", {
		Size = UDim2.fromOffset(40, 34),
		Position = UDim2.new(1, -10, 0, 12),
		AnchorPoint = Vector2.new(1, 0),
		BackgroundColor3 = C.rose,
		SelectionOrder = 100,
		ZIndex = 6,
	}, frame, close)
	Ui.hint(xBtn, Enum.KeyCode.Escape, Enum.KeyCode.ButtonB)
	-- `select = false`: empieza arriba del todo y en mando se baja con cualquiera de los dos sticks
	-- o la cruceta sin saltar de golpe al botón del final.
	Ui.modal(frame, { select = false, onBack = close })
	frame:GetPropertyChangedSignal("Visible"):Connect(function()
		if frame.Visible then
			ContextActionService:BindActionAtPriority("NoteFold", function(_, state, input)
				if state ~= Enum.UserInputState.Begin then
					return Enum.ContextActionResult.Pass
				end
				if input.KeyCode == Enum.KeyCode.ButtonA and Ui.isCursorActive() then
					return Enum.ContextActionResult.Pass
				end
				Sfx.play("ui.click", { volume = 0.28 })
				close()
				return Enum.ContextActionResult.Sink
			end, false, 3100, Enum.KeyCode.ButtonA, Enum.KeyCode.Return)
		else
			ContextActionService:UnbindAction("NoteFold")
		end
	end)

	local function show(headText: string, text: string)
		Ui.fontsReady()
		heading.Text = headText
		label.Text = text
		scroll.CanvasPosition = Vector2.zero
		Sfx.play("ui.page", { volume = 0.5 })
		frame.Visible = true
	end
	Remotes.OpenNote.OnClientEvent:Connect(function(info)
		local day = type(info) == "table" and info.day or 1
		show(string.format(Lines.noteDay, tonumber(day) or 1), SolNotes.forDay(if type(info) == "table" then info else { day = 1 }))
	end)
	-- Al entregar el objeto N: la Nota N de Sol
	Remotes.SolNote.OnClientEvent:Connect(function(k)
		local f = Fragments.byId[Fragments.noteFor(tonumber(k) or 1)]
		if f then
			show(f.title, f.text)
		end
	end)
	task.delay(4, function()
		show(string.format(Lines.noteDay, 1), SolNotes.forDay({ day = 1 }))
	end)
end

return NoteUi
