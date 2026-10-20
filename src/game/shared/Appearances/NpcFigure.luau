-- Maniquí low-poly para NPCs que caminan o hablan de pie: torso y extremidades biseladas,
-- manos facetadas, zapatos, cabeza de icosaedro y ojos hexagonales.
-- No incluye gorra, bolsa, lentes ni el nombre flotante: eso lo añade server/Npcs.luau.
--
-- options:
--   scale     número, 1 por defecto
--   skin      Color3 de la cabeza y las manos
--   cloth     Color3 del torso y los brazos
--   pants     Color3 de las piernas
--   faceless  true = sin ojos (Los Otros)
--   eyes      tamaño del ojo (la Oculista usa ojos grandes)
--
-- Contrato: PrimaryPart es el torso (anclado). Hay una parte llamada Head (invisible: la cabeza
-- que se ve es su icosaedro). Todo lo demás va soldado al torso, así que mover el modelo con
-- PivotTo solo mueve el torso por la red. El modelo no se mete en el mundo; quien llama decide.
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local LowPoly = require(ReplicatedStorage.Common.LowPoly)

local NpcFigure = {}

local function hexagon(r: number): { Vector2 }
	local pts = {}
	for i = 0, 5 do
		local a = i / 6 * 2 * math.pi + math.pi / 6
		table.insert(pts, Vector2.new(math.cos(a), math.sin(a)) * r)
	end
	return pts
end

-- cf = pies en el suelo, mirando al frente.
function NpcFigure.create(id: string, cf: CFrame, options): (Model, Part, Part)
	local o = options or {}
	local m = Instance.new("Model")
	m.Name = id
	local s = o.scale or 1
	local function look(color: Color3, material: Enum.Material?)
		return { Color = color, Material = material or Enum.Material.SmoothPlastic, Parent = m }
	end
	local function bone(name: string, size: Vector3, at: CFrame): Part
		return LowPoly.part({ Name = name, Transparency = 1, Parent = m }, { Size = size * s, CFrame = at })
	end

	local torso = bone("Torso", Vector3.new(2, 2, 1), cf * CFrame.new(0, 3 * s, 0))
	LowPoly.bevelBox(torso.CFrame, Vector3.new(2, 2, 1) * s, 0.4 * s, look(o.cloth))
	LowPoly.frustum(cf * CFrame.new(0, 4.12 * s, 0), 6, 0.3 * s, 0.26 * s, 0.3 * s, look(o.skin)) -- cuello

	local shoes = o.pants:Lerp(Color3.new(0, 0, 0), 0.35)
	for side = -1, 1, 2 do
		LowPoly.bevelBox(cf * CFrame.new(0.5 * s * side, 1.1 * s, 0), Vector3.new(0.85, 1.8, 0.85) * s, 0.2 * s, look(o.pants))
		LowPoly.bevelBox(cf * CFrame.new(0.5 * s * side, 0.17 * s, -0.12 * s) * CFrame.Angles(0, math.pi / 2, 0), Vector3.new(1.15, 0.34, 0.9) * s, 0.12 * s, look(shoes))
		local arm = cf * CFrame.new(1.4 * s * side, 3.1 * s, 0) * CFrame.Angles(0, 0, math.rad(4 * side))
		LowPoly.bevelBox(arm, Vector3.new(0.75, 1.8, 0.75) * s, 0.22 * s, look(o.cloth))
		LowPoly.blob(arm * CFrame.new(0, -1.15 * s, 0), Vector3.new(0.6, 0.6, 0.6) * s, look(o.skin), { detail = "octa" })
	end

	local head = bone("Head", Vector3.new(1.2, 1.25, 1.2), cf * CFrame.new(0, 4.65 * s, 0))
	LowPoly.blob(head.CFrame, Vector3.new(1.25, 1.3, 1.2) * s, look(o.skin), { jitter = 0.05, seed = #id })
	if not o.faceless then
		local eye = o.eyes or 0.18
		for side = -1, 1, 2 do
			local eyeCf = head.CFrame * CFrame.new(0.27 * s * side, 0.12 * s, -0.52 * s)
			LowPoly.prism(hexagon(eye * 0.8 * s), 0, eyeCf, look(Color3.new(1, 1, 1)))
			LowPoly.prism(hexagon(eye * 0.32 * s), 0, eyeCf * CFrame.new(0, 0, -0.04), look(Color3.new(0, 0, 0)))
		end
	end

	LowPoly.attach(m, torso)
	m.PrimaryPart = torso
	return m, torso, head
end

return NpcFigure
