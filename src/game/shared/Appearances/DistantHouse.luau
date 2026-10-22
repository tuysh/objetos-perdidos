-- La casa lejana: blanca, techo rosa, una ventana encendida (ver docs/lore.md).
-- Casi una casa de cuento, salvo por los detalles que no cuadran: una puerta en el segundo
-- piso sin escalera, cuadros vacíos de ventana, un globo atado a la cerca que nunca se mueve.
--
-- build(scale) devuelve el Model (sin padre) y las partes que anima client/DistantHouse.luau.
-- Origen = suelo, frente hacia -Z. Todo sin colisión ni sombra: se ve siempre de lejos.

local DistantHouseLook = {}

export type Refs = {
	window: BasePart, -- ventana principal (cambia de color con la fase)
	light: SurfaceLight, -- su luz, solo de noche
	figure: BasePart, -- silueta en la ventana (Transparency 1 = escondida)
	attic: BasePart, -- ventana redonda del ático
	porchBulb: BasePart,
	porchLight: PointLight,
}

local WHITE = Color3.fromRGB(250, 248, 240)
local PINK = Color3.fromRGB(235, 90, 110)
local PALE_PINK = Color3.fromRGB(244, 204, 214)
local DOOR = Color3.fromRGB(196, 66, 92)
local SKY_DOOR = Color3.fromRGB(150, 196, 240)
local GLASS = Color3.fromRGB(176, 200, 222)
local BRICK = Color3.fromRGB(196, 120, 120)
local WOOD = Color3.fromRGB(226, 214, 196)
local MOUND = Color3.fromRGB(165, 222, 170) -- el pasto de las colinas del horizonte

local BODY = Vector3.new(24, 14, 20) -- cuerpo de la casa
local ROOF_PITCH = math.rad(45) -- techo empinado, de cuento

function DistantHouseLook.build(scale: number): (Model, Refs)
	local model = Instance.new("Model")
	model.Name = "DistantHouse"

	local function mk(size: Vector3, cf: CFrame, color: Color3, material: Enum.Material?, shape: Enum.PartType?): Part
		local p = Instance.new("Part")
		p.Shape = shape or Enum.PartType.Block
		p.Size, p.CFrame, p.Color = size * scale, CFrame.new(cf.Position * scale) * cf.Rotation, color
		p.Anchored, p.CanCollide, p.CanQuery, p.CanTouch, p.CastShadow = true, false, false, false, false
		p.Material = material or Enum.Material.SmoothPlastic
		p.Parent = model
		return p
	end
	local front = -BODY.Z / 2 -- z de la fachada
	local halfW = BODY.X / 2

	-- Montículo bajo toda la planta (cerca incluida): en una ladera, el lado de abajo no queda
	-- en el aire (client/DistantHouse la apoya en el punto más bajo de la planta)
	mk(Vector3.new(38, 24, 35), CFrame.new(0, -12, -5.5), MOUND)

	-- Cuerpo, zócalo y cornisa
	mk(BODY, CFrame.new(0, BODY.Y / 2, 0), WHITE)
	mk(Vector3.new(BODY.X + 0.8, 1.2, BODY.Z + 0.8), CFrame.new(0, 0.6, 0), PALE_PINK)
	mk(Vector3.new(BODY.X + 0.6, 0.6, BODY.Z + 0.6), CFrame.new(0, BODY.Y - 0.3, 0), PALE_PINK)

	-- Techo a dos aguas. El hastial es un cuadrado girado 45°: la mitad de abajo queda dentro
	-- del cuerpo y la de arriba es el triángulo. Encima, dos faldones rosas que sobresalen.
	local rise = halfW * math.tan(ROOF_PITCH)
	local slope = math.sqrt(halfW ^ 2 + rise ^ 2)
	mk(Vector3.new(slope, slope, BODY.Z), CFrame.new(0, BODY.Y, 0) * CFrame.Angles(0, 0, ROOF_PITCH), WHITE)
	for _, sgn in { -1, 1 } do
		local mid = Vector3.new(sgn * halfW / 2, BODY.Y + rise / 2, 0)
		local normal = Vector3.new(sgn * rise, halfW, 0) / slope
		local downhill = Vector3.new(sgn * halfW, -rise, 0) / slope
		-- +2.4 de largo y corrido 1.2 hacia el alero: llega justo al caballete y sobresale abajo
		local center = mid + normal * 0.4 + downhill * 1.2
		mk(Vector3.new(slope + 2.4, 0.8, BODY.Z + 2), CFrame.new(center) * CFrame.Angles(0, 0, -sgn * ROOF_PITCH), PINK)
	end
	mk(Vector3.new(1, 1, BODY.Z + 2.2), CFrame.new(0, BODY.Y + rise + 0.4, 0) * CFrame.Angles(0, 0, math.rad(45)), PINK) -- caballete

	-- Chimenea en el faldón derecho
	mk(Vector3.new(2.6, 8, 2.6), CFrame.new(halfW / 2, BODY.Y + rise / 2 + 2.5, 4), BRICK, Enum.Material.Brick)
	mk(Vector3.new(3.2, 0.6, 3.2), CFrame.new(halfW / 2, BODY.Y + rise / 2 + 6.8, 4), PALE_PINK)

	-- Ventana redonda del ático
	local atticY = BODY.Y + rise * 0.45
	local sideways = CFrame.Angles(0, math.pi / 2, 0) -- el eje del cilindro mira hacia el frente
	mk(Vector3.new(0.3, 5.2, 5.2), CFrame.new(0, atticY, front - 0.1) * sideways, WHITE, nil, Enum.PartType.Cylinder)
	local attic = mk(Vector3.new(0.3, 4.2, 4.2), CFrame.new(0, atticY, front - 0.2) * sideways, PALE_PINK, Enum.Material.Neon, Enum.PartType.Cylinder)

	-- Puerta principal con marco, pomo y porche
	mk(Vector3.new(6.2, 10, 0.3), CFrame.new(-6, 5, front - 0.1), WHITE)
	mk(Vector3.new(5, 9, 0.4), CFrame.new(-6, 4.5, front - 0.2), DOOR)
	mk(Vector3.new(0.6, 0.6, 0.6), CFrame.new(-4.2, 4.5, front - 0.5), Color3.fromRGB(240, 200, 90), Enum.Material.Metal, Enum.PartType.Ball)
	mk(Vector3.new(11, 0.8, 6), CFrame.new(-6, 0.4, front - 3), WOOD, Enum.Material.WoodPlanks)
	mk(Vector3.new(12, 0.6, 7), CFrame.new(-6, 10.8, front - 3.2), PINK)
	for _, dx in { -5, 5 } do
		mk(Vector3.new(0.8, 10, 0.8), CFrame.new(-6 + dx, 5.8, front - 6), WHITE)
	end
	local porchBulb = mk(Vector3.new(0.8, 0.8, 0.8), CFrame.new(-6, 10, front - 3), WHITE, Enum.Material.Neon, Enum.PartType.Ball)
	local porchLight = Instance.new("PointLight")
	porchLight.Range, porchLight.Brightness = 24, 1.5
	porchLight.Color = Color3.fromRGB(255, 220, 170)
	porchLight.Parent = porchBulb

	-- Ventana principal: marco, contraventanas, cruz. La figura se asoma delante del vidrio.
	mk(Vector3.new(6.8, 5.8, 0.3), CFrame.new(5, 8, front - 0.05), WHITE)
	local window = mk(Vector3.new(6, 5, 0.4), CFrame.new(5, 8, front - 0.1), Color3.fromRGB(255, 240, 170), Enum.Material.Neon)
	mk(Vector3.new(0.3, 5, 0.2), CFrame.new(5, 8, front - 0.35), WHITE)
	mk(Vector3.new(6, 0.3, 0.2), CFrame.new(5, 8, front - 0.35), WHITE)
	for _, dx in { -4, 4 } do
		mk(Vector3.new(1.6, 5.6, 0.3), CFrame.new(5 + dx, 8, front - 0.2), PINK)
	end
	mk(Vector3.new(7.4, 0.5, 1), CFrame.new(5, 5.2, front - 0.5), WHITE) -- alféizar
	local light = Instance.new("SurfaceLight")
	light.Face, light.Range, light.Brightness = Enum.NormalId.Front, 40, 3
	light.Color = Color3.fromRGB(255, 220, 120)
	light.Parent = window
	local figure = mk(Vector3.new(1.2, 3.6, 0.3), CFrame.new(5, 7.4, front - 0.4), Color3.new(0, 0, 0))
	figure.Transparency = 1

	-- Laterales: ventanas que reflejan el cielo y, a la derecha, una puerta en el segundo piso
	-- sin escalera ni balcón.
	for _, sgn in { -1, 1 } do
		local x = sgn * (halfW + 0.1)
		for _, z in { -4, 4 } do
			if not (sgn > 0 and z > 0) then
				mk(Vector3.new(0.3, 4.6, 4), CFrame.new(x, 7.5, z), WHITE)
				mk(Vector3.new(0.4, 3.8, 3.2), CFrame.new(x + sgn * 0.05, 7.5, z), GLASS, Enum.Material.Glass)
			end
		end
	end
	mk(Vector3.new(0.3, 6.4, 3.6), CFrame.new(halfW + 0.1, 10.6, 4.5), WHITE)
	mk(Vector3.new(0.4, 5.6, 2.8), CFrame.new(halfW + 0.15, 10.6, 4.5), SKY_DOOR)

	-- Cerca blanca de estacas con hueco frente al porche, camino de piedras y el globo
	local fenceZ = front - 11
	for x = -17, 17, 2 do
		if math.abs(x + 6) > 2 then
			mk(Vector3.new(0.6, 3, 0.3), CFrame.new(x, 1.5, fenceZ), WHITE)
		end
	end
	for _, y in { 1, 2.3 } do
		for _, span in { { -17.3, -8.5 }, { -3.5, 17.3 } } do
			mk(Vector3.new(span[2] - span[1], 0.3, 0.2), CFrame.new((span[1] + span[2]) / 2, y, fenceZ + 0.2), WHITE)
		end
	end
	for i, z in { front - 7.5, front - 9.5 } do
		mk(Vector3.new(2.4, 0.2, 1.6), CFrame.new(-6 + (i - 1.5) * 0.6, 0.1, z), Color3.fromRGB(214, 210, 200), Enum.Material.Slate)
	end
	mk(Vector3.new(0.08, 7, 0.08), CFrame.new(13, 5.5, fenceZ - 0.3), WHITE) -- hilo
	mk(Vector3.new(2.8, 2.8, 2.8), CFrame.new(13, 10.3, fenceZ - 0.3), Color3.fromRGB(255, 120, 160), Enum.Material.SmoothPlastic, Enum.PartType.Ball)

	model.WorldPivot = CFrame.identity
	return model, {
		window = window,
		light = light,
		figure = figure,
		attic = attic,
		porchBulb = porchBulb,
		porchLight = porchLight,
	}
end

return DistantHouseLook
