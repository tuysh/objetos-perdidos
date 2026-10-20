-- Utilidades mínimas para crear interfaz con Instance.new.
local Players = game:GetService("Players")

local Ui = {}

function Ui.new(className: string, props: { [string]: any }, parent: Instance?)
	local inst = Instance.new(className)
	for key, value in props do
		inst[key] = value
	end
	if parent then
		inst.Parent = parent
	end
	return inst
end

-- overlay = true: cubre toda la pantalla (también los bordes del móvil) y no captura toques.
function Ui.screen(name: string, overlay: boolean?): ScreenGui
	local gui = Ui.new("ScreenGui", { Name = name, ResetOnSpawn = false }, Players.LocalPlayer:WaitForChild("PlayerGui"))
	if overlay then
		gui.IgnoreGuiInset = true
		gui.ScreenInsets = Enum.ScreenInsets.None
	end
	return gui
end

function Ui.label(props: { [string]: any }, parent: Instance?)
	props.BackgroundTransparency = props.BackgroundTransparency or 1
	props.TextColor3 = props.TextColor3 or Color3.new(1, 1, 1)
	props.Font = props.Font or Enum.Font.GothamBold
	props.TextScaled = if props.TextScaled == nil then true else props.TextScaled
	return Ui.new("TextLabel", props, parent)
end

function Ui.button(text: string, props: { [string]: any }, parent: Instance?, onClick: () -> ())
	props.Text = text
	props.BackgroundColor3 = props.BackgroundColor3 or Color3.fromRGB(70, 110, 70)
	props.TextColor3 = Color3.new(1, 1, 1)
	props.Font = Enum.Font.GothamBold
	props.TextScaled = true
	local button = Ui.new("TextButton", props, parent)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 6) }, button)
	button.Activated:Connect(onClick)
	return button
end

-- Colores de los paneles: ciruela oscuro con borde rosa (el texto blanco sigue leyéndose).
Ui.PANEL = Color3.fromRGB(44, 30, 54)
Ui.ROW = Color3.fromRGB(70, 48, 84)
Ui.ACCENT = Color3.fromRGB(255, 176, 206)

-- Panel centrado (90% x 85% de la pantalla, con tope maxSize) con título y botón X dentro de la esquina.
-- Devuelve (marco, cuerpo): el cuerpo es un ScrollingFrame bajo el título.
function Ui.panel(gui: ScreenGui, title: string, maxSize: Vector2?)
	local frame = Ui.new("Frame", {
		Size = UDim2.fromScale(0.9, 0.85),
		Position = UDim2.fromScale(0.5, 0.5),
		AnchorPoint = Vector2.new(0.5, 0.5),
		BackgroundColor3 = Color3.new(1, 1, 1),
		Visible = false,
	}, gui)
	Ui.new("UIGradient", { Color = ColorSequence.new(Ui.PANEL:Lerp(Color3.new(1, 1, 1), 0.08), Ui.PANEL), Rotation = 90 }, frame)
	Ui.new("UISizeConstraint", { MaxSize = maxSize or Vector2.new(460, 440) }, frame)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 14) }, frame)
	Ui.new("UIStroke", { Color = Ui.ACCENT, Thickness = 2, Transparency = 0.2 }, frame)
	Ui.label({ Text = title, Size = UDim2.new(1, -64, 0, 36), Position = UDim2.fromOffset(12, 4), Font = Enum.Font.FredokaOne, TextColor3 = Ui.ACCENT }, frame)
	local body = Ui.new("ScrollingFrame", {
		Size = UDim2.new(1, -20, 1, -56),
		Position = UDim2.fromOffset(10, 48),
		BackgroundTransparency = 1,
		BorderSizePixel = 0,
		ScrollBarThickness = 5,
		AutomaticCanvasSize = Enum.AutomaticSize.Y,
		CanvasSize = UDim2.new(),
	}, frame)
	Ui.button("X", {
		Size = UDim2.fromOffset(44, 44),
		Position = UDim2.new(1, -48, 0, 2),
		BackgroundColor3 = Color3.fromRGB(214, 96, 140),
		ZIndex = 10,
	}, frame, function()
		frame.Visible = false
	end)
	return frame, body
end

function Ui.money(n: number): string
	return "$" .. tostring(math.floor(n))
end

return Ui
