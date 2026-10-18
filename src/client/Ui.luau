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

function Ui.screen(name: string): ScreenGui
	return Ui.new("ScreenGui", { Name = name, ResetOnSpawn = false }, Players.LocalPlayer:WaitForChild("PlayerGui"))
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

-- Panel centrado con título y botón de cerrar.
function Ui.panel(gui: ScreenGui, title: string, size: UDim2)
	local frame = Ui.new("Frame", {
		Size = size,
		Position = UDim2.fromScale(0.5, 0.5),
		AnchorPoint = Vector2.new(0.5, 0.5),
		BackgroundColor3 = Color3.fromRGB(30, 28, 35),
		Visible = false,
	}, gui)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 10) }, frame)
	Ui.label({ Text = title, Size = UDim2.new(1, -50, 0, 36), Position = UDim2.fromOffset(10, 4) }, frame)
	Ui.button("X", {
		Size = UDim2.fromOffset(36, 36),
		Position = UDim2.new(1, -42, 0, 4),
		BackgroundColor3 = Color3.fromRGB(150, 50, 50),
	}, frame, function()
		frame.Visible = false
	end)
	return frame
end

function Ui.money(n: number): string
	return "$" .. tostring(math.floor(n))
end

return Ui
