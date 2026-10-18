-- Nota de Sol: se muestra al entrar y al recibir OpenNote.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Ui = require(script.Parent.Ui)

local NoteUi = {}

local function buildText(): string
	local names = {}
	for _, item in Config.LOST_ITEMS do
		table.insert(names, "- " .. item.name)
	end
	return "Hola.\n\n"
		.. "Soy Sol. Perdí 8 cosas en este lugar y ya no recuerdo cómo llegué aquí. Por favor, encuéntralas:\n\n"
		.. table.concat(names, "\n")
		.. "\n\nCava con la pala (equípala con 1, haz clic o pulsa E). Vende en el refugio lo que encuentres y compra mejoras.\n\n"
		.. "De noche quédate en el refugio. Busca destellos como estrellas en el horizonte: señalan las cosas perdidas.\n\n"
		.. "Lo que camina de noche nunca se va del todo. Si el refugio no está completo, puede entrar. Corre.\n\n"
		.. "A partir del segundo día, algo entierra minas. Mira dónde pisas.\n\n"
		.. "Eco te seguirá durante el día. Puedes enviarlo a buscar (R) o a olfatear (F). No creas todo lo que dice.\n\n"
		.. "Si ves algo mirándote desde lejos de día, no lo saludes.\n\n"
		.. "— Sol"
end

function NoteUi.start()
	local gui = Ui.screen("NoteUi")
	local frame = Ui.new("Frame", {
		Size = UDim2.fromOffset(460, 420),
		Position = UDim2.fromScale(0.5, 0.5),
		AnchorPoint = Vector2.new(0.5, 0.5),
		BackgroundColor3 = Color3.fromRGB(232, 224, 205),
		Visible = false,
	}, gui)
	Ui.new("UISizeConstraint", { MaxSize = Vector2.new(460, 420) }, frame)
	Ui.new("UIStroke", { Color = Color3.fromRGB(90, 75, 55), Thickness = 2 }, frame)
	local scroll = Ui.new("ScrollingFrame", {
		Size = UDim2.new(1, -24, 1, -64),
		Position = UDim2.fromOffset(12, 12),
		BackgroundTransparency = 1,
		BorderSizePixel = 0,
		ScrollBarThickness = 5,
		AutomaticCanvasSize = Enum.AutomaticSize.Y,
		CanvasSize = UDim2.new(),
	}, frame)
	Ui.new("TextLabel", {
		Size = UDim2.fromScale(1, 0),
		AutomaticSize = Enum.AutomaticSize.Y,
		BackgroundTransparency = 1,
		Text = buildText(),
		TextColor3 = Color3.fromRGB(40, 32, 25),
		Font = Enum.Font.Antique,
		TextSize = 20,
		TextWrapped = true,
		TextXAlignment = Enum.TextXAlignment.Left,
		TextYAlignment = Enum.TextYAlignment.Top,
	}, scroll)
	Ui.button("Cerrar", {
		Size = UDim2.new(0, 120, 0, 36),
		Position = UDim2.new(0.5, -60, 1, -46),
		BackgroundColor3 = Color3.fromRGB(110, 80, 55),
	}, frame, function()
		frame.Visible = false
	end)

	Remotes.OpenNote.OnClientEvent:Connect(function()
		frame.Visible = true
	end)
	task.delay(2, function()
		frame.Visible = true
	end)
end

return NoteUi
