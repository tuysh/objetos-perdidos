-- Cuerpo de Eco: low-poly (cuerpo de 5 lados, pies, bracitos, cabeza de icosaedro con ojos,
-- mejillas y una costura en el cuello: le prestaron la forma) y las deformidades de la alcantarilla.
-- HumanoidRootPart y Head son invisibles y conservan su tamaño (física, cuello); lo que se ve va
-- soldado a los huesos.
--
-- Es un esqueleto de Common.Rig (atributo Rig = "eco"): Common.Animator le da saltitos y le
-- mueve los bracitos al hablar. Huesos: Torso (articulación "Waddle", cuelga de la raíz) ·
-- Head ("Neck", el mismo Motor6D que server/Companion.luau tuerce con C0) · ArmL / ArmR.
--
-- Niveles de deform (Companion.deform sube uno cada vez que escapas de la alcantarilla):
--   0 normal · 1 cuello largo · 2 cabeza ladeada · 3 manchas de humedad
--   4 extremidades de más · 5 segunda cabeza (parte "SecondHead") con la cara borrosa
--
-- assemble() deja el modelo en Workspace: las partes nuevas se sueldan dentro.
-- No pone Humanoid, globos ni prompts. Eso sigue en server/Companion.luau.
--
-- Contrato: HumanoidRootPart, Head, y el Motor6D del cuello (se devuelve).

local ReplicatedStorage = game:GetService("ReplicatedStorage")

local LowPoly = require(ReplicatedStorage.Common.LowPoly)
local Rig = require(ReplicatedStorage.Common.Rig)

local CompanionLook = {}

CompanionLook.HIP = 1
CompanionLook.BODY = Vector3.new(1.5, 2.5, 1)
CompanionLook.NECK = CFrame.new(0, CompanionLook.BODY.Y / 2 + 0.6, 0)

local BODY = CompanionLook.BODY
local NECK = CompanionLook.NECK

-- Devuelve el CFrame del cuello ya deformado y suelda las partes extra al torso.
-- Las 5 etapas (docs/diseno-loop.md 16.3), acumulativas:
--   1 cuello largo · 2 cabeza ladeada · 3 manchas de humedad (agua estancada)
--   4 extremidades de más · 5 segunda cabeza con la cara borrosa, como la de la foto
local function applyDeform(torso: BasePart, head: BasePart, neck: Motor6D, level: number): CFrame
	local neckBase = NECK
	if level <= 0 then
		return neckBase
	end
	local rng = Random.new(level * 17)
	local function attach(size, offset: CFrame, color, shape)
		local p = Instance.new("Part")
		p.Size = size
		p.Color = color
		p.Material = Enum.Material.SmoothPlastic
		p.Shape = shape or Enum.PartType.Block
		p.CanCollide, p.CanQuery, p.CanTouch, p.Massless = false, false, false, true
		p.CFrame = torso.CFrame * offset
		local w = Instance.new("Weld")
		w.Part0, w.Part1, w.C0 = torso, p, offset
		w.Parent = p
		p.Parent = torso.Parent
		if shape == Enum.PartType.Ball then -- bola lisa → icosaedro abollado
			p.Transparency = 1
			LowPoly.blob(p.CFrame, size, { Color = color, Parent = p }, { jitter = 0.15, seed = 3 })
			LowPoly.attach(p, p)
		end
		return p
	end
	local skin = torso.Color:Lerp(Color3.fromRGB(120, 105, 95), 0.1 * level)
	torso.Color = skin
	head.Color = head.Color:Lerp(Color3.fromRGB(95, 80, 75), 0.08 * level)
	-- 1: cuello largo (2: además ladeado)
	local stretch = 1.4 + (if level >= 4 then 0.5 else 0)
	local tilt = if level >= 2 then CFrame.Angles(math.rad(10), 0, math.rad(32)) else CFrame.identity
	neckBase = CFrame.new(0, BODY.Y / 2 + 0.6 + stretch, 0.1) * tilt
	neck.C0 = neckBase
	head.CFrame = torso.CFrame * neckBase
	attach(Vector3.new(0.35, stretch + 0.4, 0.35), CFrame.new(0, BODY.Y / 2 + stretch / 2, 0.05), skin) -- cuello
	if level >= 3 then
		-- manchas de humedad, como de agua estancada
		local damp = Color3.fromRGB(70, 92, 88)
		for k = 1, 6 do
			local side = if k % 2 == 0 then 1 else -1
			attach(Vector3.new(0.55, 0.65, 0.1), CFrame.new(side * rng:NextInteger(0, 6) / 10, rng:NextInteger(-10, 10) / 10, side * 0.6), damp)
		end
	end
	if level >= 4 then
		for k = 1, 3 do -- brazos finos de más, en ángulos que no son de brazo
			local side = if k % 2 == 0 then 1 else -1
			local len = 2.2
			attach(Vector3.new(0.15, len, 0.15), CFrame.new(side * 0.85, 0.4 - k * 0.3, 0) * CFrame.Angles(math.rad(rng:NextInteger(-25, 25)), 0, math.rad(side * rng:NextInteger(15, 50))) * CFrame.new(0, -len / 2, 0), skin)
		end
	end
	if level >= 5 then
		local small = attach(Vector3.new(0.8, 0.8, 0.8), CFrame.new(0.75, BODY.Y / 2 + 0.3, 0.2) * CFrame.Angles(0, math.rad(40), math.rad(-60)), skin:Lerp(Color3.new(), 0.2), Enum.PartType.Ball)
		small.Name = "SecondHead"
		-- la cara borrosa: un parche claro casi transparente
		local blur = attach(Vector3.new(0.5, 0.5, 0.05), CFrame.new(0.75, BODY.Y / 2 + 0.3, -0.2) * CFrame.Angles(0, math.rad(40), math.rad(-60)), Color3.fromRGB(230, 220, 210))
		blur.Transparency = 0.55
	end
	return neckBase
end

-- Lo que se ve de Eco, con los colores finales (después de deformar).
local function dress(model: Model, torso: BasePart, head: BasePart, hollow: boolean)
	local skin = { Color = torso.Color, Parent = torso }
	LowPoly.frustum(torso.CFrame * CFrame.Angles(0, math.rad(36), 0), 5, 0.82, 0.62, BODY.Y, skin, true)
	for _, sx in { -1, 1 } do
		LowPoly.blob(torso.CFrame * CFrame.new(sx * 0.4, -BODY.Y / 2 + 0.1, -0.15), Vector3.new(0.6, 0.35, 0.8), skin, { detail = "octa" }) -- pie
	end
	-- La costura del cuello: puntadas oscuras alrededor (le prestaron la forma)
	local stitch = { Color = if hollow then Color3.fromRGB(60, 10, 10) else Color3.fromRGB(150, 120, 120), Parent = torso }
	for i = 0, 7 do
		local a = i / 8 * math.pi * 2
		LowPoly.part(stitch, { Size = Vector3.new(0.05, 0.16, 0.05), CFrame = torso.CFrame * CFrame.new(math.cos(a) * 0.6, BODY.Y / 2 - 0.08, math.sin(a) * 0.6) * CFrame.Angles(0, -a, math.rad(40)) })
	end
	LowPoly.attach(torso, torso)
	-- Bracitos en sus huesos (aletean al hablar)
	for _, sx in { -1, 1 } do
		local arm = Rig.bone(model, if sx < 0 then "ArmL" else "ArmR", torso, CFrame.new(sx * 0.82, 0.75, 0))
		local look = Instance.new("Model")
		look.Parent = model
		LowPoly.frustum(arm.CFrame * CFrame.new(sx * 0.1, -0.68, 0) * CFrame.Angles(0, 0, sx * math.rad(10)), 4, 0.12, 0.18, 1.4, { Color = torso.Color, Parent = look })
		Rig.dress(look, arm)
	end

	local face = { Color = head.Color, Parent = head }
	LowPoly.blob(head.CFrame, Vector3.one * 1.35, face, { jitter = 0.06, seed = 11 })
	local eyes = { Color = if hollow then Color3.fromRGB(150, 20, 20) else Color3.fromRGB(30, 24, 30), Parent = head }
	for _, sx in { -1, 1 } do
		LowPoly.part(eyes, { Size = Vector3.new(0.16, 0.22, 0.08), CFrame = head.CFrame * CFrame.new(sx * 0.22, 0.1, -0.58) })
		if not hollow then
			local blush = {}
			for i = 0, 5 do
				local a = i / 6 * 2 * math.pi
				table.insert(blush, Vector2.new(math.cos(a), math.sin(a)) * 0.12)
			end
			LowPoly.prism(blush, 0, head.CFrame * CFrame.new(sx * 0.38, -0.12, -0.55), { Color = Color3.fromRGB(255, 150, 180), Parent = head })
		end
	end
	LowPoly.attach(head, head)
	torso.Transparency = 1
	head.Transparency = 1
end

-- hollow: Eco después de mirar la Luna (oscuro, anclado, sin colisión).
-- Devuelve (modelo, raíz, cabeza, cuello, CFrame del cuello).
function CompanionLook.assemble(name: string, cf: CFrame, hollow: boolean, deformLevel: number): (Model, BasePart, BasePart, Motor6D, CFrame)
	local model = Instance.new("Model")
	model.Name = name
	model:SetAttribute("Rig", "eco")
	local root = Instance.new("Part")
	root.Name = "HumanoidRootPart"
	root.Size = BODY
	root.Transparency = 1
	root.Anchored = hollow
	root.CanCollide = not hollow
	root.CFrame = cf
	root.Parent = model
	model.PrimaryPart = root
	local torso = Rig.bone(model, "Torso", root, CFrame.identity, BODY, "Waddle")
	torso.Color = hollow and Color3.fromRGB(14, 14, 16) or Color3.fromRGB(222, 210, 180)
	local head = Instance.new("Part")
	head.Name = "Head"
	head.Shape = Enum.PartType.Ball
	head.Size = Vector3.new(1.3, 1.3, 1.3)
	head.Color = hollow and Color3.fromRGB(70, 70, 74) or torso.Color
	head.Material = Enum.Material.SmoothPlastic
	head.CanCollide, head.CanQuery, head.CanTouch, head.Massless = false, false, false, true
	head.CFrame = cf * NECK
	head.Parent = model
	local neck = Instance.new("Motor6D")
	neck.Name = "Neck"
	neck.Part0 = torso
	neck.Part1 = head
	neck.C0 = NECK
	neck.Parent = torso
	model.Parent = workspace -- antes de deformar: las partes nuevas se sueldan dentro del modelo
	local neckBase = applyDeform(torso, head, neck, deformLevel or 0)
	dress(model, torso, head, hollow)
	return model, root, head, neck, neckBase
end

return CompanionLook
