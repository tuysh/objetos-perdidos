-- Modelos de los eventos del mazo (server/Events/*). Low-poly y dreamcore, como todo.
-- Cada función recibe un CFrame en el SUELO (LookVector = frente) y el padre; devuelve las
-- Parts que el evento necesita (para prompts, luces o animarlas).
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local LowPoly = require(ReplicatedStorage.Common.LowPoly)
local Theme = require(ReplicatedStorage.Common.Theme)
local Copy = require(ReplicatedStorage.Shared.Story.EventCopy)

local EventProps = {}

local CREAM = Color3.fromRGB(252, 246, 236)
local INK = Color3.fromRGB(50, 40, 46)

local function props(color: Color3, parent: Instance, material: Enum.Material?, solid: boolean?)
	return { Color = color, Material = material or Enum.Material.SmoothPlastic, CanCollide = solid == true, Parent = parent }
end

local function box(size: Vector3, cf: CFrame, p): Part
	return LowPoly.part(p, { Size = size, CFrame = cf })
end

local function gui(target: BasePart, canvas: Vector2): SurfaceGui
	local g = Instance.new("SurfaceGui")
	g.Face = Enum.NormalId.Front
	g.CanvasSize = canvas
	g.LightInfluence = 0.5
	g.Parent = target
	return g
end

local function label(parent: Instance, text: string, pos: UDim2, size: UDim2, color: Color3, font: Enum.Font | Font)
	local l = Instance.new("TextLabel")
	l.BackgroundTransparency = 1
	l.Position, l.Size = pos, size
	l.Text, l.TextColor3 = text, color
	if typeof(font) == "Font" then
		l.FontFace = font
	else
		l.Font = font
	end
	l.TextScaled = true
	l.Parent = parent
	return l
end

-- Cartel SE BUSCA en un poste: la foto de la familia con una cara borrosa. Devuelve el papel.
function EventProps.poster(cf: CFrame, parent: Instance): BasePart
	box(Vector3.new(0.4, 6, 0.4), cf * CFrame.new(0, 3, 0.25), props(Color3.fromRGB(150, 124, 104), parent, Enum.Material.Wood, true))
	local paper = box(Vector3.new(2.2, 3, 0.05), cf * CFrame.new(0, 4, 0) * CFrame.Angles(0, 0, math.rad(2)), props(CREAM, parent))
	local g = gui(paper, Vector2.new(110, 150))
	label(g, Copy.poster.title, UDim2.fromScale(0.05, 0.02), UDim2.fromScale(0.9, 0.18), Color3.fromRGB(200, 40, 60), Enum.Font.PermanentMarker)
	local photo = Instance.new("Frame")
	photo.Position, photo.Size = UDim2.fromScale(0.12, 0.22), UDim2.fromScale(0.76, 0.42)
	photo.BackgroundColor3, photo.BorderSizePixel = Color3.fromRGB(214, 196, 168), 0
	photo.Parent = g
	for i, x in { 0.22, 0.5, 0.78 } do
		local face = Instance.new("Frame")
		face.AnchorPoint = Vector2.new(0.5, 0.5)
		face.Position, face.Size = UDim2.fromScale(x, 0.45), UDim2.fromScale(0.2, 0.42)
		face.BackgroundColor3 = Color3.fromRGB(150, 110, 90)
		face.BackgroundTransparency = if i == 2 then 0.85 else 0.1 -- la cara que ya no se distingue
		face.BorderSizePixel = 0
		Instance.new("UICorner", face).CornerRadius = UDim.new(0.5, 0)
		face.Parent = photo
	end
	label(g, Copy.poster.body, UDim2.fromScale(0.05, 0.67), UDim2.fromScale(0.9, 0.3), INK, Enum.Font.SpecialElite)
	return paper
end

-- Televisor encendido sobre una mesita, con el noticiero. Devuelve la pantalla (TextLabel dentro).
function EventProps.newsTv(cf: CFrame, parent: Instance): (BasePart, TextLabel)
	LowPoly.bevelBox(cf * CFrame.new(0, 1.2, 0), Vector3.new(2.4, 2.4, 2), 0.25, props(Color3.fromRGB(255, 225, 235), parent, nil, true))
	LowPoly.bevelBox(cf * CFrame.new(0, 3.6, 0), Vector3.new(3.6, 2.6, 2.4), 0.45, props(Color3.fromRGB(180, 170, 200), parent, nil, true))
	local screen = box(Vector3.new(2.9, 2, 0.06), cf * CFrame.new(0, 3.65, -1.22), props(Color3.fromRGB(30, 30, 50), parent))
	local g = gui(screen, Vector2.new(145, 100))
	g.LightInfluence = 0
	local bg = Instance.new("Frame")
	bg.Size, bg.BackgroundColor3, bg.BorderSizePixel = UDim2.fromScale(1, 1), Color3.fromRGB(40, 60, 120), 0
	bg.Parent = g
	-- Dos siluetas frente a un micrófono
	for i, x in { 0.32, 0.62 } do
		local s = Instance.new("Frame")
		s.AnchorPoint = Vector2.new(0.5, 1)
		s.Position, s.Size = UDim2.fromScale(x, 0.85), UDim2.fromScale(0.18, 0.5)
		s.BackgroundColor3, s.BorderSizePixel = Color3.fromRGB(15, 15, 25), 0
		Instance.new("UICorner", s).CornerRadius = UDim.new(0.4, 0)
		s.Rotation = if i == 2 then 8 else 0 -- la otra mira hacia el campo
		s.Parent = bg
	end
	local bar = Instance.new("Frame")
	bar.Position, bar.Size = UDim2.fromScale(0, 0.85), UDim2.fromScale(1, 0.15)
	bar.BackgroundColor3, bar.BorderSizePixel = Color3.fromRGB(200, 40, 60), 0
	bar.Parent = bg
	local ticker = label(bar, Copy.tvNews[1], UDim2.fromScale(0.02, 0), UDim2.fromScale(0.96, 1), Color3.new(1, 1, 1), Theme.font.pixel)
	local light = Instance.new("SurfaceLight")
	light.Face, light.Range, light.Brightness = Enum.NormalId.Front, 14, 1.2
	light.Color = Color3.fromRGB(150, 170, 255)
	light.Parent = screen
	return screen, ticker
end

-- Parche de pasto demasiado verde: polígonos planos y briznas de triángulos. Devuelve el centro.
function EventProps.greenPatch(center: Vector3, radius: number, parent: Instance, ground: (number, number) -> number)
	local green = Color3.fromRGB(90, 255, 120)
	local rng = Random.new(math.floor(center.X * 13 + center.Z))
	local pts = {}
	for i = 0, 9 do
		local a = i / 10 * 2 * math.pi
		table.insert(pts, Vector2.new(math.cos(a), math.sin(a)) * radius * (0.8 + rng:NextNumber() * 0.3))
	end
	local up = CFrame.new(center.X, ground(center.X, center.Z) + 0.12, center.Z) * CFrame.Angles(math.rad(-90), 0, 0)
	LowPoly.prism(pts, 0, up, props(green, parent, Enum.Material.Grass))
	for _ = 1, 40 do
		local a, r = rng:NextNumber() * math.pi * 2, rng:NextNumber() * radius * 0.9
		local x, z = center.X + math.cos(a) * r, center.Z + math.sin(a) * r
		local base = Vector3.new(x, ground(x, z), z)
		local h = 0.8 + rng:NextNumber() * 1.2
		local side = Vector3.new(math.cos(a + 1.6), 0, math.sin(a + 1.6)) * 0.18
		LowPoly.triangle(base + side, base - side, base + Vector3.new(rng:NextNumber() * 0.4, h, 0), props(Color3.fromRGB(110, 255, 140), parent))
	end
	local light = LowPoly.part({ Transparency = 1, Parent = parent }, { Size = Vector3.one, CFrame = up })
	local glow = Instance.new("PointLight")
	glow.Color, glow.Range, glow.Brightness = Color3.fromRGB(120, 255, 150), radius + 8, 0.6
	glow.Parent = light
end

-- Agua oscura que llena una piscina: un bloque y algo que brilla en el fondo. Devuelve (agua, brillo).
function EventProps.poolWater(cf: CFrame, size: Vector3, parent: Instance): (BasePart, BasePart)
	local water = LowPoly.part({ Color = Color3.fromRGB(20, 30, 50), Material = Enum.Material.Glass, Transparency = 0.25, Reflectance = 0.3, Parent = parent }, {
		Name = "AguaOscura",
		Size = size,
		CFrame = cf * CFrame.new(0, size.Y / 2, 0),
	})
	local shine = LowPoly.part({ Color = Color3.fromRGB(255, 240, 180), Material = Enum.Material.Neon, Parent = parent }, {
		Name = "Brillo",
		Size = Vector3.one * 0.5,
		CFrame = cf * CFrame.new(0, 0.3, 0) * CFrame.Angles(math.rad(45), 0, math.rad(45)),
	})
	local light = Instance.new("PointLight")
	light.Color, light.Range, light.Brightness = Color3.fromRGB(255, 230, 170), 10, 1.5
	light.Parent = shine
	return water, shine
end

-- La ropa del avatar boca abajo, acomodada como si alguien siguiera adentro. Devuelve el Model.
function EventProps.clothes(cf: CFrame, shirt: Color3, pants: Color3, parent: Instance): Model
	local m = Instance.new("Model")
	m.Name = "RopaConTuForma"
	local cloth = props(shirt, m, Enum.Material.Fabric)
	LowPoly.bevelBox(cf * CFrame.new(0, 0.35, 0) * CFrame.Angles(math.rad(90), 0, 0), Vector3.new(2, 2, 0.7), 0.3, cloth)
	for _, sx in { -1, 1 } do
		LowPoly.bevelBox(cf * CFrame.new(sx * 1.35, 0.25, 0.2) * CFrame.Angles(math.rad(90), 0, sx * 0.15), Vector3.new(0.7, 1.9, 0.5), 0.2, cloth)
		LowPoly.bevelBox(cf * CFrame.new(sx * 0.5, 0.25, -2) * CFrame.Angles(math.rad(90), 0, 0), Vector3.new(0.85, 2, 0.5), 0.2, props(pants, m, Enum.Material.Fabric))
		LowPoly.bevelBox(cf * CFrame.new(sx * 0.5, 0.3, -3.2), Vector3.new(0.8, 0.5, 1.1), 0.15, props(Color3.fromRGB(60, 50, 60), m))
	end
	m.WorldPivot = cf
	m.Parent = parent
	return m
end

-- Vela de la Vigilia sobre una base: devuelve (llama, luz).
function EventProps.vigilCandle(cf: CFrame, parent: Instance): (BasePart, PointLight)
	LowPoly.frustum(cf * CFrame.new(0, 0.4, 0), 6, 0.6, 0.5, 0.8, props(Color3.fromRGB(196, 170, 236), parent, nil, true), true)
	LowPoly.frustum(cf * CFrame.new(0, 1.4, 0), 6, 0.25, 0.22, 1.2, props(CREAM, parent), true)
	local flame = LowPoly.part(props(Color3.fromRGB(255, 190, 120), parent, Enum.Material.Neon), {
		Name = "Llama",
		Size = Vector3.new(0.3, 0.6, 0.3),
		CFrame = cf * CFrame.new(0, 2.3, 0) * CFrame.Angles(0, math.rad(45), 0),
	})
	local light = Instance.new("PointLight")
	light.Color, light.Range, light.Brightness = Color3.fromRGB(255, 200, 150), 18, 1.6
	light.Parent = flame
	return flame, light
end

return EventProps
