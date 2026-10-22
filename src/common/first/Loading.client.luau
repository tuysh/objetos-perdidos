-- Pantalla de carga propia (docs/direccion-arte.md, sección 9), para los dos places. Corre en
-- ReplicatedFirst, antes que todo: quita la de Roblox y muestra una nube con ojos sobre un cielo
-- pastel hasta que el juego cargó y ya hay personaje (o pasaron unos segundos: de noche se
-- espera mirando). La nube entra con un rebote, flota, mira y parpadea; al irse cierra los ojos. No usa nada de ReplicatedStorage porque todavía no llegó; por eso sus frases
-- y colores están aquí y no en Story ni en Common.Theme.
local Players = game:GetService("Players")
local ReplicatedFirst = game:GetService("ReplicatedFirst")
local RunService = game:GetService("RunService")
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
	table.insert(eyes, { frame = eye, x = x })
end
-- Cachetes rosas, para que la nube sea tierna (y un poco rara)
for _, x in { 0.27, 0.71 } do
	round(new("Frame", { Position = UDim2.fromScale(x, 0.64), Size = UDim2.fromOffset(20, 10), AnchorPoint = Vector2.new(0.5, 0.5), BackgroundColor3 = Color3.fromRGB(255, 180, 205), BackgroundTransparency = 0.25, BorderSizePixel = 0, ZIndex = 2 }, cloud))
end
local cloudScale = new("UIScale", { Scale = 0.6 }, cloud)

local title = new("TextLabel", {
	Text = "Cazadores de Objetos Perdidos",
	Size = UDim2.new(0.9, 0, 0, 44),
	Position = UDim2.fromScale(0.5, 0.64),
	AnchorPoint = Vector2.new(0.5, 0.5),
	BackgroundTransparency = 1,
	TextColor3 = INK,
	TextTransparency = 1,
	TextScaled = true,
	FontFace = Font.new(Font.fromEnum(Enum.Font.JosefinSans).Family, Enum.FontWeight.Bold),
}, group)
new("UITextSizeConstraint", { MaxTextSize = 44 }, title)
local line = new("TextLabel", {
	Text = LINES[math.random(#LINES)],
	Size = UDim2.new(0.8, 0, 0, 26),
	Position = UDim2.fromScale(0.5, 0.71),
	AnchorPoint = Vector2.new(0.5, 0.5),
	BackgroundTransparency = 1,
	TextColor3 = Color3.fromRGB(122, 100, 116),
	TextTransparency = 1,
	TextScaled = true,
	FontFace = Font.fromEnum(Enum.Font.SpecialElite),
}, group)
new("UITextSizeConstraint", { MaxTextSize = 24 }, line)
-- Tres puntitos que laten en ola (en vez de "• • •": así no dependen de la fuente)
local dots = {}
for i = 1, 3 do
	local dot = new("Frame", { Size = UDim2.fromOffset(8, 8), Position = UDim2.new(0.5, (i - 2) * 18, 0.775, 0), AnchorPoint = Vector2.new(0.5, 0.5), BackgroundColor3 = INK, BorderSizePixel = 0 }, group)
	round(dot)
	dots[i] = dot
end

gui.Parent = player:WaitForChild("PlayerGui")
ReplicatedFirst:RemoveDefaultLoadingScreen()

local function tween(inst: Instance, t: number, props, style: Enum.EasingStyle?, dir: Enum.EasingDirection?)
	local tw = TweenService:Create(inst, TweenInfo.new(t, style or Enum.EasingStyle.Sine, dir or Enum.EasingDirection.Out), props)
	tw:Play()
	return tw
end

-- Entrada: la nube aparece con un rebote; el título y la frase suben desde abajo
tween(cloudScale, 0.8, { Scale = 1 }, Enum.EasingStyle.Back)
task.delay(0.25, function()
	tween(title, 0.7, { TextTransparency = 0, Position = UDim2.fromScale(0.5, 0.62) })
	task.wait(0.2)
	tween(line, 0.7, { TextTransparency = 0, Position = UDim2.fromScale(0.5, 0.7) })
end)

-- Todo lo demás, suave en cada fotograma: la nube flota y se mece, los ojos miran de a poco y
-- parpadean, los puntos laten. `closing` = la nube cierra los ojos para irse.
local closing = false
local look, lookTarget, nextLook = Vector2.zero, Vector2.zero, 0
local blinkAt, nextBlink = -1, os.clock() + 1.5
local conn = RunService.RenderStepped:Connect(function(dt)
	local t = os.clock() - t0
	cloud.Position = UDim2.new(0.5, 0, 0.4, math.sin(t * 1.6) * 7)
	cloud.Rotation = math.sin(t * 0.9) * 2
	if os.clock() > nextLook then
		nextLook = os.clock() + 1.1 + math.random() * 1.4
		lookTarget = Vector2.new(math.random() * 2 - 1, math.random() * 1.2 - 0.6)
	end
	look = look:Lerp(lookTarget, math.min(1, dt * 7))
	if os.clock() > nextBlink then
		blinkAt, nextBlink = os.clock(), os.clock() + 2.2 + math.random() * 2.8
	end
	-- parpadeo: se aplasta y vuelve en 0.18 s; cerrando, se queda en una rayita
	local b = (os.clock() - blinkAt) / 0.18
	local open = if closing then 0.12 elseif b < 1 then 0.12 + 0.88 * math.abs(math.cos(b * math.pi)) else 1
	for _, e in eyes do
		e.frame.Size = UDim2.fromOffset(18, 26 * open)
		e.frame.Position = UDim2.new(e.x, look.X * 7, 0.5, look.Y * 4)
	end
	for i, dot in dots do
		local k = 0.5 + 0.5 * math.sin(t * 5 - i * 0.9)
		dot.Size = UDim2.fromOffset(6 + 4 * k, 6 + 4 * k)
		dot.BackgroundTransparency = 0.55 - 0.45 * k
	end
end)

-- Las frases cambian con un fundido (nunca la misma dos veces seguidas)
task.spawn(function()
	task.wait(3.5)
	while not closing do
		tween(line, 0.35, { TextTransparency = 1 }, Enum.EasingStyle.Sine, Enum.EasingDirection.In).Completed:Wait()
		local nextLine = line.Text
		while nextLine == line.Text do
			nextLine = LINES[math.random(#LINES)]
		end
		line.Text = nextLine
		tween(line, 0.45, { TextTransparency = 0 })
		task.wait(3.2)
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
-- Salida: cierra los ojos, sube un poco y todo se desvanece
closing = true
task.wait(0.35)
tween(cloudScale, 1.1, { Scale = 1.08 })
local fade = tween(group, 1.1, { GroupTransparency = 1 }, Enum.EasingStyle.Sine, Enum.EasingDirection.InOut)
fade.Completed:Wait()
conn:Disconnect()
gui:Destroy()
