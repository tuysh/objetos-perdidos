-- Pantalla de carga propia (docs/direccion-arte.md, sección 9), para los dos places. Corre en
-- ReplicatedFirst, antes que todo: quita la de Roblox y muestra una nube con ojos sobre un cielo
-- pastel hasta que el juego cargó y ya hay personaje (o pasaron unos segundos: de noche se
-- espera mirando). No usa nada de ReplicatedStorage porque todavía no llegó; por eso sus frases
-- y colores están aquí y no en Story ni en Common.Theme.
local Players = game:GetService("Players")
local ReplicatedFirst = game:GetService("ReplicatedFirst")
local TweenService = game:GetService("TweenService")

local LINES = {
	"Sol perdió ocho cosas.",
	"No mires la Luna.",
	"Tres golpes de pala.",
	"Eco ya viene.",
	"La casa sigue igual de lejos.",
	"Cierra los ojos.",
}
local INK = Color3.fromRGB(60, 44, 56)
local MIN_TIME = 2.5
local MAX_WAIT_CHARACTER = 8

local t0 = os.clock()
local player = Players.LocalPlayer

local function new(className: string, props: { [string]: any }, parent: Instance?): any
	local inst = Instance.new(className)
	for k, v in props do
		inst[k] = v
	end
	inst.Parent = parent
	return inst
end

local function round(inst: Instance)
	new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, inst)
end

local gui = new("ScreenGui", { Name = "Loading", IgnoreGuiInset = true, ScreenInsets = Enum.ScreenInsets.None, DisplayOrder = 1000, ResetOnSpawn = false })
local group = new("CanvasGroup", { Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.new(1, 1, 1), BorderSizePixel = 0 }, gui)
new("UIGradient", {
	Rotation = 90,
	Color = ColorSequence.new({
		ColorSequenceKeypoint.new(0, Color3.fromRGB(206, 196, 240)),
		ColorSequenceKeypoint.new(0.55, Color3.fromRGB(255, 192, 216)),
		ColorSequenceKeypoint.new(1, Color3.fromRGB(255, 218, 194)),
	}),
}, group)

-- La nube: cuatro bultos blancos y dos ojos que parpadean y miran de lado a lado
local cloud = new("Frame", { Size = UDim2.fromOffset(260, 130), Position = UDim2.fromScale(0.5, 0.4), AnchorPoint = Vector2.new(0.5, 0.5), BackgroundTransparency = 1 }, group)
for _, b in { { 0.05, 0.42, 0.42 }, { 0.28, 0.12, 0.5 }, { 0.52, 0.22, 0.46 }, { 0.68, 0.45, 0.32 } } do
	local puff = new("Frame", { Position = UDim2.fromScale(b[1], b[2]), Size = UDim2.fromScale(b[3], b[3] * 2), BackgroundColor3 = Color3.new(1, 1, 1), BorderSizePixel = 0 }, cloud)
	new("UIAspectRatioConstraint", {}, puff)
	round(puff)
end
local base = new("Frame", { Position = UDim2.fromScale(0.08, 0.62), Size = UDim2.fromScale(0.86, 0.32), BackgroundColor3 = Color3.new(1, 1, 1), BorderSizePixel = 0 }, cloud)
round(base)
local eyes = {}
for _, x in { 0.38, 0.6 } do
	local eye = new("Frame", { Position = UDim2.fromScale(x, 0.5), Size = UDim2.fromOffset(18, 26), AnchorPoint = Vector2.new(0.5, 0.5), BackgroundColor3 = INK, BorderSizePixel = 0, ZIndex = 2 }, cloud)
	round(eye)
	local shine = new("Frame", { Position = UDim2.fromScale(0.3, 0.2), Size = UDim2.fromScale(0.35, 0.25), BackgroundColor3 = Color3.new(1, 1, 1), BorderSizePixel = 0, ZIndex = 3 }, eye)
	round(shine)
	table.insert(eyes, eye)
end

local title = new("TextLabel", {
	Text = "Cazadores de Objetos Perdidos",
	Size = UDim2.new(0.9, 0, 0, 44),
	Position = UDim2.fromScale(0.5, 0.62),
	AnchorPoint = Vector2.new(0.5, 0.5),
	BackgroundTransparency = 1,
	TextColor3 = INK,
	TextScaled = true,
	FontFace = Font.new(Font.fromEnum(Enum.Font.JosefinSans).Family, Enum.FontWeight.Bold),
}, group)
new("UITextSizeConstraint", { MaxTextSize = 44 }, title)
local line = new("TextLabel", {
	Text = LINES[math.random(#LINES)],
	Size = UDim2.new(0.8, 0, 0, 26),
	Position = UDim2.fromScale(0.5, 0.7),
	AnchorPoint = Vector2.new(0.5, 0.5),
	BackgroundTransparency = 1,
	TextColor3 = Color3.fromRGB(122, 100, 116),
	TextScaled = true,
	FontFace = Font.fromEnum(Enum.Font.SpecialElite),
}, group)
new("UITextSizeConstraint", { MaxTextSize = 24 }, line)
local dots = new("TextLabel", {
	Text = "",
	Size = UDim2.fromOffset(120, 24),
	Position = UDim2.fromScale(0.5, 0.76),
	AnchorPoint = Vector2.new(0.5, 0.5),
	BackgroundTransparency = 1,
	TextColor3 = INK,
	TextSize = 22,
	FontFace = Font.fromEnum(Enum.Font.Nunito),
}, group)

gui.Parent = player:WaitForChild("PlayerGui")
ReplicatedFirst:RemoveDefaultLoadingScreen()

local alive = true
task.spawn(function()
	local i = 0
	while alive do
		i += 1
		dots.Text = string.rep("•  ", i % 4)
		cloud.Position = UDim2.new(0.5, 0, 0.4, math.sin(i * 0.6) * 6)
		local look = math.sin(i * 0.35) * 6
		for _, eye in eyes do
			eye.Size = if i % 9 == 0 then UDim2.fromOffset(18, 3) else UDim2.fromOffset(18, 26)
			eye.Position = UDim2.new(eye.Position.X.Scale, look, 0.5, 0)
		end
		if i % 7 == 0 then
			line.Text = LINES[math.random(#LINES)]
		end
		task.wait(0.35)
	end
end)

if not game:IsLoaded() then
	game.Loaded:Wait()
end
local loadedAt = os.clock()
while not player.Character and os.clock() - loadedAt < MAX_WAIT_CHARACTER do
	task.wait(0.2)
end
task.wait(math.max(0.3, MIN_TIME - (os.clock() - t0)))
local fade = TweenService:Create(group, TweenInfo.new(1.2, Enum.EasingStyle.Sine), { GroupTransparency = 1 })
fade:Play()
fade.Completed:Wait()
alive = false
gui:Destroy()
