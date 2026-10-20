-- Maniquí de bloques para NPCs que caminan o hablan de pie.
-- No incluye gorra, bolsa, lentes ni el nombre flotante: eso lo añade server/Npcs.luau.
--
-- options:
--   scale     número, 1 por defecto
--   skin      Color3 de la cabeza
--   cloth     Color3 del torso y los brazos
--   pants     Color3 de las piernas
--   faceless  true = sin ojos (Los Otros)
--   eyes      tamaño del ojo (la Oculista usa ojos grandes)
--
-- Contrato: PrimaryPart es el torso. Hay una parte llamada Head.
-- El modelo no se mete en el mundo; quien llama decide el padre.

local NpcFigure = {}

local function part(parent: Instance, name: string, size: Vector3, cf: CFrame, color: Color3, material: Enum.Material?, shape: Enum.PartType?): Part
	local p = Instance.new("Part")
	p.Name = name
	p.Anchored = true
	p.CanCollide = false
	p.CanTouch = false
	p.Size = size
	p.CFrame = cf
	p.Color = color
	p.Material = material or Enum.Material.SmoothPlastic
	p.Shape = shape or Enum.PartType.Block
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.Parent = parent
	return p
end

-- cf = pies en el suelo, mirando al frente.
function NpcFigure.create(id: string, cf: CFrame, options): (Model, Part, Part)
	local o = options or {}
	local m = Instance.new("Model")
	m.Name = id
	local s = o.scale or 1
	local torso = part(m, "Torso", Vector3.new(2, 2, 1) * s, cf * CFrame.new(0, 3 * s, 0), o.cloth)
	for side = -1, 1, 2 do
		part(m, "Leg", Vector3.new(0.9, 2, 0.9) * s, cf * CFrame.new(0.5 * s * side, 1 * s, 0), o.pants)
		part(m, "Arm", Vector3.new(0.8, 2, 0.8) * s, cf * CFrame.new(1.4 * s * side, 3 * s, 0) * CFrame.Angles(0, 0, math.rad(4 * side)), o.cloth)
	end
	local head = part(m, "Head", Vector3.new(1.2, 1.25, 1.2) * s, cf * CFrame.new(0, 4.65 * s, 0), o.skin)
	if not o.faceless then
		local eye = o.eyes or 0.18
		for side = -1, 1, 2 do
			-- cilindro: eje X hacia el frente
			local eyeCf = head.CFrame * CFrame.new(0.27 * s * side, 0.12 * s, -0.6 * s) * CFrame.Angles(0, math.rad(90), 0)
			part(m, "Eye", Vector3.new(0.06, eye * 1.6 * s, eye * 1.6 * s), eyeCf, Color3.new(1, 1, 1), nil, Enum.PartType.Cylinder)
			part(m, "Pupil", Vector3.new(0.07, eye * 0.6 * s, eye * 0.6 * s), eyeCf * CFrame.new(0.01, 0, 0), Color3.new(0, 0, 0), nil, Enum.PartType.Cylinder)
		end
	end
	m.PrimaryPart = torso
	return m, torso, head
end

return NpcFigure
