-- Cuerpo de Eco: bloque + cabeza esférica, y las deformidades de la alcantarilla.
--
-- Niveles de deform (Companion.deform sube uno cada vez que se sale de abajo):
--   0  cuerpo normal
--   1  cuello estirado y cabeza ladeada
--   2  manchas y brazos de más
--   3  segunda cabeza (parte llamada "SecondHead")
--   4  todo lo anterior, más estirado
--
-- assemble() deja el modelo en Workspace, igual que antes: las partes nuevas se sueldan dentro.
-- No pone Humanoid, globos ni prompts. Eso sigue en server/Companion.luau.
--
-- Contrato: HumanoidRootPart, Head, y la soldadura del cuello guardada en el cuerpo.

local CompanionLook = {}

CompanionLook.HIP = 1
CompanionLook.BODY = Vector3.new(1.5, 2.5, 1)
CompanionLook.NECK = CFrame.new(0, CompanionLook.BODY.Y / 2 + 0.6, 0)

local BODY = CompanionLook.BODY
local NECK = CompanionLook.NECK

-- Devuelve el CFrame del cuello ya deformado y suelda las partes extra.
local function applyDeform(body: BasePart, head: BasePart, neck: Weld, level: number): CFrame
	local neckBase = NECK
	if level <= 0 then
		return neckBase
	end
	local function attach(size, offset: CFrame, color, shape)
		local p = Instance.new("Part")
		p.Size = size
		p.Color = color
		p.Material = Enum.Material.SmoothPlastic
		p.Shape = shape or Enum.PartType.Block
		p.CanCollide, p.CanQuery, p.CanTouch, p.Massless = false, false, false, true
		p.Anchored = body.Anchored
		p.CFrame = body.CFrame * offset
		local w = Instance.new("Weld")
		w.Part0, w.Part1, w.C0 = body, p, offset
		w.Parent = p
		p.Parent = body.Parent
		return p
	end
	local skin = body.Color:Lerp(Color3.fromRGB(120, 105, 95), 0.15 * level)
	body.Color = skin
	head.Color = head.Color:Lerp(Color3.fromRGB(95, 80, 75), 0.12 * level)
	local stretch = 0.8 * math.min(level, 3) + (level >= 4 and 0.6 or 0)
	neckBase = CFrame.new(0, BODY.Y / 2 + 0.6 + stretch, 0.15 * level) * CFrame.Angles(math.rad(8 * level), 0, math.rad(18 + 9 * level))
	neck.C0 = neckBase
	head.CFrame = body.CFrame * neckBase
	attach(Vector3.new(0.35, stretch + 0.4, 0.35), CFrame.new(0, BODY.Y / 2 + stretch / 2, 0.1 * level), skin) -- cuello
	if level >= 2 then
		local patch = Color3.fromRGB(58, 44, 40)
		for k = 1, 2 * level do
			local side = k % 2 == 0 and 1 or -1
			attach(Vector3.new(0.5, 0.6, 0.1), CFrame.new(side * math.random(0, 6) / 10, math.random(-10, 10) / 10, side * 0.52), patch)
		end
		for k = 1, level do -- brazos finos de más, en ángulos que no son de brazo
			local side = k % 2 == 0 and 1 or -1
			local len = 2 + level * 0.4
			attach(Vector3.new(0.15, len, 0.15), CFrame.new(side * 0.85, 0.4 - k * 0.3, 0) * CFrame.Angles(math.rad(math.random(-25, 25)), 0, math.rad(side * math.random(15, 50))) * CFrame.new(0, -len / 2, 0), skin)
		end
	end
	if level >= 3 then
		local small = attach(Vector3.new(0.7, 0.7, 0.7), CFrame.new(0.7, BODY.Y / 2 + 0.2, 0.2) * CFrame.Angles(0, math.rad(40), math.rad(-60)), skin:Lerp(Color3.new(), 0.25), Enum.PartType.Ball)
		small.Name = "SecondHead"
	end
	return neckBase
end

-- hollow: Eco después de mirar la Luna (oscuro, anclado, sin colisión).
function CompanionLook.assemble(name: string, cf: CFrame, hollow: boolean, deformLevel: number): (Model, BasePart, BasePart, Weld, CFrame)
	local model = Instance.new("Model")
	model.Name = name
	local body = Instance.new("Part")
	body.Name = "HumanoidRootPart"
	body.Size = BODY
	body.Color = hollow and Color3.fromRGB(14, 14, 16) or Color3.fromRGB(222, 210, 180)
	body.Material = Enum.Material.SmoothPlastic
	body.Anchored = hollow
	body.CanCollide = not hollow
	body.CFrame = cf
	body.Parent = model
	local head = Instance.new("Part")
	head.Name = "Head"
	head.Shape = Enum.PartType.Ball
	head.Size = Vector3.new(1.3, 1.3, 1.3)
	head.Color = hollow and Color3.fromRGB(70, 70, 74) or body.Color
	head.Material = Enum.Material.SmoothPlastic
	head.CanCollide = false
	head.CFrame = cf * NECK
	head.Parent = model
	local neck = Instance.new("Weld")
	neck.Part0 = body
	neck.Part1 = head
	neck.C0 = NECK
	neck.Parent = body
	model.PrimaryPart = body
	model.Parent = workspace -- antes de deformar: las partes nuevas se sueldan dentro del modelo
	local neckBase = applyDeform(body, head, neck, deformLevel or 0)
	return model, body, head, neck, neckBase
end

return CompanionLook
