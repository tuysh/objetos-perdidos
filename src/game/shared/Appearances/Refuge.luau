-- El campamento (refugio): suelo, fogata, troncos, tienda de campaña, las tres estaciones
-- (tienda, tablero del mapa, contenedor de venta), la mesita de la nota y la estructura que
-- crece con el nivel (postes rotos → cerca de estacas → paredes amarillas, y los faroles).
--
-- Solo modelos: los prompts, etiquetas, niveles y parpadeos están en server/World.luau.
-- Cada función recibe un CFrame en el SUELO; su LookVector es el frente (hacia el jugador).
-- Las estaciones devuelven una Part invisible del tamaño del puesto, para el prompt y la etiqueta.
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local LowPoly = require(ReplicatedStorage.Common.LowPoly)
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

local function signText(target: BasePart, text: string, color: Color3, font: Enum.Font): TextLabel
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
	label.Font = font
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

-- Mesita redonda de la nota. Devuelve el CFrame de su superficie.
function RefugeLook.noteTable(cf: CFrame, parent: Instance): CFrame
	local wood = props(WOOD, parent, Enum.Material.Wood, true)
	LowPoly.frustum(cf * CFrame.new(0, 2.4, 0), 6, 1.4, 1.4, 0.2, wood, true)
	box(Vector3.new(0.3, 2.3, 0.3), cf * CFrame.new(0, 1.15, 0), wood)
	for i = 0, 2 do
		box(Vector3.new(1.4, 0.2, 0.3), cf * CFrame.Angles(0, i / 3 * 2 * math.pi, 0) * CFrame.new(0.6, 0.1, 0), wood)
	end
	-- Un mantelito rosa
	LowPoly.frustum(cf * CFrame.new(0, 2.52, 0), 6, 1.0, 1.0, 0.04, props(PINK, parent, Enum.Material.Fabric), true)
	return cf * CFrame.new(0, 2.54, 0)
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
	signText(sign, Copy.shopSign, Color3.fromRGB(230, 90, 140), Enum.Font.FredokaOne)
	local small = box(Vector3.new(3, 0.5, 0.06), cf * CFrame.new(0, 2.75, -1.33), props(CREAM, parent))
	signText(small, Copy.shopSignSmall, INK, Enum.Font.Cartoon)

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
	mark("⌂", 0.92, 0.12, 22, INK)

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
	signText(plate, Copy.sellSign, Color3.fromRGB(230, 90, 140), Enum.Font.FredokaOne)
	LowPoly.prism(LowPoly.heartPoints(0.6), 0, cf * CFrame.new(0, 0.85, -1.83), props(PINK, parent))

	-- Banderita "se compran"
	box(Vector3.new(0.18, 4.8, 0.18), cf * CFrame.new(2.6, 2.4, -0.8), props(CREAM, parent, Enum.Material.Wood))
	local flag = box(Vector3.new(1.8, 0.8, 0.06), cf * CFrame.new(3.5, 4.3, -0.8), props(PINK, parent))
	signText(flag, Copy.sellFlag, CREAM, Enum.Font.Cartoon)

	-- Cosas que alguien dejó al lado, sin vender
	Items.build("Lata", cf * CFrame.new(-2.9, 0, -1.2), 1.3, parent)
	Items.build("Caja", cf * CFrame.new(-2.7, 0, 0.6) * CFrame.Angles(0, 0.6, 0), 1.2, parent)

	return anchor("SellBin", Vector3.new(5, 4, 4.2), cf, parent)
end

-- Estructura por nivel ---------------------------------------------------------------------
-- Para los tramos del anillo, `cf` es tangente: Z local a lo largo del anillo, X hacia el centro.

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

-- Nivel 3: tramo de pared de oficina amarilla con zócalo, moldura y cornisa.
function RefugeLook.wall(cf: CFrame, length: number, height: number, parent: Instance)
	box(Vector3.new(1, height, length), cf * CFrame.new(0, height / 2, 0), props(Color3.fromRGB(226, 214, 150), parent, Enum.Material.SmoothPlastic, true))
	box(Vector3.new(1.2, 0.6, length), cf * CFrame.new(0, 0.3, 0), props(CREAM, parent))
	box(Vector3.new(1.1, 0.25, length), cf * CFrame.new(0, 3.5, 0), props(Color3.fromRGB(200, 186, 120), parent))
	box(Vector3.new(1.2, 0.4, length), cf * CFrame.new(0, height - 0.2, 0), props(CREAM, parent))
end

-- Nivel 2+: farol de calle con linterna hexagonal. Devuelve la bombilla y su luz (parpadean).
function RefugeLook.lamp(cf: CFrame, parent: Instance): (BasePart, PointLight)
	local metal = props(Color3.fromRGB(110, 104, 130), parent, Enum.Material.Metal, true)
	box(Vector3.new(0.9, 0.5, 0.9), cf * CFrame.new(0, 0.25, 0), metal)
	LowPoly.frustum(cf * CFrame.new(0, 4.7, 0), 4, 0.22, 0.15, 8.4, metal)
	local glass = props(Color3.fromRGB(255, 236, 200), parent, Enum.Material.Glass)
	glass.Transparency = 0.45 -- la bombilla se ve a través
	LowPoly.frustum(cf * CFrame.new(0, 9.35, 0), 6, 0.35, 0.6, 0.9, glass)
	LowPoly.frustum(cf * CFrame.new(0, 10.05, 0), 6, 0.75, 0, 0.5, props(PINK, parent))
	local bulb = LowPoly.part(props(Color3.fromRGB(255, 240, 200), parent, Enum.Material.Neon), {
		Name = "Bulb",
		Size = Vector3.one * 0.6,
		CFrame = cf * CFrame.new(0, 9.4, 0) * CFrame.Angles(math.rad(45), 0, math.rad(45)),
	})
	local light = Instance.new("PointLight")
	light.Color = Color3.fromRGB(255, 220, 160)
	light.Range = 30
	light.Brightness = 1.5
	light.Parent = bulb
	return bulb, light
end

return RefugeLook
