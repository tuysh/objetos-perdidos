-- Maniquí low-poly para los NPCs que caminan o hablan de pie (Cartero, Oculista, Los Otros):
-- torso y extremidades biseladas, manos facetadas, zapatos, cabeza de icosaedro y ojos hexagonales.
-- No incluye gorra, bolsa, lentes ni el nombre flotante: eso lo añade server/Npcs (y suelda lo de
-- la cabeza con Npcs.wear para que gire con ella).
--
-- Es un esqueleto de Common.Rig (atributo Rig = "npc"; el atributo Style lo pone cada NPC):
-- Common.Animator lo hace respirar, caminar y seguir al jugador con la cabeza. Huesos:
--   Body (torso y brazos respiran juntos) · Head (articulación "Neck") · ArmL/ArmR ("ShoulderL/R")
--   LegL/LegR ("HipL/R", cuelgan de la raíz: no respiran)
--
-- options:
--   scale     número, 1 por defecto
--   skin      Color3 de la cabeza y las manos
--   cloth     Color3 del torso y los brazos
--   pants     Color3 de las piernas
--   faceless  true = sin ojos (Los Otros)
--   eyes      tamaño del ojo (la Oculista usa ojos grandes)
--   arms      largo de los brazos (1 por defecto; Los Otros, un poco más)
--
-- Contrato: PrimaryPart es el torso (anclado, invisible): moverlo con PivotTo mueve todo. Hay
-- una parte llamada Head (el hueso de la cabeza, centrado en ella). El modelo no se mete en el
-- mundo; quien llama decide.
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local LowPoly = require(ReplicatedStorage.Common.LowPoly)
local Rig = require(ReplicatedStorage.Common.Rig)

local NpcFigure = {}

local CF, V3 = CFrame.new, Vector3.new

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
	m:SetAttribute("Rig", "npc")
	local s = o.scale or 1
	local arms = o.arms or 1
	local function look(color: Color3, parent: Instance, material: Enum.Material?)
		return { Color = color, Material = material or Enum.Material.SmoothPlastic, Parent = parent }
	end
	-- Cada hueso con su forma, construida en coordenadas del mundo y soldada a él
	local function dressed(bone: BasePart, build: (Model) -> ())
		local container = Instance.new("Model")
		container.Name = "Look" .. bone.Name
		container.Parent = m
		build(container)
		Rig.dress(container, bone)
	end

	local torso = LowPoly.part({ Name = "Torso", Transparency = 1, Parent = m }, { Size = V3(2, 2, 1) * s, CFrame = cf * CF(0, 3 * s, 0) })
	m.PrimaryPart = torso

	local body = Rig.bone(m, "Body", torso, CF(0, -1 * s, 0))
	dressed(body, function(c)
		LowPoly.bevelBox(torso.CFrame, V3(2, 2, 1) * s, 0.4 * s, look(o.cloth, c))
		LowPoly.frustum(cf * CF(0, 4.12 * s, 0), 6, 0.3 * s, 0.26 * s, 0.3 * s, look(o.skin, c)) -- cuello
	end)

	local head = Rig.bone(m, "Head", body, CF(0, 2.65 * s, 0), V3(1.2, 1.25, 1.2) * s, "Neck")
	dressed(head, function(c)
		LowPoly.blob(head.CFrame, V3(1.25, 1.3, 1.2) * s, look(o.skin, c), { jitter = 0.05, seed = #id })
		if not o.faceless then
			local eye = o.eyes or 0.18
			for side = -1, 1, 2 do
				local eyeCf = head.CFrame * CF(0.27 * s * side, 0.12 * s, -0.52 * s)
				LowPoly.prism(hexagon(eye * 0.8 * s), 0, eyeCf, look(Color3.new(1, 1, 1), c))
				LowPoly.prism(hexagon(eye * 0.32 * s), 0, eyeCf * CF(0, 0, -0.04), look(Color3.new(0, 0, 0), c))
			end
		end
	end)

	for side = -1, 1, 2 do
		local tag = if side < 0 then "L" else "R"
		local arm = Rig.bone(m, "Arm" .. tag, body, CF(1.4 * s * side, 1.95 * s, 0) * CFrame.Angles(0, 0, math.rad(4 * side)), nil, "Shoulder" .. tag)
		dressed(arm, function(c)
			local a = arm.CFrame
			LowPoly.bevelBox(a * CF(0, -0.85 * s * arms, 0), V3(0.75, 1.8 * arms, 0.75) * s, 0.22 * s, look(o.cloth, c))
			LowPoly.blob(a * CF(0, -2.0 * s * arms, 0), V3(0.6, 0.6, 0.6) * s, look(o.skin, c), { detail = "octa" })
		end)
		local leg = Rig.bone(m, "Leg" .. tag, torso, CF(0.5 * s * side, -1 * s, 0), nil, "Hip" .. tag)
		dressed(leg, function(c)
			local shoes = o.pants:Lerp(Color3.new(0, 0, 0), 0.35)
			LowPoly.bevelBox(leg.CFrame * CF(0, -0.9 * s, 0), V3(0.85, 1.8, 0.85) * s, 0.2 * s, look(o.pants, c))
			LowPoly.bevelBox(leg.CFrame * CF(0, -1.83 * s, -0.12 * s) * CFrame.Angles(0, math.pi / 2, 0), V3(1.15, 0.34, 0.9) * s, 0.12 * s, look(shoes, c))
		end)
	end
	return m, torso, head
end

return NpcFigure
