-- Muebles low-poly del lobby y del sueño. Cada función recibe un CFrame en el SUELO cuyo LookVector es
-- el "frente" del mueble, y el padre donde dejar las piezas.
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local LowPoly = require(ReplicatedStorage.Common.LowPoly)

local Furniture = {}

local WOOD = Color3.fromRGB(232, 206, 180)
local SHEETS = Color3.fromRGB(250, 248, 244)
local METAL = Color3.fromRGB(200, 196, 204)

local function solid(color: Color3, material: Enum.Material, parent: Instance)
	return { Color = color, Material = material, CanCollide = true, Parent = parent }
end

local function decor(color: Color3, material: Enum.Material?, parent: Instance)
	return { Color = color, Material = material or Enum.Material.SmoothPlastic, Parent = parent }
end

-- Texto sobre una cara de una Part (carteles, letras de cubos, frases en la pared).
function Furniture.sign(target: BasePart, face: Enum.NormalId, text: string, textSize: number, color: Color3, font: Enum.Font?)
	local gui = Instance.new("SurfaceGui")
	gui.Face = face
	gui.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
	gui.PixelsPerStud = 40
	gui.LightInfluence = 0.3
	gui.Parent = target

	local label = Instance.new("TextLabel")
	label.Size = UDim2.fromScale(1, 1)
	label.BackgroundTransparency = 1
	label.Text = text
	label.TextColor3 = color
	label.TextSize = textSize
	label.TextWrapped = true
	label.Font = font or Enum.Font.SpecialElite
	label.Parent = gui
	return label
end

-- Cama individual de 4.4 × 7. `cf` = suelo bajo la cabecera, mirando hacia los pies.
function Furniture.bed(cf: CFrame, blanket: Color3, parent: Instance)
	local wood = solid(WOOD, Enum.Material.Wood, parent)
	local cloth = solid(SHEETS, Enum.Material.Fabric, parent)
	LowPoly.bevelBox(cf * CFrame.new(0, 2.1, -0.3), Vector3.new(4.4, 4.2, 0.6), 0.7, wood) -- cabecera
	LowPoly.bevelBox(cf * CFrame.new(0, 1.6, -6.8), Vector3.new(4.4, 2, 0.4), 0.4, wood) -- piecera
	LowPoly.bevelBox(cf * CFrame.new(0, 0.85, -3.5), Vector3.new(4.4, 0.9, 6.6), 0.25, wood) -- bastidor
	for _, x in { -1.9, 1.9 } do
		for _, z in { -0.5, -6.5 } do
			LowPoly.part(wood, { Size = Vector3.new(0.5, 0.4, 0.5), CFrame = cf * CFrame.new(x, 0.2, z) })
		end
	end
	LowPoly.bevelBox(cf * CFrame.new(0, 1.7, -3.5), Vector3.new(4, 0.8, 6), 0.3, cloth) -- colchón
	LowPoly.bevelBox(cf * CFrame.new(0, 2.35, -1.2) * CFrame.Angles(math.rad(-8), 0, 0), Vector3.new(2.8, 0.6, 1.4), 0.25, cloth) -- almohada

	-- Cobija con el doblez arriba y los lados colgando
	local cover = solid(blanket, Enum.Material.Fabric, parent)
	LowPoly.part(cover, { Size = Vector3.new(4.2, 0.25, 4.2), CFrame = cf * CFrame.new(0, 2.2, -4.3) })
	LowPoly.bevelBox(cf * CFrame.new(0, 2.3, -2.3) * CFrame.Angles(0, math.pi / 2, 0), Vector3.new(0.7, 0.35, 4.2), 0.15, solid(blanket:Lerp(Color3.new(1, 1, 1), 0.35), Enum.Material.Fabric, parent))
	for _, x in { -2.15, 2.15 } do
		LowPoly.part(cover, { Size = Vector3.new(0.15, 0.9, 4.2), CFrame = cf * CFrame.new(x, 1.85, -4.3) })
	end
end

-- Mesita de noche. Devuelve el CFrame de su superficie (para poner algo encima).
function Furniture.nightstand(cf: CFrame, color: Color3, parent: Instance): CFrame
	LowPoly.bevelBox(cf * CFrame.new(0, 1, 0), Vector3.new(2, 2, 1.8), 0.2, solid(color, Enum.Material.Wood, parent))
	LowPoly.bevelBox(cf * CFrame.new(0, 2.12, 0), Vector3.new(2.3, 0.25, 2), 0.1, solid(color:Lerp(Color3.new(1, 1, 1), 0.3), Enum.Material.Wood, parent))
	LowPoly.part(decor(color:Lerp(Color3.new(0, 0, 0), 0.12), Enum.Material.Wood, parent), { Size = Vector3.new(1.6, 0.7, 0.05), CFrame = cf * CFrame.new(0, 1.2, -0.92) })
	LowPoly.blob(cf * CFrame.new(0, 1.2, -1), Vector3.one * 0.25, decor(Color3.fromRGB(250, 220, 120), Enum.Material.Metal, parent), { detail = "octa" })
	return cf * CFrame.new(0, 2.25, 0)
end

-- Lámpara de mesa con pantalla hexagonal y luz cálida.
function Furniture.lamp(cf: CFrame, shade: Color3, parent: Instance)
	LowPoly.frustum(cf * CFrame.new(0, 0.1, 0), 6, 0.45, 0.35, 0.2, decor(METAL, Enum.Material.Metal, parent), true)
	LowPoly.part(decor(METAL, Enum.Material.Metal, parent), { Size = Vector3.new(0.14, 1, 0.14), CFrame = cf * CFrame.new(0, 0.7, 0) })
	local bulb = LowPoly.part(decor(Color3.fromRGB(255, 244, 214), Enum.Material.Neon, parent), {
		Shape = Enum.PartType.Ball,
		Size = Vector3.one * 0.45,
		CFrame = cf * CFrame.new(0, 1.25, 0),
	})
	local light = Instance.new("PointLight")
	light.Range, light.Brightness = 12, 0.9
	light.Color = Color3.fromRGB(255, 214, 170)
	light.Parent = bulb
	LowPoly.frustum(cf * CFrame.new(0, 1.45, 0), 6, 0.85, 0.5, 0.8, decor(shade, Enum.Material.Fabric, parent))
end

-- Cortina plisada: tiras verticales en zigzag (cada pliegue = dos triángulos).
local function curtain(cf: CFrame, width: number, height: number, color: Color3, parent: Instance)
	local folds = 6
	local props = decor(color, Enum.Material.Fabric, parent)
	for i = 0, folds - 1 do
		local x0, x1 = i / folds * width, (i + 1) / folds * width
		local z0, z1 = if i % 2 == 0 then 0 else -0.3, if i % 2 == 0 then -0.3 else 0
		local a, b = cf * Vector3.new(x0, 0, z0), cf * Vector3.new(x1, 0, z1)
		local c, d = cf * Vector3.new(x1, -height, z1), cf * Vector3.new(x0, -height, z0)
		LowPoly.triangle(a, b, c, props)
		LowPoly.triangle(a, c, d, props)
	end
end

-- Ventana con marco, cruz, alféizar y cortinas. `cf` = centro del vidrio sobre la pared,
-- mirando hacia el cuarto. Devuelve el vidrio: su cara Front es donde se pinta el "afuera".
function Furniture.window(cf: CFrame, size: Vector2, curtainColor: Color3, parent: Instance): Part
	local w, h = size.X, size.Y
	local trim = decor(SHEETS, Enum.Material.Wood, parent)
	local glass = LowPoly.part(decor(Color3.new(1, 1, 1), nil, parent), { Name = "Window", Size = Vector3.new(w, h, 0.1), CFrame = cf * CFrame.new(0, 0, -0.05) })
	for _, sy in { -1, 1 } do
		LowPoly.part(trim, { Size = Vector3.new(w + 1.2, 0.6, 0.3), CFrame = cf * CFrame.new(0, sy * (h / 2 + 0.3), -0.15) })
	end
	for _, sx in { -1, 1 } do
		LowPoly.part(trim, { Size = Vector3.new(0.6, h, 0.3), CFrame = cf * CFrame.new(sx * (w / 2 + 0.3), 0, -0.15) })
	end
	LowPoly.part(trim, { Size = Vector3.new(0.2, h, 0.15), CFrame = cf * CFrame.new(0, 0, -0.2) })
	LowPoly.part(trim, { Size = Vector3.new(w, 0.2, 0.15), CFrame = cf * CFrame.new(0, 0, -0.2) })
	LowPoly.bevelBox(cf * CFrame.new(0, -h / 2 - 0.65, -0.45) * CFrame.Angles(0, math.pi / 2, 0), Vector3.new(0.9, 0.35, w + 1.6), 0.15, trim) -- alféizar

	-- Barra y dos cortinas recogidas a los lados
	local top = h / 2 + 1
	LowPoly.part(decor(METAL, Enum.Material.Metal, parent), { Size = Vector3.new(w + 3.4, 0.15, 0.15), CFrame = cf * CFrame.new(0, top, -0.6) })
	curtain(cf * CFrame.new(-w / 2 - 1.7, top, -0.5), 1.8, h + 1.35, curtainColor, parent) -- termina justo sobre el alféizar
	curtain(cf * CFrame.new(w / 2 - 0.1, top, -0.5), 1.8, h + 1.35, curtainColor, parent)
	return glass
end

-- Silla. El LookVector es hacia donde mira quien se sienta.
function Furniture.chair(cf: CFrame, color: Color3, parent: Instance)
	local wood = solid(color, Enum.Material.Wood, parent)
	LowPoly.bevelBox(cf * CFrame.new(0, 1.5, 0) * CFrame.Angles(0, math.pi / 2, 0), Vector3.new(2, 0.3, 2), 0.1, wood)
	for _, x in { -0.8, 0.8 } do
		for _, z in { -0.8, 0.8 } do
			LowPoly.part(wood, { Size = Vector3.new(0.25, 1.35, 0.25), CFrame = cf * CFrame.new(x, 0.675, z) })
		end
	end
	LowPoly.bevelBox(cf * CFrame.new(0, 2.65, 0.9), Vector3.new(2, 2, 0.25), 0.5, wood)
end

-- Planta en maceta hexagonal: hojas de dos triángulos con un quiebre a la mitad.
function Furniture.plant(cf: CFrame, pot: Color3, leaf: Color3, parent: Instance)
	LowPoly.frustum(cf * CFrame.new(0, 0.7, 0), 6, 0.7, 0.95, 1.4, decor(pot, nil, parent), true)
	local base = cf * Vector3.new(0, 1.35, 0)
	local leaves = 7
	for i = 1, leaves do
		local a = i / leaves * 2 * math.pi
		local dir = cf:VectorToWorldSpace(Vector3.new(math.cos(a), 0, math.sin(a)))
		local side = dir:Cross(Vector3.yAxis) * 0.4
		local reach = 1 + (i % 3) * 0.35
		local mid = base + dir * reach * 0.6 + Vector3.yAxis * (1.4 + (i % 2) * 0.5)
		local tip = base + dir * reach * 1.4 + Vector3.yAxis * (1.6 + (i % 2) * 0.4)
		local props = decor(leaf:Lerp(Color3.new(0, 0, 0), (i % 3) * 0.08), nil, parent)
		LowPoly.triangle(base, mid + side, mid - side, props)
		LowPoly.triangle(mid + side, tip, mid - side, props)
	end
end

return Furniture
