-- Los objetos que se encuentran: los que se venden (Config.ITEMS) y las 8 cosas de Sol
-- (Config.LOST_ITEMS). Low-poly, colores de cuento. Miden ~1 stud a escala 1.
--
-- build(id, cf, scale, parent) devuelve un Model anclado con la base en `cf` (apoyado en el
-- suelo). Lo usan: los objetos tirados y lo que sale del hoyo (server/Digging.luau) y los
-- adornos de la tienda y del contenedor de venta (Appearances/Refuge.luau).
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local LowPoly = require(ReplicatedStorage.Common.LowPoly)

local ItemsLook = {}

local GOLD = Color3.fromRGB(246, 206, 110)
local SILVER = Color3.fromRGB(214, 214, 228)
local CREAM = Color3.fromRGB(252, 246, 232)
local PINK = Color3.fromRGB(255, 160, 196)

-- Herramientas de dibujo a escala: las medidas de cada objeto se escriben a escala 1.
local function kit(base: CFrame, s: number, parent: Instance)
	local k = {}
	function k.at(x: number, y: number, z: number, rx: number?, ry: number?, rz: number?): CFrame
		return base * CFrame.new(x * s, y * s, z * s) * CFrame.Angles(rx or 0, ry or 0, rz or 0)
	end
	function k.props(color: Color3, material: Enum.Material?)
		return { Color = color, Material = material or Enum.Material.SmoothPlastic, Parent = parent }
	end
	function k.box(size: Vector3, cf: CFrame, color: Color3, material: Enum.Material?): Part
		return LowPoly.part(k.props(color, material), { Size = size * s, CFrame = cf })
	end
	function k.bevel(size: Vector3, cf: CFrame, bevel: number, color: Color3, material: Enum.Material?): Part
		return LowPoly.bevelBox(cf, size * s, bevel * s, k.props(color, material))
	end
	function k.blob(size: Vector3, cf: CFrame, color: Color3, material: Enum.Material?, detail: ("octa" | "ico")?)
		LowPoly.blob(cf, size * s, k.props(color, material), { detail = detail or "octa" })
	end
	-- Disco o cilindro de `sides` lados (eje Y local), con tapas.
	function k.disc(cf: CFrame, sides: number, r: number, h: number, color: Color3, material: Enum.Material?)
		LowPoly.frustum(cf, sides, r * s, r * s, h * s, k.props(color, material), true)
	end
	function k.cone(cf: CFrame, sides: number, r0: number, r1: number, h: number, color: Color3, material: Enum.Material?)
		LowPoly.frustum(cf, sides, r0 * s, r1 * s, h * s, k.props(color, material))
	end
	function k.flat(points: { Vector2 }, cf: CFrame, color: Color3, material: Enum.Material?)
		local scaled = {}
		for i, p in points do
			scaled[i] = p * s
		end
		LowPoly.prism(scaled, 0, cf, k.props(color, material))
	end
	return k
end

local FLAT_UP = math.rad(-90) -- gira el plano XY de un prism para que mire hacia arriba

local BUILDERS: { [string]: (k: any) -> () } = {}

-- Comunes ----------------------------------------------------------------------------------

function BUILDERS.Lata(k)
	local rust = Color3.fromRGB(184, 104, 82)
	local body = k.at(0, 0.3, 0, 0, 0, math.rad(80)) -- tirada de lado
	k.disc(body, 6, 0.3, 0.8, rust, Enum.Material.Metal)
	k.cone(body, 6, 0.32, 0.32, 0.32, Color3.fromRGB(160, 200, 240)) -- etiqueta descolorida
end

function BUILDERS.Moneda(k)
	k.disc(k.at(0, 0.06, 0, 0.15, 0, 0.1), 6, 0.36, 0.1, GOLD, Enum.Material.Metal)
	k.flat(LowPoly.starPoints(5, 0.18, 0.08), k.at(0, 0.12, 0, FLAT_UP + 0.15, 0, 0.1), Color3.fromRGB(255, 236, 170), Enum.Material.Metal)
end

function BUILDERS.Cuchara(k)
	k.box(Vector3.new(0.12, 0.05, 0.85), k.at(0, 0.05, 0.3, 0, 0.4, 0), SILVER, Enum.Material.Metal)
	k.blob(Vector3.new(0.42, 0.12, 0.55), k.at(-0.2, 0.07, -0.25, 0, 0.4, 0), SILVER, Enum.Material.Metal)
end

function BUILDERS.Reliquia(k)
	local teal = Color3.fromRGB(110, 200, 196)
	k.cone(k.at(0, 0.25, 0), 5, 0.28, 0.38, 0.5, teal)
	k.cone(k.at(0, 0.7, 0), 5, 0.38, 0.16, 0.4, teal)
	k.cone(k.at(0, 0.95, 0), 5, 0.16, 0.24, 0.1, GOLD, Enum.Material.Metal)
	k.box(Vector3.new(0.6, 0.08, 0.6), k.at(0, 0.48, 0, 0, math.rad(36), 0), GOLD, Enum.Material.Metal)
end

function BUILDERS.Gema(k)
	k.blob(Vector3.new(0.55, 0.85, 0.55), k.at(0, 0.45, 0, 0, 0, 0.2), PINK, Enum.Material.Neon)
	k.blob(Vector3.new(0.3, 0.45, 0.3), k.at(0.35, 0.25, 0.1, 0.3, 0, -0.4), Color3.fromRGB(200, 180, 255), Enum.Material.Neon)
end

-- Las 8 cosas de Sol --------------------------------------------------------------------------

function BUILDERS.Reloj(k)
	local face = k.at(0, 0.5, 0, math.rad(90), 0, 0) -- de pie, mirando hacia -Z
	k.disc(face, 6, 0.45, 0.14, GOLD, Enum.Material.Metal)
	local front = k.at(0, 0.5, -0.08)
	local hex = {}
	for i = 0, 5 do
		local a = i / 6 * 2 * math.pi
		table.insert(hex, Vector2.new(math.cos(a), math.sin(a)) * 0.36)
	end
	k.flat(hex, front, CREAM)
	-- Manecillas: las 3:17
	k.box(Vector3.new(0.22, 0.04, 0.02), k.at(0.11, 0.5, -0.1), Color3.fromRGB(40, 30, 40))
	k.box(Vector3.new(0.03, 0.28, 0.02), k.at(0.05, 0.6, -0.1, 0, 0, math.rad(-35)), Color3.fromRGB(40, 30, 40))
	k.box(Vector3.new(0.12, 0.14, 0.08), k.at(0, 0.98, 0), GOLD, Enum.Material.Metal) -- corona
end

function BUILDERS.Llave(k)
	local brass = Color3.fromRGB(226, 186, 110)
	k.disc(k.at(-0.4, 0.04, 0), 6, 0.22, 0.08, brass, Enum.Material.Metal)
	k.box(Vector3.new(0.7, 0.08, 0.09), k.at(0.1, 0.04, 0), brass, Enum.Material.Metal)
	k.box(Vector3.new(0.08, 0.08, 0.2), k.at(0.36, 0.04, 0.1), brass, Enum.Material.Metal)
	k.box(Vector3.new(0.08, 0.08, 0.14), k.at(0.24, 0.04, 0.07), brass, Enum.Material.Metal)
end

function BUILDERS.Foto(k)
	local frame = k.at(0, 0.45, 0, math.rad(-12), 0, 0)
	k.bevel(Vector3.new(0.9, 0.72, 0.06), frame, 0.08, Color3.fromRGB(200, 160, 130), Enum.Material.Wood)
	local photo = k.box(Vector3.new(0.72, 0.54, 0.02), frame * CFrame.new(0, 0, -0.04), Color3.fromRGB(230, 214, 186))
	-- Una familia: tres caras, una ya no se distingue
	local gui = Instance.new("SurfaceGui")
	gui.Face = Enum.NormalId.Front
	gui.CanvasSize = Vector2.new(72, 54)
	gui.LightInfluence = 0.6
	gui.Parent = photo
	for i, x in { 0.25, 0.5, 0.75 } do
		local f = Instance.new("Frame")
		f.AnchorPoint = Vector2.new(0.5, 0.5)
		f.Position, f.Size = UDim2.fromScale(x, 0.45), UDim2.fromScale(0.18, 0.3)
		f.BackgroundColor3, f.BorderSizePixel = Color3.fromRGB(150, 110, 90), 0
		f.BackgroundTransparency = if i == 2 then 0.85 else 0.1
		Instance.new("UICorner", f).CornerRadius = UDim.new(0.5, 0)
		f.Parent = gui
	end
	k.box(Vector3.new(0.1, 0.5, 0.06), frame * CFrame.new(0, -0.15, 0.25) * CFrame.Angles(math.rad(-30), 0, 0), Color3.fromRGB(200, 160, 130), Enum.Material.Wood) -- pata
end

function BUILDERS.Anillo(k)
	for i = 0, 7 do
		local a = i / 8 * 2 * math.pi
		k.box(Vector3.new(0.12, 0.08, 0.1), k.at(math.cos(a) * 0.22, 0.04, math.sin(a) * 0.22, 0, -a, 0), GOLD, Enum.Material.Metal)
	end
	k.blob(Vector3.new(0.2, 0.22, 0.2), k.at(0.22, 0.16, 0), Color3.fromRGB(220, 240, 255), Enum.Material.Glass)
end

function BUILDERS.Diario(k)
	local book = k.at(0, 0.11, 0, 0, 0.3, 0)
	k.bevel(Vector3.new(0.72, 0.18, 0.92), book * CFrame.Angles(0, math.pi / 2, 0), 0.05, PINK, Enum.Material.Fabric)
	k.box(Vector3.new(0.66, 0.14, 0.86), book * CFrame.new(0.04, 0, 0), CREAM)
	k.flat(LowPoly.heartPoints(0.3), book * CFrame.new(0, 0.1, 0) * CFrame.Angles(FLAT_UP, 0, 0), Color3.fromRGB(240, 90, 140))
	k.box(Vector3.new(0.08, 0.12, 0.14), book * CFrame.new(0.38, 0, 0), GOLD, Enum.Material.Metal) -- candado
end

function BUILDERS.Brujula(k)
	k.disc(k.at(0, 0.07, 0), 6, 0.4, 0.14, Color3.fromRGB(150, 110, 90), Enum.Material.Wood)
	local face = k.at(0, 0.145, 0, FLAT_UP, 0, 0)
	k.flat({ Vector2.new(0, 0.3), Vector2.new(0.07, 0), Vector2.new(-0.07, 0) }, face, Color3.fromRGB(240, 80, 90)) -- apunta a casa
	k.flat({ Vector2.new(0, -0.3), Vector2.new(-0.07, 0), Vector2.new(0.07, 0) }, face, CREAM)
	k.box(Vector3.new(0.5, 0.01, 0.02), k.at(0, 0.15, 0, 0, 0.7, 0), Color3.fromRGB(40, 30, 40)) -- grieta
end

function BUILDERS.Medalla(k)
	local up = k.at(0, 0.03, 0, FLAT_UP, 0, 0)
	k.box(Vector3.new(0.14, 0.04, 0.5), k.at(-0.08, 0.02, 0.32, 0, 0.3, 0), Color3.fromRGB(110, 150, 240))
	k.box(Vector3.new(0.14, 0.04, 0.5), k.at(0.08, 0.02, 0.32, 0, -0.3, 0), CREAM)
	k.flat(LowPoly.starPoints(5, 0.32, 0.14), up, GOLD, Enum.Material.Metal)
end

function BUILDERS.Caja(k)
	k.bevel(Vector3.new(0.8, 0.45, 0.6), k.at(0, 0.225, 0), 0.06, Color3.fromRGB(196, 170, 236), Enum.Material.Wood)
	-- Tapa entreabierta: todavía suena
	k.bevel(Vector3.new(0.82, 0.08, 0.62), k.at(0, 0.5, 0.18, math.rad(-25), 0, 0) * CFrame.new(0, 0, -0.18), 0.03, Color3.fromRGB(220, 196, 250), Enum.Material.Wood)
	k.box(Vector3.new(0.04, 0.2, 0.04), k.at(0.44, 0.25, 0, 0, 0, math.rad(90)), GOLD, Enum.Material.Metal) -- manivela
	k.flat(LowPoly.heartPoints(0.2), k.at(0, 0.25, -0.31), PINK)
end

-- Objetos nuevos del diseño de loop -------------------------------------------------------

function BUILDERS.Boton(k)
	k.disc(k.at(0, 0.05, 0, 0.1, 0, 0), 6, 0.28, 0.1, Color3.fromRGB(150, 110, 200))
	for _, x in { -0.07, 0.07 } do
		for _, z in { -0.07, 0.07 } do
			k.box(Vector3.new(0.05, 0.02, 0.05), k.at(x, 0.11, z, 0.1, 0, 0), Color3.fromRGB(80, 50, 110))
		end
	end
end

function BUILDERS.Canica(k)
	k.blob(Vector3.one * 0.45, k.at(0, 0.23, 0), Color3.fromRGB(150, 220, 255), Enum.Material.Glass, "ico")
	k.blob(Vector3.new(0.12, 0.3, 0.12), k.at(0, 0.23, 0, 0.4, 0, 0.6), Color3.fromRGB(255, 120, 170), Enum.Material.Neon)
end

function BUILDERS.Llavero(k)
	for i = 0, 5 do
		local a = i / 6 * 2 * math.pi
		k.box(Vector3.new(0.1, 0.06, 0.16), k.at(math.cos(a) * 0.25, 0.03, math.sin(a) * 0.25, 0, -a, 0), SILVER, Enum.Material.Metal)
	end
	k.flat(LowPoly.starPoints(5, 0.22, 0.1), k.at(0.4, 0.05, 0.1, FLAT_UP, 0, 0), Color3.fromRGB(255, 200, 90))
end

function BUILDERS.Corona(k)
	k.cone(k.at(0, 0.18, 0), 6, 0.36, 0.38, 0.36, GOLD, Enum.Material.Metal)
	for i = 0, 5 do
		local a = i / 6 * 2 * math.pi
		k.blob(Vector3.new(0.12, 0.28, 0.12), k.at(math.cos(a) * 0.36, 0.48, math.sin(a) * 0.36), GOLD, Enum.Material.Metal)
	end
	k.blob(Vector3.one * 0.14, k.at(0, 0.2, -0.38), PINK, Enum.Material.Neon)
end

function BUILDERS.Huesos(k)
	k.box(Vector3.new(1, 0.06, 0.8), k.at(0, 0.03, 0, 0, 0.4, 0), Color3.fromRGB(110, 130, 170), Enum.Material.Fabric)
	k.box(Vector3.new(0.8, 0.12, 0.14), k.at(0.1, 0.12, 0.1, 0, -0.5, 0), Color3.fromRGB(230, 222, 205))
	for _, x in { -0.42, 0.42 } do
		k.blob(Vector3.one * 0.2, k.at(0.1 + x * 0.88, 0.12, 0.1 - x * 0.48), Color3.fromRGB(230, 222, 205))
	end
end

function BUILDERS.Plato(k)
	local ring = {}
	for i = 0, 7 do
		local a = i / 8 * 2 * math.pi
		table.insert(ring, Vector2.new(math.cos(a), math.sin(a)) * 0.45)
	end
	k.flat(ring, k.at(0, 0.03, 0, FLAT_UP, 0, 0), CREAM)
end

-- El bulto que deja una muerte: un atado de tela con un nudo arriba.
function BUILDERS.Bulto(k)
	k.blob(Vector3.new(1.4, 1, 1.2), k.at(0, 0.5, 0), Color3.fromRGB(196, 170, 236), Enum.Material.Fabric, "ico")
	k.blob(Vector3.new(0.5, 0.45, 0.5), k.at(0, 1.05, 0), Color3.fromRGB(176, 150, 220), Enum.Material.Fabric)
	for _, sx in { -1, 1 } do
		k.blob(Vector3.new(0.45, 0.2, 0.25), k.at(sx * 0.3, 1.15, 0, 0, 0, sx * 0.6), Color3.fromRGB(176, 150, 220), Enum.Material.Fabric)
	end
end

-- El sobre del Cartero.
function BUILDERS.Sobre(k)
	k.box(Vector3.new(0.9, 0.05, 0.6), k.at(0, 0.03, 0), CREAM)
	k.flat({ Vector2.new(-0.45, 0.3), Vector2.new(0.45, 0.3), Vector2.new(0, -0.05) }, k.at(0, 0.07, 0, FLAT_UP, 0, 0), Color3.fromRGB(240, 228, 210))
	k.box(Vector3.new(0.18, 0.03, 0.18), k.at(0, 0.08, 0.05), Color3.fromRGB(220, 60, 80))
end

-- Vela (consumible y Vigilia). La llama la pone quien la enciende.
function BUILDERS.Vela(k)
	k.cone(k.at(0, 0.35, 0), 6, 0.16, 0.14, 0.7, CREAM)
	k.disc(k.at(0, 0.71, 0), 6, 0.14, 0.02, Color3.fromRGB(240, 230, 210))
	k.disc(k.at(0, 0.03, 0), 6, 0.28, 0.06, PINK)
end

-- Venda (consumible): un rollo de tela con una cruz rosa.
function BUILDERS.Venda(k)
	k.disc(k.at(0, 0.3, 0, 0, 0, math.pi / 2), 8, 0.3, 0.5, CREAM)
	k.disc(k.at(0.26, 0.3, 0, 0, 0, math.pi / 2), 8, 0.12, 0.02, Color3.fromRGB(230, 218, 200))
	k.box(Vector3.new(0.5, 0.06, 0.16), k.at(0, 0.61, 0), PINK)
	k.box(Vector3.new(0.16, 0.06, 0.5), k.at(0, 0.61, 0), PINK)
end

-- Si un id no tiene modelo: un regalito envuelto.
local function fallback(k)
	k.bevel(Vector3.new(0.7, 0.6, 0.7), k.at(0, 0.3, 0), 0.06, Color3.fromRGB(170, 220, 250))
	k.box(Vector3.new(0.72, 0.62, 0.14), k.at(0, 0.3, 0), PINK)
end

function ItemsLook.build(id: string, cf: CFrame, scale: number, parent: Instance?): Model
	local model = Instance.new("Model")
	model.Name = "Item_" .. id
	local builder = BUILDERS[id] or fallback
	builder(kit(cf, scale, model))
	model.WorldPivot = cf
	model.Parent = parent
	return model
end

return ItemsLook
