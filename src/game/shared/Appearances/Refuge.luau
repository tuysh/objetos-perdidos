-- El campamento (refugio): suelo, fogata, troncos, tiendas de campaña, las tres estaciones
-- (tienda, tablero del mapa, contenedor de venta), la mesa de Sol (nota, álbum, bote,
-- teléfono, platos), el reloj y las partes que se compran (docs/diseno-loop.md, sección 8):
-- postes rotos → Cerca → Puerta → Luces fluorescentes → Paredes amarillas, Alarma y Refuerzo.
--
-- Solo modelos: los prompts, etiquetas, niveles y parpadeos están en server/World.luau.
-- Cada función recibe un CFrame en el SUELO; su LookVector es el frente (hacia el jugador).
-- Las estaciones devuelven una Part invisible del tamaño del puesto, para el prompt y la etiqueta.
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local LowPoly = require(ReplicatedStorage.Common.LowPoly)
local Theme = require(ReplicatedStorage.Common.Theme)
local Copy = require(ReplicatedStorage.Shared.Story.WorldCopy).refuge
local Items = require(script.Parent.Items)

local RefugeLook = {}

local WOOD = Color3.fromRGB(196, 150, 116)
local DARK_WOOD = Color3.fromRGB(150, 108, 84)
local CREAM = Color3.fromRGB(252, 246, 236)
local PINK = Color3.fromRGB(255, 170, 200)
local MINT = Color3.fromRGB(170, 230, 210)
local LAVENDER = Color3.fromRGB(206, 196, 240)
local BUTTER = Color3.fromRGB(255, 222, 130)
local INK = Color3.fromRGB(60, 44, 56)

local function props(color: Color3, parent: Instance, material: Enum.Material?, solid: boolean?)
	return { Color = color, Material = material or Enum.Material.SmoothPlastic, CanCollide = solid == true, Parent = parent }
end

local function box(size: Vector3, cf: CFrame, p): Part
	return LowPoly.part(p, { Size = size, CFrame = cf })
end

-- Part invisible que envuelve un puesto (prompt + etiqueta flotante).
local function anchor(name: string, size: Vector3, cf: CFrame, parent: Instance): Part
	return LowPoly.part({ Name = name, Transparency = 1, Parent = parent }, { Size = size, CFrame = cf * CFrame.new(0, size.Y / 2, 0) })
end

local function signText(target: BasePart, text: string, color: Color3, font: Font): TextLabel
	local gui = Instance.new("SurfaceGui")
	gui.Face = Enum.NormalId.Front
	gui.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
	gui.PixelsPerStud = 40
	gui.LightInfluence = 0.4
	gui.Parent = target
	local label = Instance.new("TextLabel")
	label.Size = UDim2.fromScale(1, 1)
	label.BackgroundTransparency = 1
	label.Text = text
	label.TextColor3 = color
	label.TextScaled = true
	label.FontFace = font
	label.Parent = gui
	return label
end

-- Suelo y alrededores ----------------------------------------------------------------------

-- Tarima de 12 lados (el antiguo disco), apenas sobre el terreno.
function RefugeLook.floor(center: Vector3, radius: number, parent: Instance)
	LowPoly.frustum(CFrame.new(center + Vector3.new(0, 0.2, 0)), 12, radius, radius, 0.4, props(Color3.fromRGB(226, 206, 178), parent, Enum.Material.WoodPlanks, true), true)
end

-- Tapete hexagonal con una estrella: marca dónde aparece la gente.
function RefugeLook.rug(cf: CFrame, radius: number, parent: Instance)
	local hex = {}
	for i = 0, 5 do
		local a = i / 6 * 2 * math.pi
		table.insert(hex, Vector2.new(math.cos(a), math.sin(a)) * radius)
	end
	local up = cf * CFrame.new(0, 0.45, 0) * CFrame.Angles(math.rad(-90), 0, 0)
	LowPoly.prism(hex, 0, up, props(PINK, parent, Enum.Material.Fabric))
	LowPoly.prism(LowPoly.starPoints(5, radius * 0.55, radius * 0.24), 0, up * CFrame.new(0, 0, 0.05), props(CREAM, parent, Enum.Material.Fabric))
end

-- Fogata: piedras, leña en tipi y tres llamas de neón. Devuelve su luz (World la hace titilar).
function RefugeLook.campfire(cf: CFrame, parent: Instance): PointLight
	local stone = props(Color3.fromRGB(196, 186, 206), parent, Enum.Material.Slate)
	for i = 0, 7 do
		local a = i / 8 * 2 * math.pi
		LowPoly.blob(cf * CFrame.new(math.cos(a) * 1.7, 0.25, math.sin(a) * 1.7) * CFrame.Angles(0, -a, 0), Vector3.new(0.9, 0.55, 0.7), stone, { detail = "octa", jitter = 0.2, seed = i })
	end
	for i = 0, 2 do
		local a = i / 3 * 2 * math.pi
		local log = cf * CFrame.Angles(0, a, 0) * CFrame.new(0.6, 1.2, 0) * CFrame.Angles(0, 0, math.rad(55))
		LowPoly.frustum(log, 5, 0.22, 0.18, 2.4, props(DARK_WOOD, parent, Enum.Material.Wood), true)
	end
	for i, f in {
		{ 0.75, 2.4, Color3.fromRGB(255, 150, 90) },
		{ 0.5, 1.8, Color3.fromRGB(255, 120, 170) },
		{ 0.32, 1.3, Color3.fromRGB(255, 236, 140) },
	} do
		local flame = cf * CFrame.new(0, 0.45 + f[2] / 2, 0) * CFrame.Angles(0, i * 0.7, 0)
		LowPoly.frustum(flame, 5, f[1], 0, f[2], props(f[3], parent, Enum.Material.Neon))
	end
	local core = LowPoly.part({ Name = "FireLight", Transparency = 1, Parent = parent }, { Size = Vector3.one, CFrame = cf * CFrame.new(0, 1.6, 0) })
	local light = Instance.new("PointLight")
	light.Color, light.Range, light.Brightness = Color3.fromRGB(255, 176, 130), 24, 1.6
	light.Parent = core
	local sparks = Instance.new("ParticleEmitter")
	sparks.Color = ColorSequence.new(Color3.fromRGB(255, 190, 140), Color3.fromRGB(255, 130, 190))
	sparks.LightEmission = 1
	sparks.Size = NumberSequence.new(0.18, 0)
	sparks.Lifetime = NumberRange.new(1, 1.8)
	sparks.Rate = 6
	sparks.Speed = NumberRange.new(2, 4)
	sparks.SpreadAngle = Vector2.new(15, 15)
	sparks.Parent = core
	return light
end

-- Tronco para sentarse (eje a lo largo de X local).
function RefugeLook.log(cf: CFrame, length: number, parent: Instance)
	local lying = cf * CFrame.new(0, 0.55, 0) * CFrame.Angles(0, 0, math.rad(90))
	LowPoly.frustum(lying, 6, 0.55, 0.5, length, props(WOOD, parent, Enum.Material.Wood, true), true)
	local ring = {}
	for i = 0, 5 do
		local a = i / 6 * 2 * math.pi
		table.insert(ring, Vector2.new(math.cos(a), math.sin(a)) * 0.4)
	end
	for _, sx in { -1, 1 } do
		LowPoly.prism(ring, 0, cf * CFrame.new(sx * (length / 2 + 0.05), 0.55, 0) * CFrame.Angles(0, math.rad(90), 0), props(Color3.fromRGB(240, 210, 170), parent, Enum.Material.Wood))
	end
end

-- Tienda de campaña: un prisma triangular con la entrada abierta y un banderín.
function RefugeLook.tent(cf: CFrame, color: Color3, parent: Instance)
	local w, h, d = 2.6, 4, 3.2 -- medio ancho, alto, medio fondo
	local function v(x, y, z)
		return cf * Vector3.new(x, y, z)
	end
	local cloth = props(color, parent, Enum.Material.Fabric, true)
	local fl, fr, bl, br = v(-w, 0, -d), v(w, 0, -d), v(-w, 0, d), v(w, 0, d)
	local rf, rb = v(0, h, -d), v(0, h, d)
	LowPoly.triangle(fl, rf, rb, cloth)
	LowPoly.triangle(fl, rb, bl, cloth)
	LowPoly.triangle(fr, rf, rb, cloth)
	LowPoly.triangle(fr, rb, br, cloth)
	LowPoly.triangle(bl, br, rb, cloth)
	-- Entrada: interior oscuro y dos solapas recogidas hacia afuera
	LowPoly.triangle(v(-0.9, 0, -d + 0.1), v(0.9, 0, -d + 0.1), v(0, h * 0.8, -d + 0.1), props(INK, parent))
	local flap = props(color:Lerp(Color3.new(1, 1, 1), 0.35), parent, Enum.Material.Fabric)
	LowPoly.triangle(fl, rf, v(-1, 0, -d - 0.5), flap)
	LowPoly.triangle(fr, rf, v(1, 0, -d - 0.5), flap)
	-- Banderín
	box(Vector3.new(0.1, 1.4, 0.1), cf * CFrame.new(0, h + 0.6, -d), props(DARK_WOOD, parent))
	LowPoly.triangle(v(0, h + 1.25, -d), v(0, h + 0.75, -d), v(0.9, h + 1, -d), props(PINK, parent))
end

-- Estaciones -------------------------------------------------------------------------------

-- Puesto de mercado con toldo a rayas rosa y blanco, mostrador menta y cosas a la venta.
function RefugeLook.shop(cf: CFrame, parent: Instance): BasePart
	LowPoly.bevelBox(cf * CFrame.new(0, 1.6, 0), Vector3.new(10, 3.2, 2.6), 0.35, props(MINT, parent, nil, true))
	LowPoly.bevelBox(cf * CFrame.new(0, 3.35, 0), Vector3.new(10.6, 0.3, 3), 0.1, props(CREAM, parent, Enum.Material.Wood, true))
	for _, x in { -3, 0, 3 } do -- estrellitas en el frente del mostrador
		LowPoly.prism(LowPoly.starPoints(5, 0.55, 0.24), 0, cf * CFrame.new(x, 1.8, -1.32), props(BUTTER, parent))
	end
	for _, x in { -5.15, 5.15 } do
		for _, z in { -1.25, 1.25 } do
			box(Vector3.new(0.35, 7.2, 0.35), cf * CFrame.new(x, 3.6, z), props(CREAM, parent, Enum.Material.Wood, true))
		end
	end

	-- Toldo: franjas inclinadas hacia el frente, con un borde de picos que alterna colores
	local stripes = 8
	for i = 0, stripes - 1 do
		local color = if i % 2 == 0 then PINK else CREAM
		local s = cf * CFrame.new(-5.6 + 0.7 + i * 1.4, 7.1, -0.3) * CFrame.Angles(math.rad(-14), 0, 0)
		box(Vector3.new(1.4, 0.15, 4), s, props(color, parent, Enum.Material.Fabric))
		LowPoly.triangle(s * Vector3.new(-0.7, 0, -2), s * Vector3.new(0.7, 0, -2), s * Vector3.new(0, -0.7, -2), props(color, parent, Enum.Material.Fabric))
	end

	local sign = box(Vector3.new(5, 1.3, 0.15), cf * CFrame.new(0, 8.2, 0.9), props(CREAM, parent, Enum.Material.Wood))
	signText(sign, Copy.shopSign, Color3.fromRGB(230, 90, 140), Theme.font.title)
	local small = box(Vector3.new(3, 0.5, 0.06), cf * CFrame.new(0, 2.75, -1.33), props(CREAM, parent))
	signText(small, Copy.shopSignSmall, INK, Theme.font.hand)

	-- Mercancía sobre el mostrador
	for i, id in { "Gema", "Reliquia", "Moneda", "Lata", "Cuchara" } do
		Items.build(id, cf * CFrame.new(-4 + (i - 1) * 2, 3.5, -0.2) * CFrame.Angles(0, i * 0.8, 0), 1.2, parent)
	end
	LowPoly.blob(cf * CFrame.new(4.4, 3.75, 0.6), Vector3.new(0.6, 0.5, 0.6), props(Color3.fromRGB(246, 206, 110), parent, Enum.Material.Metal), { detail = "octa" }) -- timbre

	return anchor("Shop", Vector3.new(11.5, 9, 3.5), cf, parent)
end

-- Tablero de corcho bajo un tejadito, con un mapa dibujado, chinchetas e hilo rojo.
function RefugeLook.mapBoard(cf: CFrame, parent: Instance): BasePart
	local wood = props(WOOD, parent, Enum.Material.Wood, true)
	for _, x in { -4.7, 4.7 } do
		LowPoly.bevelBox(cf * CFrame.new(x, 4, 0), Vector3.new(0.45, 8, 0.45), 0.1, wood)
	end
	LowPoly.bevelBox(cf * CFrame.new(0, 4.6, 0), Vector3.new(9.8, 6, 0.4), 0.3, wood)
	box(Vector3.new(9, 5.2, 0.1), cf * CFrame.new(0, 4.6, -0.22), props(Color3.fromRGB(214, 172, 124), parent, Enum.Material.Cardboard))
	for _, sx in { -1, 1 } do -- tejadito
		box(Vector3.new(5.8, 0.25, 1.4), cf * CFrame.new(sx * 2.6, 8.6, 0) * CFrame.Angles(0, 0, sx * math.rad(-20)), props(PINK, parent))
	end

	-- El mapa: papel crema con el refugio, caminos y equis
	local paper = box(Vector3.new(6, 3.9, 0.04), cf * CFrame.new(-0.7, 4.6, -0.29) * CFrame.Angles(0, 0, math.rad(2)), props(CREAM, parent))
	local gui = Instance.new("SurfaceGui")
	gui.Face = Enum.NormalId.Front
	gui.CanvasSize = Vector2.new(300, 195)
	gui.LightInfluence = 0.5
	gui.Parent = paper
	local function mark(text: string, x: number, y: number, size: number, color: Color3, rotation: number?)
		local l = Instance.new("TextLabel")
		l.AnchorPoint = Vector2.new(0.5, 0.5)
		l.Position, l.Size = UDim2.fromScale(x, y), UDim2.fromOffset(size * 10, size)
		l.BackgroundTransparency = 1
		l.Text, l.TextSize, l.TextColor3 = text, size, color
		l.Font = Enum.Font.PermanentMarker
		l.Rotation = rotation or 0
		l.Parent = gui
	end
	local camp = Instance.new("Frame")
	camp.AnchorPoint = Vector2.new(0.5, 0.5)
	camp.Position, camp.Size = UDim2.fromScale(0.5, 0.55), UDim2.fromOffset(34, 34)
	camp.BackgroundTransparency = 1
	Instance.new("UICorner", camp).CornerRadius = UDim.new(0.5, 0)
	local stroke = Instance.new("UIStroke")
	stroke.Color, stroke.Thickness = Color3.fromRGB(230, 90, 140), 3
	stroke.Parent = camp
	camp.Parent = gui
	mark(Copy.mapHere, 0.5, 0.75, 16, Color3.fromRGB(230, 90, 140))
	for _, x in { { 0.18, 0.3 }, { 0.8, 0.28 }, { 0.3, 0.82 }, { 0.84, 0.74 } } do
		mark("X", x[1], x[2], 22, Color3.fromRGB(200, 60, 70))
	end
	mark("- - - - -", 0.33, 0.42, 14, INK, -25)
	mark("- - - - -", 0.67, 0.4, 14, INK, 20)
	mark(Copy.mapUnknown, 0.82, 0.1, 18, INK, 8)
	-- la casa lejana en la esquina, dibujada (el símbolo ⌂ no está en las fuentes de consola)
	for _, piece in { { 15, 15, -4, 45 }, { 18, 12, 5, 0 } } do
		local f = Instance.new("Frame")
		f.AnchorPoint = Vector2.new(0.5, 0.5)
		f.Position, f.Size = UDim2.new(0.92, 0, 0.12, piece[3]), UDim2.fromOffset(piece[1], piece[2])
		f.Rotation, f.BackgroundColor3, f.BorderSizePixel = piece[4], INK, 0
		f.Parent = gui
	end

	-- Chinchetas en las esquinas del papel e hilo rojo entre dos de ellas
	local pins = {}
	for i, p in { { -3.5, 6.3 }, { 2.1, 6.4 }, { -3.4, 2.9 }, { 2.2, 2.8 } } do
		local pos = cf * CFrame.new(p[1], p[2], -0.38)
		LowPoly.blob(pos, Vector3.one * 0.3, props(if i % 2 == 0 then Color3.fromRGB(110, 170, 255) else Color3.fromRGB(240, 80, 100), parent), { detail = "octa" })
		pins[i] = pos.Position
	end
	local function thread(a: Vector3, b: Vector3)
		box(Vector3.new(0.04, 0.04, (b - a).Magnitude), CFrame.lookAt((a + b) / 2, b), props(Color3.fromRGB(220, 40, 60), parent))
	end
	thread(pins[1], pins[4])
	thread(pins[2], pins[3])
	-- Dos notitas al lado
	box(Vector3.new(1.4, 1.4, 0.04), cf * CFrame.new(3.5, 5.6, -0.29) * CFrame.Angles(0, 0, math.rad(-6)), props(Color3.fromRGB(255, 214, 230), parent))
	box(Vector3.new(1.4, 1.2, 0.04), cf * CFrame.new(3.4, 3.7, -0.29) * CFrame.Angles(0, 0, math.rad(5)), props(Color3.fromRGB(200, 230, 255), parent))

	return anchor("MapBoard", Vector3.new(10.5, 9, 1.6), cf, parent)
end

-- Caja amarilla de OBJETOS PERDIDOS con ranura en la tapa, banderita y cosas al lado.
function RefugeLook.sellBin(cf: CFrame, parent: Instance): BasePart
	LowPoly.bevelBox(cf * CFrame.new(0, 1.5, 0), Vector3.new(4.4, 3, 3.6), 0.4, props(BUTTER, parent, nil, true))
	local lid = cf * CFrame.new(0, 3.2, 0) * CFrame.Angles(math.rad(-8), 0, 0)
	LowPoly.bevelBox(lid, Vector3.new(4.7, 0.3, 3.9), 0.1, props(LAVENDER, parent, nil, true))
	box(Vector3.new(2.4, 0.1, 0.5), lid * CFrame.new(0, 0.16, -0.3), props(INK, parent))
	local plate = box(Vector3.new(3.4, 1.2, 0.1), cf * CFrame.new(0, 1.95, -1.84), props(CREAM, parent))
	signText(plate, Copy.sellSign, Color3.fromRGB(230, 90, 140), Theme.font.title)
	LowPoly.prism(LowPoly.heartPoints(0.6), 0, cf * CFrame.new(0, 0.85, -1.83), props(PINK, parent))

	-- Banderita "se compran"
	box(Vector3.new(0.18, 4.8, 0.18), cf * CFrame.new(2.6, 2.4, -0.8), props(CREAM, parent, Enum.Material.Wood))
	local flag = box(Vector3.new(1.8, 0.8, 0.06), cf * CFrame.new(3.5, 4.3, -0.8), props(PINK, parent))
	signText(flag, Copy.sellFlag, CREAM, Theme.font.hand)

	-- Cosas que alguien dejó al lado, sin vender
	Items.build("Lata", cf * CFrame.new(-2.9, 0, -1.2), 1.3, parent)
	Items.build("Caja", cf * CFrame.new(-2.7, 0, 0.6) * CFrame.Angles(0, 0.6, 0), 1.2, parent)

	return anchor("SellBin", Vector3.new(5, 4, 4.2), cf, parent)
end

-- Estructura por nivel ---------------------------------------------------------------------
-- Para los tramos del anillo, `cf` es tangente: Z local a lo largo del anillo, X hacia el centro.
-- Para las entradas (Puerta), `cf` mira hacia el centro: X local a lo ancho del hueco.

-- Nivel 0: un poste roto, astillado arriba.
function RefugeLook.brokenPost(cf: CFrame, height: number, parent: Instance)
	local wood = props(Color3.fromRGB(150, 124, 104), parent, Enum.Material.Wood, true)
	LowPoly.frustum(cf * CFrame.new(0, height / 2, 0), 4, 0.32, 0.26, height, wood, true)
	LowPoly.frustum(cf * CFrame.new(0.08, height + 0.25, 0) * CFrame.Angles(0, 0, 0.3), 4, 0.24, 0, 0.6, wood)
end

-- Niveles 1-2: tramo de cerca de estacas blancas con punta, un poste y dos travesaños.
function RefugeLook.fence(cf: CFrame, length: number, parent: Instance)
	local white = props(CREAM, parent, Enum.Material.Wood, true)
	box(Vector3.new(0.5, 4, 0.5), cf * CFrame.new(0, 2, 0), props(PINK, parent, Enum.Material.Wood, true))
	for _, y in { 1.3, 2.7 } do
		box(Vector3.new(0.2, 0.35, length), cf * CFrame.new(0.3, y, 0), white)
	end
	for _, z in { -length * 0.375, -length * 0.125, length * 0.125, length * 0.375 } do
		box(Vector3.new(0.16, 2.8, 0.55), cf * CFrame.new(0.42, 1.4, z), white)
		box(Vector3.new(0.16, 0.39, 0.39), cf * CFrame.new(0.42, 2.8, z) * CFrame.Angles(math.rad(45), 0, 0), white) -- punta
	end
end

-- Paredes: tramo de pared de oficina con zócalo, moldura y cornisa. Con `window`, una ventana
-- al centro (la oficina amarilla "con ventanas"). `color` = papel tapiz (cosmético).
function RefugeLook.wall(cf: CFrame, length: number, height: number, parent: Instance, window: boolean?, color: Color3?)
	local paper = props(color or Color3.fromRGB(226, 214, 150), parent, Enum.Material.SmoothPlastic, true)
	if window and length > 3 then
		local w, bottom, top = 2.2, 3.6, 6.2
		box(Vector3.new(1, bottom, length), cf * CFrame.new(0, bottom / 2, 0), paper)
		box(Vector3.new(1, height - top, length), cf * CFrame.new(0, (top + height) / 2, 0), paper)
		local side = (length - w) / 2
		for _, sz in { -1, 1 } do
			box(Vector3.new(1, top - bottom, side), cf * CFrame.new(0, (bottom + top) / 2, sz * (w / 2 + side / 2)), paper)
		end
		local glass = props(Color3.fromRGB(190, 220, 245), parent, Enum.Material.Glass, true)
		glass.Transparency = 0.5
		box(Vector3.new(0.15, top - bottom, w), cf * CFrame.new(0, (bottom + top) / 2, 0), glass)
		box(Vector3.new(1.15, 0.2, w + 0.3), cf * CFrame.new(0, bottom, 0), props(CREAM, parent)) -- alféizar
		box(Vector3.new(1.15, 0.12, w), cf * CFrame.new(0, (bottom + top) / 2, 0), props(CREAM, parent)) -- travesaño
	else
		box(Vector3.new(1, height, length), cf * CFrame.new(0, height / 2, 0), paper)
	end
	box(Vector3.new(1.2, 0.6, length), cf * CFrame.new(0, 0.3, 0), props(CREAM, parent))
	box(Vector3.new(1.1, 0.25, length), cf * CFrame.new(0, 3.3, 0), props(Color3.fromRGB(200, 186, 120), parent))
	box(Vector3.new(1.2, 0.4, length), cf * CFrame.new(0, height - 0.2, 0), props(CREAM, parent))
end

-- Refuerzo: una cruz de metal clavada sobre el tramo (cerca o pared).
function RefugeLook.brace(cf: CFrame, length: number, height: number, parent: Instance)
	local metal = props(Color3.fromRGB(150, 146, 170), parent, Enum.Material.DiamondPlate, true)
	local diag = math.sqrt(length ^ 2 + height ^ 2)
	local a = math.atan2(height, length)
	for _, sgn in { -1, 1 } do
		box(Vector3.new(0.2, 0.35, diag * 0.95), cf * CFrame.new(0.65, height / 2, 0) * CFrame.Angles(sgn * a, 0, 0), metal)
	end
end

-- Puerta en una entrada del anillo. `kind`: "gate" (portón de estacas para la cerca) o
-- "door" (marco con puerta entreabierta: para las paredes, o solo, sin pared, si no hay nada).
function RefugeLook.entrance(cf: CFrame, width: number, kind: "gate" | "door", parent: Instance)
	local white = props(CREAM, parent, Enum.Material.Wood, true)
	if kind == "gate" then
		for _, sx in { -1, 1 } do
			box(Vector3.new(0.5, 4.4, 0.5), cf * CFrame.new(sx * width / 2, 2.2, 0), props(PINK, parent, Enum.Material.Wood, true))
			-- Hoja del portón, abierta hacia dentro como una bisagra
			local leaf = cf * CFrame.new(sx * width / 2, 0, 0) * CFrame.Angles(0, sx * math.rad(-35), 0) * CFrame.new(-sx * width / 4, 0, 0)
			for _, y in { 1.1, 2.5 } do
				box(Vector3.new(width / 2 - 0.2, 0.3, 0.16), leaf * CFrame.new(0, y, 0), white)
			end
			for k = -1, 1 do
				box(Vector3.new(0.4, 2.8, 0.14), leaf * CFrame.new(k * width / 7, 1.5, 0), white)
			end
		end
		return
	end
	local h = 7.4
	for _, sx in { -1, 1 } do
		box(Vector3.new(0.5, h, 0.6), cf * CFrame.new(sx * (width / 2 + 0.25), h / 2, 0), white)
	end
	box(Vector3.new(width + 1, 0.5, 0.6), cf * CFrame.new(0, h + 0.25, 0), white)
	local hinge = cf * CFrame.new(-width / 2, 0, 0) * CFrame.Angles(0, math.rad(55), 0)
	local door = box(Vector3.new(width, h - 0.2, 0.25), hinge * CFrame.new(width / 2, h / 2, 0), props(Color3.fromRGB(240, 200, 214), parent, Enum.Material.Wood, true))
	LowPoly.blob(door.CFrame * CFrame.new(width / 2 - 0.5, -0.2, -0.2), Vector3.one * 0.3, props(BUTTER, parent, Enum.Material.Metal), { detail = "octa" })
end

-- Alarma: una sirena rosa sobre un poste. Devuelve la sirena (World la hace destellar).
function RefugeLook.alarm(cf: CFrame, parent: Instance): BasePart
	local metal = props(Color3.fromRGB(110, 104, 130), parent, Enum.Material.Metal, true)
	box(Vector3.new(0.35, 7, 0.35), cf * CFrame.new(0, 3.5, 0), metal)
	box(Vector3.new(1.4, 0.8, 1), cf * CFrame.new(0, 7.2, 0), metal)
	local siren = LowPoly.part(props(Color3.fromRGB(255, 90, 120), parent, Enum.Material.Neon), {
		Name = "Siren",
		Size = Vector3.new(0.9, 0.9, 0.9),
		CFrame = cf * CFrame.new(0, 8, 0) * CFrame.Angles(math.rad(45), 0, math.rad(45)),
	})
	LowPoly.frustum(cf * CFrame.new(0, 7.9, 0), 6, 0.7, 0.15, 0.9, props(Color3.fromRGB(255, 140, 160), parent, Enum.Material.Glass))
	return siren
end

-- Restos de una parte rota: tablas tiradas donde estaba.
function RefugeLook.debris(cf: CFrame, parent: Instance)
	local wood = props(Color3.fromRGB(170, 140, 116), parent, Enum.Material.Wood)
	for i = 1, 3 do
		box(Vector3.new(0.3, 0.2, 2.2 + i * 0.4), cf * CFrame.new((i - 2) * 0.8, 0.1 + i * 0.05, 0) * CFrame.Angles(0, i * 0.9, math.rad(8 * i)), wood)
	end
end

-- Una parte robada tirada en el campo: un portón caído (Puerta) o una lámpara acostada (Luces).
function RefugeLook.stolenPart(kind: string, cf: CFrame, parent: Instance): BasePart
	if kind == "Luces" then
		local metal = props(Color3.fromRGB(110, 104, 130), parent, Enum.Material.Metal)
		box(Vector3.new(0.4, 0.4, 7), cf * CFrame.new(0, 0.3, 0), metal)
		box(Vector3.new(0.6, 0.25, 2.4), cf * CFrame.new(0, 0.45, 3.3), props(Color3.fromRGB(230, 240, 255), parent, Enum.Material.Neon))
	else
		local white = props(CREAM, parent, Enum.Material.Wood)
		for k = -2, 2 do
			box(Vector3.new(0.45, 0.16, 3), cf * CFrame.new(k * 0.7, 0.12, 0) * CFrame.Angles(0, 0, math.rad(3 * k)), white)
		end
		box(Vector3.new(3.6, 0.2, 0.35), cf * CFrame.new(0, 0.26, 0.8), white)
		box(Vector3.new(3.6, 0.2, 0.35), cf * CFrame.new(0, 0.26, -0.8), white)
	end
	return anchor("Stolen_" .. kind, Vector3.new(5, 3, 7), cf, parent)
end

-- Mesa de Sol: larga, con mantel. Devuelve los lugares donde World pone cada cosa y la
-- Part invisible de la mesa (prompts de entregar, álbum, donar).
export type SolTable = {
	anchor: BasePart,
	note: CFrame,
	album: CFrame,
	pot: CFrame,
	phone: CFrame,
	plates: { CFrame },
	switch: CFrame,
}
function RefugeLook.solTable(cf: CFrame, parent: Instance): SolTable
	local wood = props(WOOD, parent, Enum.Material.Wood, true)
	local top = 2.5
	LowPoly.bevelBox(cf * CFrame.new(0, top - 0.15, 0) * CFrame.Angles(0, math.pi / 2, 0), Vector3.new(3, 0.3, 6.4), 0.1, wood)
	for _, x in { -2.8, 2.8 } do
		for _, z in { -1.1, 1.1 } do
			box(Vector3.new(0.3, top - 0.3, 0.3), cf * CFrame.new(x, (top - 0.3) / 2, z), wood)
		end
	end
	-- Mantel a cuadros rosa y blanco (picnic de sueño)
	for i = 0, 5 do
		for j = 0, 2 do
			local c = if (i + j) % 2 == 0 then PINK else CREAM
			box(Vector3.new(1.05, 0.04, 0.98), cf * CFrame.new(-2.625 + i * 1.05, top + 0.02, -0.98 + j * 0.98), props(c, parent, Enum.Material.Fabric))
		end
	end
	local surface = cf * CFrame.new(0, top + 0.04, 0)
	-- Interruptor de las luces del refugio en una tablita al lado
	box(Vector3.new(0.3, 3.4, 0.3), cf * CFrame.new(3.8, 1.7, 0), wood)
	return {
		anchor = anchor("SolTable", Vector3.new(7, 4, 3.6), cf, parent),
		note = surface * CFrame.new(-1.6, 0, 0.2),
		album = surface * CFrame.new(0.2, 0, 0.3),
		pot = surface * CFrame.new(2.4, 0, -0.5),
		phone = surface * CFrame.new(2.2, 0, 0.7),
		plates = { surface * CFrame.new(-2.2, 0, -0.7), surface * CFrame.new(-0.6, 0, -0.75), surface * CFrame.new(1, 0, -0.7) },
		switch = cf * CFrame.new(3.8, 3.5, 0),
	}
end

-- Álbum de fragmentos: un libro gordo rosa con un corazón. Devuelve el libro.
function RefugeLook.album(cf: CFrame, parent: Instance): BasePart
	local book = LowPoly.bevelBox(cf * CFrame.new(0, 0.2, 0) * CFrame.Angles(0, 0.3, 0), Vector3.new(1.4, 0.4, 1.8), 0.08, props(Color3.fromRGB(255, 150, 190), parent, Enum.Material.Fabric))
	box(Vector3.new(1.3, 0.32, 1.7), cf * CFrame.new(0.06, 0.2, 0) * CFrame.Angles(0, 0.3, 0), props(CREAM, parent))
	LowPoly.prism(LowPoly.heartPoints(0.5), 0, cf * CFrame.new(0, 0.42, 0) * CFrame.Angles(math.rad(-90), 0.3, 0), props(Color3.fromRGB(255, 90, 140), parent))
	return book
end

-- Bote del refugio: un frasco de vidrio con monedas. Devuelve el frasco.
function RefugeLook.pot(cf: CFrame, parent: Instance): BasePart
	local glass = props(Color3.fromRGB(210, 240, 255), parent, Enum.Material.Glass)
	glass.Transparency = 0.5
	LowPoly.frustum(cf * CFrame.new(0, 0.45, 0), 6, 0.4, 0.35, 0.9, glass, true)
	for i = 1, 4 do
		Items.build("Moneda", cf * CFrame.new((i % 2 - 0.5) * 0.25, 0.08 + i * 0.07, (i // 3 - 0.5) * 0.2) * CFrame.Angles(0, i, 0), 0.5, parent)
	end
	box(Vector3.new(0.6, 0.12, 0.6), cf * CFrame.new(0, 0.95, 0), props(PINK, parent))
	return anchor("Pot", Vector3.new(1, 1.2, 1), cf, parent)
end

-- Teléfono de disco (Llamada de las 3:17). Devuelve la base: ahí suena y ahí está el prompt.
function RefugeLook.phone(cf: CFrame, parent: Instance): BasePart
	local red = props(Color3.fromRGB(230, 90, 110), parent)
	local base = LowPoly.bevelBox(cf * CFrame.new(0, 0.2, 0), Vector3.new(0.9, 0.4, 0.8), 0.1, red)
	LowPoly.frustum(cf * CFrame.new(0, 0.42, 0.05), 8, 0.3, 0.3, 0.05, props(CREAM, parent), true)
	for _, x in { -0.4, 0.4 } do
		LowPoly.blob(cf * CFrame.new(x, 0.55, -0.15), Vector3.new(0.3, 0.22, 0.3), red, { detail = "octa" })
	end
	box(Vector3.new(0.8, 0.12, 0.14), cf * CFrame.new(0, 0.62, -0.15), red)
	return base
end

-- Un plato con cubiertos (Mesa para tres). Devuelve su Part invisible (para el prompt).
function RefugeLook.plate(cf: CFrame, parent: Instance): BasePart
	local hex = {}
	for i = 0, 7 do
		local a = i / 8 * 2 * math.pi
		table.insert(hex, Vector2.new(math.cos(a), math.sin(a)) * 0.5)
	end
	LowPoly.prism(hex, 0, cf * CFrame.new(0, 0.04, 0) * CFrame.Angles(math.rad(-90), 0, 0), props(CREAM, parent))
	box(Vector3.new(0.08, 0.03, 0.6), cf * CFrame.new(0.65, 0.03, 0), props(Color3.fromRGB(214, 214, 228), parent, Enum.Material.Metal))
	box(Vector3.new(0.08, 0.03, 0.6), cf * CFrame.new(-0.65, 0.03, 0), props(Color3.fromRGB(214, 214, 228), parent, Enum.Material.Metal))
	return anchor("Plate", Vector3.new(1.2, 0.4, 1.2), cf, parent)
end

-- Interruptor de pared. Devuelve la tecla (cambia de color con las luces).
function RefugeLook.switch(cf: CFrame, parent: Instance): BasePart
	box(Vector3.new(0.6, 0.9, 0.12), cf, props(CREAM, parent))
	return box(Vector3.new(0.22, 0.4, 0.15), cf * CFrame.new(0, 0, -0.05), props(Color3.fromRGB(255, 230, 140), parent, Enum.Material.Neon))
end

-- Reloj del refugio sobre un poste: la noche va de 21:00 a 6:00. Devuelve el texto de la hora.
function RefugeLook.clock(cf: CFrame, parent: Instance): TextLabel
	local wood = props(DARK_WOOD, parent, Enum.Material.Wood, true)
	box(Vector3.new(0.4, 6.5, 0.4), cf * CFrame.new(0, 3.25, 0), wood)
	local face = cf * CFrame.new(0, 7.4, 0) * CFrame.Angles(math.rad(90), 0, 0)
	LowPoly.frustum(face, 12, 1.5, 1.5, 0.4, props(PINK, parent), true)
	local screen = box(Vector3.new(2.2, 1, 0.05), cf * CFrame.new(0, 7.4, -0.23), props(CREAM, parent))
	return signText(screen, "7:00", INK, Theme.font.pixel)
end

-- Luces fluorescentes: poste con brazo y un tubo blanco que zumba. Devuelve el tubo y su luz
-- (World los hace parpadear y los apaga con el interruptor).
function RefugeLook.lamp(cf: CFrame, parent: Instance): (BasePart, PointLight)
	local metal = props(Color3.fromRGB(110, 104, 130), parent, Enum.Material.Metal, true)
	box(Vector3.new(0.9, 0.5, 0.9), cf * CFrame.new(0, 0.25, 0), metal)
	LowPoly.frustum(cf * CFrame.new(0, 4.7, 0), 4, 0.22, 0.15, 8.4, metal)
	box(Vector3.new(0.25, 0.25, 2.4), cf * CFrame.new(0, 8.9, -1.1), metal) -- brazo
	box(Vector3.new(1.1, 0.35, 2.8), cf * CFrame.new(0, 8.7, -2.2), props(Color3.fromRGB(230, 226, 236), parent, Enum.Material.Metal))
	local bulb = LowPoly.part(props(Color3.fromRGB(235, 245, 255), parent, Enum.Material.Neon), {
		Name = "Bulb",
		Size = Vector3.new(0.5, 0.2, 2.5),
		CFrame = cf * CFrame.new(0, 8.45, -2.2),
	})
	local light = Instance.new("PointLight")
	light.Color = Color3.fromRGB(235, 245, 255)
	light.Range = 30
	light.Brightness = 1.4
	light.Parent = bulb
	return bulb, light
end

return RefugeLook
