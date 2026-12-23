-- Decoración de los cuartos del lobby: una estética de internet por cuarto, todo low-poly.
--   dreamcore  nubes que flotan adentro, osito, margaritas en la alfombra, "estás a salvo aquí"
--   aero       Frutiger Aero: burbujas de vidrio, monitor viejo con colina verde, pecera
--   vaporwave  piso de ajedrez, busto de mármol, palmera, letrero de neón, atardecer con rejilla
--   kidcore    estrellas de papel, cubos S-O-L, arcoíris, pato de hule, una puerta en el techo
-- y `hall`: el pasillo liminal (ajedrez, nubes pintadas, una silla mirando la pared).
--
-- Cada tema recibe un RoomContext (lo arma server/Room.luau). Coordenadas del cuarto:
--   u = studs desde el centro hacia la pared de las camas (+half.X); -half.X es la pared del pasillo
--   v = studs desde el centro hacia la pared de la ventana (+half.Y); -half.Y es la pared divisoria
--   y = altura sobre la alfombra
-- La puerta está en u = -half.X, v ≈ 0 y las camas en u > 2.5: los temas decoran el resto
-- (o se apoyan en ctx.beds), así funcionan aunque cambie el número de camas.
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Story = require(ReplicatedStorage.Shared.Story)
local LowPoly = require(ReplicatedStorage.Common.LowPoly)
local Furniture = require(ReplicatedStorage.Common.Furniture)

local Themes = {}

export type RoomContext = {
	parent: Instance,
	color: Color3,
	half: Vector2,
	height: number, -- del suelo al techo
	window: BasePart, -- vidrio de la ventana; su cara Front mira al cuarto
	beds: { CFrame }, -- suelo bajo cada cabecera, mirando hacia los pies
	at: (u: number, y: number, v: number) -> Vector3,
	facing: (u: number, y: number, v: number, du: number, dv: number) -> CFrame, -- en (u,y,v), mirando hacia (du,dv)
}

export type HallContext = {
	parent: Instance,
	halfWidth: number,
	halfLength: number,
	wallX: number, -- cara interior de las paredes del pasillo
}

local WHITE = Color3.fromRGB(252, 250, 255)
local BLACK = Color3.fromRGB(24, 20, 28)

local function props(color: Color3, parent: Instance, extra: { [string]: any }?)
	local p: { [string]: any } = { Color = color, Parent = parent }
	if extra then
		for key, value in extra do
			p[key] = value
		end
	end
	return p
end

-- El "afuera" pintado en una ventana o pantalla ---------------------------------------------

-- SurfaceGui con un degradado de arriba abajo. Devuelve el cielo y el aspecto (ancho/alto).
local function paint(target: BasePart, colors: { Color3 }): (Frame, number)
	local gui = Instance.new("SurfaceGui")
	gui.Face = Enum.NormalId.Front
	gui.LightInfluence = 0 -- brilla como si afuera hubiera sol
	gui.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
	gui.PixelsPerStud = 50
	gui.Parent = target

	local sky = Instance.new("Frame")
	sky.Size = UDim2.fromScale(1, 1)
	sky.BorderSizePixel = 0
	sky.BackgroundColor3 = Color3.new(1, 1, 1)
	sky.ClipsDescendants = true
	sky.Parent = gui
	local keys = {}
	for i, c in colors do
		table.insert(keys, ColorSequenceKeypoint.new((i - 1) / (#colors - 1), c))
	end
	local gradient = Instance.new("UIGradient")
	gradient.Color = ColorSequence.new(keys)
	gradient.Rotation = 90
	gradient.Parent = sky
	return sky, target.Size.X / target.Size.Y
end

local function ellipse(parent: GuiObject, x: number, y: number, w: number, h: number, color: Color3): Frame
	local f = Instance.new("Frame")
	f.AnchorPoint = Vector2.new(0.5, 0.5)
	f.Position = UDim2.fromScale(x, y)
	f.Size = UDim2.fromScale(w, h)
	f.BackgroundColor3 = color
	f.BorderSizePixel = 0
	f.Parent = parent
	local corner = Instance.new("UICorner")
	corner.CornerRadius = UDim.new(0.5, 0)
	corner.Parent = f
	return f
end

-- Nube de tres óvalos; `s` es el ancho como fracción del cielo.
local function guiCloud(sky: Frame, x: number, y: number, s: number, aspect: number)
	ellipse(sky, x, y, s, s * 0.45 * aspect, WHITE)
	ellipse(sky, x - s * 0.28, y + s * 0.08 * aspect, s * 0.55, s * 0.32 * aspect, WHITE)
	ellipse(sky, x + s * 0.3, y + s * 0.06 * aspect, s * 0.5, s * 0.3 * aspect, WHITE)
end

local function guiText(parent: GuiObject, text: string, font: Enum.Font, color: Color3): TextLabel
	local label = Instance.new("TextLabel")
	label.Size = UDim2.fromScale(0.9, 0.3)
	label.Position = UDim2.fromScale(0.05, 0.08)
	label.BackgroundTransparency = 1
	label.Text = text
	label.Font = font
	label.TextScaled = true
	label.TextColor3 = color
	label.Parent = parent
	return label
end

-- Colina verde bajo un cielo azul con nubes (el fondo de escritorio de los 2000).
local function hillScene(target: BasePart): Frame
	local sky, aspect = paint(target, { Color3.fromRGB(60, 130, 235), Color3.fromRGB(190, 228, 255) })
	guiCloud(sky, 0.25, 0.25, 0.3, aspect)
	guiCloud(sky, 0.75, 0.38, 0.22, aspect)
	local back = ellipse(sky, 0.95, 1.15, 1.3, 0.7, Color3.fromRGB(70, 160, 50))
	back.ZIndex = 2
	local hill = ellipse(sky, 0.35, 1.2, 1.8, 0.8, Color3.fromRGB(110, 205, 70))
	hill.ZIndex = 3
	return sky
end

-- Objetos 3D ------------------------------------------------------------------------------

local function cloud3D(cf: CFrame, scale: number, parent: Instance, seed: number)
	local white = props(WHITE, parent)
	for i, b in {
		{ Vector3.new(0, 0, 0), Vector3.new(2.6, 1.7, 2) },
		{ Vector3.new(-1.5, -0.25, 0.1), Vector3.new(1.8, 1.3, 1.5) },
		{ Vector3.new(1.4, -0.2, -0.1), Vector3.new(2, 1.4, 1.6) },
	} do
		LowPoly.blob(cf * CFrame.new(b[1] * scale), b[2] * scale, white, { jitter = 0.12, seed = seed + i })
	end
end

local function teddy(cf: CFrame, color: Color3, parent: Instance)
	local fur = props(color, parent, { Material = Enum.Material.Fabric })
	local function piece(offset: Vector3, size: Vector3, detail: "octa" | "ico", p)
		LowPoly.blob(cf * CFrame.new(offset), size, p or fur, { detail = detail, jitter = 0.08, seed = math.floor(offset.Y * 10) })
	end
	piece(Vector3.new(0, 0.65, 0), Vector3.new(1.1, 1.3, 0.95), "ico") -- cuerpo
	piece(Vector3.new(0, 1.7, -0.05), Vector3.new(1.05, 0.95, 0.95), "ico") -- cabeza
	piece(Vector3.new(0, 1.58, -0.46), Vector3.new(0.45, 0.32, 0.3), "octa", props(color:Lerp(WHITE, 0.45), parent)) -- hocico
	for _, x in { -1, 1 } do
		piece(Vector3.new(x * 0.4, 2.15, 0), Vector3.new(0.38, 0.38, 0.25), "octa") -- orejas
		piece(Vector3.new(x * 0.62, 0.8, -0.1), Vector3.new(0.35, 0.75, 0.35), "octa") -- brazos
		piece(Vector3.new(x * 0.32, 0.15, -0.45), Vector3.new(0.45, 0.4, 0.6), "octa") -- patas
		LowPoly.part(props(BLACK, parent), { Size = Vector3.new(0.1, 0.12, 0.05), CFrame = cf * CFrame.new(x * 0.2, 1.82, -0.5) })
	end
	LowPoly.part(props(BLACK, parent), { Size = Vector3.new(0.14, 0.1, 0.05), CFrame = cf * CFrame.new(0, 1.66, -0.62) })
end

local function daisy(pos: Vector3, tilt: number, parent: Instance)
	local green = props(Color3.fromRGB(120, 190, 110), parent)
	LowPoly.part(green, { Size = Vector3.new(0.12, 1.3, 0.12), CFrame = CFrame.new(pos + Vector3.new(0, 0.65, 0)) })
	LowPoly.triangle(pos + Vector3.new(0, 0.3, 0), pos + Vector3.new(0.45, 0.65, 0.1), pos + Vector3.new(0, 0.7, 0), green)
	local head = CFrame.new(pos + Vector3.new(0, 1.32, 0)) * CFrame.Angles(math.rad(-90 + tilt), 0, 0)
	LowPoly.prism(LowPoly.starPoints(8, 0.55, 0.24), 0, head, props(WHITE, parent))
	LowPoly.blob(head * CFrame.new(0, 0, -0.05), Vector3.one * 0.3, props(Color3.fromRGB(255, 214, 80), parent), { detail = "octa" })
end

local function bubble(pos: Vector3, d: number, parent: Instance)
	LowPoly.blob(CFrame.new(pos), Vector3.one * d, props(Color3.fromRGB(190, 240, 255), parent, {
		Material = Enum.Material.Glass,
		Transparency = 0.5,
		Reflectance = 0.3,
	}), { seed = math.floor(d * 100) })
	-- Brillo blanco arriba a un lado: lo que la hace "brillante"
	LowPoly.blob(CFrame.new(pos + Vector3.new(-0.22, 0.24, 0) * d), Vector3.one * d * 0.18, props(WHITE, parent, { Material = Enum.Material.Neon }), { detail = "octa" })
end

local function duck(cf: CFrame, parent: Instance)
	local yellow = props(Color3.fromRGB(255, 220, 70), parent)
	LowPoly.blob(cf * CFrame.new(0, 0.75, 0), Vector3.new(2.2, 1.5, 2.8), yellow, { jitter = 0.05, seed = 7 })
	LowPoly.blob(cf * CFrame.new(0, 2, -0.8), Vector3.new(1.4, 1.4, 1.4), yellow, { jitter = 0.05, seed = 8 })
	LowPoly.blob(cf * CFrame.new(0, 1.2, 1.35), Vector3.new(0.8, 0.6, 0.8), yellow, { detail = "octa" }) -- cola
	LowPoly.blob(cf * CFrame.new(0, 1.9, -1.55), Vector3.new(0.9, 0.35, 0.8), props(Color3.fromRGB(255, 140, 60), parent), { detail = "octa" }) -- pico
	for _, x in { -1, 1 } do
		LowPoly.part(props(BLACK, parent), { Size = Vector3.new(0.14, 0.18, 0.05), CFrame = cf * CFrame.new(x * 0.36, 2.25, -1.42) })
	end
end

-- Arcoíris de bloques pegado a la pared: seis bandas de diez tramos cada una.
local function rainbow(cf: CFrame, outer: number, parent: Instance)
	local bands = {
		Color3.fromRGB(255, 110, 110), Color3.fromRGB(255, 180, 100), Color3.fromRGB(255, 235, 110),
		Color3.fromRGB(130, 220, 120), Color3.fromRGB(110, 170, 255), Color3.fromRGB(180, 130, 240),
	}
	local width, segments = 0.6, 10
	for i, color in bands do
		local r = outer - (i - 0.5) * width
		local len = 2 * r * math.sin(math.pi / segments / 2) + 0.08
		for s = 0, segments - 1 do
			local a = (s + 0.5) / segments * math.pi
			local seg = cf * CFrame.Angles(0, 0, a) * CFrame.new(r, 0, 0) * CFrame.Angles(0, 0, math.pi / 2)
			LowPoly.part(props(color, parent), { Size = Vector3.new(len, width, 0.1), CFrame = seg })
		end
	end
end

-- Temas -----------------------------------------------------------------------------------

function Themes.dreamcore(ctx: RoomContext)
	local p, half = ctx.parent, ctx.half
	local pink = Color3.fromRGB(240, 120, 165)

	local sky, aspect = paint(ctx.window, { Color3.fromRGB(255, 196, 222), Color3.fromRGB(196, 226, 255) })
	guiCloud(sky, 0.3, 0.35, 0.35, aspect)
	guiCloud(sky, 0.72, 0.62, 0.28, aspect)

	local bed = ctx.beds[1]
	teddy(bed * CFrame.new(-1.1, 2.45, -1.5), Color3.fromRGB(214, 168, 150), p)
	local top = Furniture.nightstand(bed * CFrame.new(3.45, 0, -1.1), Color3.fromRGB(255, 226, 236), p)
	Furniture.lamp(top, Color3.fromRGB(255, 190, 215), p)

	-- Nubes que flotan dentro del cuarto, sin hilos
	cloud3D(ctx.facing(-4, 9.2, -8, 1, 0.3), 1, p, 10)
	cloud3D(ctx.facing(0.5, 9.8, 5.5, -0.4, 1), 0.85, p, 20)
	cloud3D(ctx.facing(-6.5, 8.4, 10, 1, -0.2), 0.7, p, 30)

	-- Margaritas creciendo de la alfombra, junto a la ventana
	for i, uv in { { -7.5, 13.2 }, { -5.8, 12.5 }, { -2.4, 13.4 }, { -0.9, 12.7 }, { 2.2, 13.3 }, { 6.5, 12.8 } } do
		daisy(ctx.at(uv[1], 0, uv[2]), (i % 3 - 1) * 15, p)
	end

	-- La frase en la pared divisoria, entre dos corazones
	local wall = -half.Y + 0.08
	local plate = LowPoly.part(props(WHITE, p, { Transparency = 1 }), { Size = Vector3.new(9, 1.4, 0.05), CFrame = ctx.facing(-1, 6.8, wall, 0, 1) })
	Furniture.sign(plate, Enum.NormalId.Front, Story.dreamcoreWall, 40, Color3.fromRGB(200, 90, 140), Enum.Font.PatrickHand).TextScaled = true
	for _, u in { -6.6, 4.6 } do
		LowPoly.prism(LowPoly.heartPoints(1.4), 0, ctx.facing(u, 6.8, wall, 0, 1), props(pink, p))
	end
end

function Themes.aero(ctx: RoomContext)
	local p, half = ctx.parent, ctx.half
	hillScene(ctx.window)

	-- Burbujas de vidrio flotando
	for _, b in {
		{ -6, 5.5, -4.8, 1.6 }, { -2, 7.5, 2, 2.2 }, { -7, 8.5, 6, 1.2 }, { 0, 4.2, 8, 1 },
		{ -3.5, 9.6, -8, 1.8 }, { 1.5, 6.5, -6, 1.3 }, { -8, 3.6, 10, 0.9 },
	} do
		bubble(ctx.at(b[1], b[2], b[3]), b[4], p)
	end

	-- Escritorio con un monitor viejo, contra la pared divisoria
	local desk = ctx.facing(-5, 0, -half.Y + 1.4, 0, 1)
	local white = props(Color3.fromRGB(236, 242, 246), p, { CanCollide = true })
	LowPoly.bevelBox(desk * CFrame.new(0, 2.8, 0), Vector3.new(5, 0.3, 2.4), 0.1, white)
	for _, x in { -2.2, 2.2 } do
		for _, z in { -0.9, 0.9 } do
			LowPoly.part(white, { Size = Vector3.new(0.25, 2.65, 0.25), CFrame = desk * CFrame.new(x, 1.325, z) })
		end
	end
	LowPoly.bevelBox(desk * CFrame.new(0, 4.15, 0.3), Vector3.new(2.8, 2.4, 2.2), 0.35, props(Color3.fromRGB(220, 226, 232), p))
	local screen = LowPoly.part(props(WHITE, p), { Size = Vector3.new(2.2, 1.7, 0.05), CFrame = desk * CFrame.new(0, 4.25, -0.82) })
	local sky = hillScene(screen)
	guiText(sky, Story.aeroScreen, Enum.Font.SourceSansItalic, WHITE).ZIndex = 4
	local taskbar = Instance.new("Frame")
	taskbar.Size, taskbar.Position = UDim2.fromScale(1, 0.1), UDim2.fromScale(0, 0.9)
	taskbar.BackgroundColor3, taskbar.BorderSizePixel, taskbar.ZIndex = Color3.fromRGB(40, 90, 220), 0, 5
	taskbar.Parent = sky
	LowPoly.part(props(Color3.fromRGB(230, 232, 236), p), { Size = Vector3.new(2.2, 0.12, 0.7), CFrame = desk * CFrame.new(0, 3.01, -0.6) }) -- teclado
	Furniture.chair(ctx.facing(-5, 0, -half.Y + 3.8, 0, -1), Color3.fromRGB(150, 220, 230), p)

	-- Pecera entre las dos primeras camas
	if #ctx.beds >= 2 then
		local top = Furniture.nightstand(ctx.beds[1]:Lerp(ctx.beds[2], 0.5) * CFrame.new(0, 0, -1.1), Color3.fromRGB(210, 245, 235), p)
		local glass = props(Color3.fromRGB(200, 240, 255), p, { Material = Enum.Material.Glass, Transparency = 0.55 })
		LowPoly.blob(top * CFrame.new(0, 0.7, 0), Vector3.new(1.6, 1.4, 1.6), glass, { seed = 3 })
		LowPoly.blob(top * CFrame.new(0, 0.5, 0), Vector3.new(1.35, 0.9, 1.35), props(Color3.fromRGB(90, 190, 230), p, { Transparency = 0.45 }), { seed = 4 })
		LowPoly.blob(top * CFrame.new(0.05, 0.62, 0), Vector3.new(0.5, 0.32, 0.18), props(Color3.fromRGB(255, 140, 50), p), { detail = "octa" })
	end

	Furniture.plant(ctx.facing(-8.3, 0, half.Y - 1.3, 1, -1), Color3.fromRGB(240, 250, 255), Color3.fromRGB(90, 200, 120), p)
end

function Themes.vaporwave(ctx: RoomContext)
	local p, half = ctx.parent, ctx.half

	-- Atardecer: sol con franjas y una rejilla de neón en el suelo
	local sky, aspect = paint(ctx.window, { Color3.fromRGB(60, 20, 110), Color3.fromRGB(255, 90, 170), Color3.fromRGB(255, 180, 110) })
	local sun = ellipse(sky, 0.5, 0.52, 0.5 / aspect, 0.5, Color3.new(1, 1, 1))
	local sunGradient = Instance.new("UIGradient")
	sunGradient.Color = ColorSequence.new(Color3.fromRGB(255, 240, 120), Color3.fromRGB(255, 80, 160))
	sunGradient.Rotation = 90
	sunGradient.Parent = sun
	for i, y in { 0.6, 0.66, 0.71 } do
		local stripe = Instance.new("Frame")
		stripe.AnchorPoint = Vector2.new(0.5, 0.5)
		stripe.Position, stripe.Size = UDim2.fromScale(0.5, y), UDim2.fromScale(0.6 / aspect, 0.012 * i + 0.01)
		stripe.BackgroundColor3, stripe.BorderSizePixel = Color3.fromRGB(255, 120, 150), 0
		stripe.Parent = sky
	end
	local ground = Instance.new("Frame")
	ground.Position, ground.Size = UDim2.fromScale(0, 0.74), UDim2.fromScale(1, 0.26)
	ground.BackgroundColor3, ground.BorderSizePixel = Color3.fromRGB(30, 10, 60), 0
	ground.Parent = sky
	for i = 0, 3 do
		local line = Instance.new("Frame")
		line.Position, line.Size = UDim2.fromScale(0, i / 4), UDim2.new(1, 0, 0, 2)
		line.BackgroundColor3, line.BorderSizePixel = Color3.fromRGB(90, 240, 255), 0
		line.Parent = ground
	end
	for i = 1, 9 do
		local line = Instance.new("Frame")
		line.Position, line.Size = UDim2.fromScale(i / 10, 0), UDim2.new(0, 2, 1, 0)
		line.BackgroundColor3, line.BorderSizePixel = Color3.fromRGB(90, 240, 255), 0
		line.Parent = ground
	end

	-- Piso de ajedrez rosa y celeste encima de la alfombra
	local nu, nv = 8, 12
	local tu, tv = half.X * 2 / nu, half.Y * 2 / nv
	for i = 0, nu - 1 do
		for j = 0, nv - 1 do
			local color = if (i + j) % 2 == 0 then Color3.fromRGB(255, 170, 220) else Color3.fromRGB(120, 220, 230)
			LowPoly.part(props(color, p, { Reflectance = 0.12 }), {
				Size = Vector3.new(tu, 0.05, tv),
				CFrame = ctx.facing(-half.X + (i + 0.5) * tu, 0.025, -half.Y + (j + 0.5) * tv, 0, 1),
			})
		end
	end

	-- Busto de mármol sobre una columna hexagonal
	local marble = props(Color3.fromRGB(238, 234, 242), p, { Material = Enum.Material.Marble })
	local base = ctx.facing(-7.6, 0, -half.Y + 2.2, 1, 1)
	LowPoly.bevelBox(base * CFrame.new(0, 0.15, 0), Vector3.new(2, 0.3, 2), 0.1, props(marble.Color, p, { Material = Enum.Material.Marble, CanCollide = true }))
	LowPoly.frustum(base * CFrame.new(0, 1.9, 0), 6, 0.75, 0.75, 3.2, marble, true)
	LowPoly.bevelBox(base * CFrame.new(0, 3.65, 0), Vector3.new(2, 0.3, 2), 0.1, marble)
	LowPoly.blob(base * CFrame.new(0, 4.3, 0), Vector3.new(2.4, 1, 1.3), marble, { jitter = 0.05, seed = 41 })
	LowPoly.frustum(base * CFrame.new(0, 4.95, 0), 6, 0.35, 0.3, 0.6, marble)
	LowPoly.blob(base * CFrame.new(0, 5.75, 0), Vector3.new(1.1, 1.35, 1.2), marble, { jitter = 0.12, seed = 42 })
	LowPoly.blob(base * CFrame.new(0, 5.7, -0.6), Vector3.new(0.2, 0.35, 0.3), marble, { detail = "octa" }) -- nariz

	-- Palmera en maceta: tronco de bloques que se inclina y hojas de dos triángulos
	local palm = ctx.facing(-6.3, 0, half.Y - 3.4, 1, -1)
	LowPoly.frustum(palm * CFrame.new(0, 0.6, 0), 6, 0.8, 1, 1.2, props(Color3.fromRGB(255, 160, 190), p), true)
	local trunk = props(Color3.fromRGB(196, 156, 124), p, { Material = Enum.Material.Wood })
	local seg = palm * CFrame.new(0, 1.2, 0)
	for i = 1, 6 do
		seg = seg * CFrame.Angles(0, 0, math.rad(-5)) * CFrame.new(0, 0.5, 0)
		local w = 0.55 - i * 0.04
		LowPoly.part(trunk, { Size = Vector3.new(w, 1.05, w), CFrame = seg * CFrame.Angles(0, math.rad(i * 30), 0) })
		seg = seg * CFrame.new(0, 0.5, 0)
	end
	local crown = seg.Position
	local leaf = props(Color3.fromRGB(90, 220, 170), p)
	for i = 1, 7 do
		local a = i / 7 * 2 * math.pi
		local dir = Vector3.new(math.cos(a), 0, math.sin(a))
		local side = dir:Cross(Vector3.yAxis) * 0.45
		local mid = crown + dir * 1.6 + Vector3.yAxis * 0.5
		local tip = crown + dir * 3.1 - Vector3.yAxis * 0.7
		LowPoly.triangle(crown, mid + side, mid - side, leaf)
		LowPoly.triangle(mid + side, tip, mid - side, leaf)
	end

	-- Letrero de neón en la pared divisoria
	local plate = LowPoly.part(props(Color3.fromRGB(40, 20, 60), p), { Size = Vector3.new(7.5, 1.8, 0.15), CFrame = ctx.facing(-1.5, 7.6, -half.Y + 0.1, 0, 1) })
	local label = Furniture.sign(plate, Enum.NormalId.Front, Story.vaporSign, 40, Color3.fromRGB(255, 120, 220), Enum.Font.Arcade)
	label.TextScaled = true
	local neon = label.Parent :: SurfaceGui
	neon.LightInfluence = 0 -- que brille aunque el cuarto esté oscuro
	LowPoly.part(props(Color3.fromRGB(90, 240, 255), p, { Material = Enum.Material.Neon }), { Size = Vector3.new(6.8, 0.12, 0.12), CFrame = plate.CFrame * CFrame.new(0, -1.1, -0.1) })
end

function Themes.kidcore(ctx: RoomContext)
	local p, half = ctx.parent, ctx.half

	local sky, aspect = paint(ctx.window, { Color3.fromRGB(120, 175, 255), Color3.fromRGB(210, 235, 255) })
	guiCloud(sky, 0.3, 0.62, 0.3, aspect)
	guiCloud(sky, 0.78, 0.75, 0.24, aspect)
	local question = guiText(sky, Story.kidcoreWindow, Enum.Font.Arial, WHITE)
	question.TextStrokeTransparency = 0.6

	-- Estrellas de papel colgando del techo
	local colors = { Color3.fromRGB(255, 220, 70), Color3.fromRGB(255, 110, 110), Color3.fromRGB(110, 170, 255), Color3.fromRGB(130, 220, 120) }
	for i, s in { { -6, 8.6, -9 }, { -2.5, 9.4, -3.5 }, { -6.5, 9, 4.5 }, { -1.5, 9.6, 10 }, { 0.5, 8.4, -11.5 } } do
		local cf = ctx.facing(s[1], s[2], s[3], math.cos(i), math.sin(i))
		LowPoly.prism(LowPoly.starPoints(5, 0.8, 0.36), 0, cf, props(colors[i % #colors + 1], p))
		local stringTop = ctx.height
		local len = stringTop - (s[2] + 0.8)
		LowPoly.part(props(WHITE, p), { Size = Vector3.new(0.04, len, 0.04), CFrame = CFrame.new(ctx.at(s[1], s[2] + 0.8 + len / 2, s[3])) })
	end

	-- Cubos de juguete: S y O en el suelo, L encima
	local letters = Story.kidcoreBlocks
	for i, b in { { -7.6, 0.8, -8, Color3.fromRGB(255, 90, 90) }, { -5.8, 0.8, -8.3, Color3.fromRGB(255, 210, 60) }, { -6.7, 2.4, -8.15, Color3.fromRGB(80, 150, 255) } } do
		local cube = LowPoly.bevelBox(ctx.facing(b[1], b[2], b[3], 0.3, 1), Vector3.one * 1.6, 0.2, props(b[4], p, { CanCollide = true }))
		Furniture.sign(cube, Enum.NormalId.Front, letters[i] or "", 48, WHITE, Enum.Font.LuckiestGuy)
	end

	rainbow(ctx.facing(-2.5, 1.2, -half.Y + 0.12, 0, 1), 6.6, p)
	duck(ctx.facing(-4.5, 0, 5, 1, -0.5), p)

	-- Una puerta en el techo. No lleva a ningún lado (o sí).
	local door = ctx.facing(-5.5, ctx.height - 0.05, -0.5, 0, 1)
	LowPoly.part(props(WHITE, p), { Size = Vector3.new(3.6, 0.1, 6.4), CFrame = door })
	LowPoly.part(props(Color3.fromRGB(240, 120, 140), p), { Size = Vector3.new(3, 0.1, 5.8), CFrame = door * CFrame.new(0, -0.06, 0) })
	LowPoly.blob(door * CFrame.new(1.1, -0.25, -1.5), Vector3.one * 0.3, props(Color3.fromRGB(250, 220, 120), p, { Material = Enum.Material.Metal }), { detail = "octa" })
end

-- Pasillo: ajedrez blanco y negro, nubes pintadas en las paredes, una silla mirando la pared
-- del fondo y dos plantas junto a la salida que no es una salida.
function Themes.hall(ctx: HallContext)
	local p = ctx.parent
	local tile = 4
	for i = 0, ctx.halfWidth * 2 / tile - 1 do
		for j = 0, ctx.halfLength * 2 / tile - 1 do
			local color = if (i + j) % 2 == 0 then Color3.fromRGB(240, 236, 226) else Color3.fromRGB(44, 40, 48)
			LowPoly.part(props(color, p, { Reflectance = 0.08, CanCollide = true }), {
				Name = "HallTile",
				Size = Vector3.new(tile, 0.1, tile),
				CFrame = CFrame.new(-ctx.halfWidth + (i + 0.5) * tile, 0.05, -ctx.halfLength + (j + 0.5) * tile),
			})
		end
	end

	for _, sx in { -1, 1 } do
		for _, z in { -24, -7.5, 7.5, 24 } do
			local pos = Vector3.new(sx * (ctx.wallX - 0.06), 7.8, z)
			LowPoly.prism(LowPoly.cloudPoints(4.6, 2.2), 0, CFrame.lookAt(pos, Vector3.new(0, 7.8, z)), props(WHITE, p))
		end
	end

	local farWall = -ctx.halfLength
	Furniture.chair(CFrame.lookAt(Vector3.new(-5, 0.1, farWall + 3.5), Vector3.new(-5, 0.1, farWall - 10)), Color3.fromRGB(232, 206, 180), p)
	for _, sx in { -1, 1 } do
		Furniture.plant(CFrame.new(sx * 6.2, 0.1, ctx.halfLength - 2.2), Color3.fromRGB(255, 196, 214), Color3.fromRGB(110, 190, 120), p)
	end
end

return Themes
