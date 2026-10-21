-- El Ahogado: piernas larguísimas, tronco doblado, cabeza colgando sin ojos con una boca
-- vertical negra, brazos que arrastran los dedos. Gotea rojo oscuro.
-- server/Sewer.luau lo mueve con PivotTo (la raíz "Root" es la única anclada). Este archivo lo
-- construye y le pone el gruñido.
--
-- Es un esqueleto de Common.Rig (atributo Rig = "drowned"): Common.Animator le da zancadas y le
-- bambolea la cabeza en cada cliente. Huesos: Hips · Spine · Head ("Neck") · ShoulderL/R ·
-- ElbowL/R · LegL/R ("HipL/R"). Los hombros y la cabeza nacen de un marco recto (sin la
-- inclinación del tronco), así girar en X los mueve hacia delante y atrás.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local LowPoly = require(ReplicatedStorage.Common.LowPoly)
local Rig = require(ReplicatedStorage.Common.Rig)
local Sfx = require(ReplicatedStorage.Common.Sfx)

local SewerChaser = {}

local PALE = Color3.fromRGB(200, 196, 184)
local BONE = Color3.fromRGB(150, 140, 128)
local CF, V3, rad = CFrame.new, Vector3.new, math.rad

-- Extremidad de 4 lados de a hasta b (en el espacio de `cf`), más fina en b.
local function limb(cf: CFrame, a: Vector3, b: Vector3, thick: number, color: Color3, parent: Instance)
	local along = cf * CFrame.lookAt((a + b) / 2, b) * CFrame.Angles(-math.pi / 2, 0, 0) -- eje Y de a hacia b
	LowPoly.frustum(along, 4, thick * 0.75, thick * 0.5, (b - a).Magnitude, { Color = color, Parent = parent })
end

local function drip(parent: Instance)
	local e = Instance.new("ParticleEmitter")
	e.Color = ColorSequence.new(Color3.fromRGB(80, 0, 0))
	e.Rate = 18
	e.Lifetime = NumberRange.new(0.8, 1.4)
	e.Speed = NumberRange.new(0.2, 0.6)
	e.Acceleration = Vector3.new(0, -25, 0)
	e.Size = NumberSequence.new(0.14, 0.05)
	e.LightEmission = 0
	e.EmissionDirection = Enum.NormalId.Bottom
	e.Parent = parent
end

function SewerChaser.create(playerName: string, pos: Vector3): Model
	local model = Instance.new("Model")
	model.Name = "Ahogado_" .. playerName
	model:SetAttribute("Rig", "drowned")
	local root = LowPoly.part({ Name = "Root", Transparency = 1, Parent = model }, { Size = Vector3.one, CFrame = CF(pos) })
	model.PrimaryPart = root

	local function bone(name: string, parent: BasePart, at: CFrame, joint: string?, build: (CFrame, Instance) -> ()): Part
		local b = Rig.bone(model, name, parent, at, nil, joint)
		local look = Instance.new("Model")
		look.Name = "Look" .. name
		look.Parent = model
		build(b.CFrame, look)
		Rig.dress(look, b)
		return b
	end

	local hips = bone("Hips", root, CF(0, 4.6, 0), nil, function(cf, look)
		LowPoly.blob(cf, V3(1.1, 0.6, 0.7), { Color = PALE, Parent = look }, { detail = "octa" })
	end)
	for _, sx in { -1, 1 } do -- piernas demasiado largas
		local tag = if sx < 0 then "L" else "R"
		bone("Leg" .. tag, hips, CF(sx * 0.45, 0, 0), "Hip" .. tag, function(cf, look)
			limb(cf, Vector3.zero, V3(-sx * 0.09, -4.6, 0.1), 0.32, PALE, look)
		end)
	end
	local spine = bone("Spine", hips, CFrame.Angles(rad(-42), 0, 0), nil, function(cf, look)
		LowPoly.frustum(cf * CF(0, 2.2, 0) * CFrame.Angles(0, rad(36), 0), 5, 0.5, 0.4, 4.4, { Color = PALE, Parent = look }, true)
		for k = 1, 5 do -- vértebras salidas
			LowPoly.blob(cf * CF(0, k * 0.8, 0.32), Vector3.one * 0.32, { Color = BONE, Parent = look }, { detail = "octa", jitter = 0.2, seed = k })
		end
	end)
	-- Marco recto en los hombros: deshace la inclinación del tronco
	local shoulders = CF(0, 4.2, 0) * CFrame.Angles(rad(42), 0, 0)
	local head = bone("Head", spine, shoulders, "Neck", function(cf, look)
		local center = cf * CF(0, 0.2, -0.9) * CFrame.Angles(rad(25), 0, rad(14))
		limb(cf, Vector3.zero, (CF(0, 0.2, -0.9) * CFrame.Angles(rad(25), 0, rad(14)) * CF(0, -0.5, 0)).Position, 0.25, PALE, look)
		LowPoly.blob(center, V3(0.85, 1.6, 0.85), { Color = Color3.fromRGB(210, 205, 194), Parent = look }, { jitter = 0.18, seed = 13 })
		LowPoly.part({ Color = Color3.new(0, 0, 0), Parent = look }, { Size = V3(0.1, 1.05, 0.05), CFrame = center * CF(0, -0.1, -0.44) }) -- la boca
	end)
	for _, sx in { -1, 1 } do -- brazos larguísimos que se arrastran por el suelo
		local tag = if sx < 0 then "L" else "R"
		local elbow = V3(sx * 0.6, -5.52, -0.59)
		local arm = bone("Arm" .. tag, spine, shoulders * CF(sx * 0.6, 0, 0), "Shoulder" .. tag, function(cf, look)
			limb(cf, Vector3.zero, elbow, 0.26, PALE, look)
		end)
		bone("Fore" .. tag, arm, CF(elbow), "Elbow" .. tag, function(cf, look)
			local wrist = V3(-sx * 0.2, -2.0, 1.8)
			limb(cf, Vector3.zero, wrist, 0.22, PALE, look)
			for f = -1, 1 do
				limb(cf, wrist, wrist + V3(f * 0.25 + sx * 0.1, 0, 1.3 + math.abs(f) * 0.3), 0.08, Color3.fromRGB(170, 160, 150), look)
			end
		end)
	end

	drip(spine)
	drip(head)
	local light = Instance.new("PointLight")
	light.Color = Color3.fromRGB(150, 20, 20)
	light.Range = 7
	light.Brightness = 0.35
	light.Parent = spine
	local growl = Sfx.make("drowned.growl", spine, { volume = 1.3, looped = true, min = 6, max = 70 })
	model.Parent = workspace
	growl:Play()
	return model
end

return SewerChaser
