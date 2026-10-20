-- El Ahogado: piernas largas, tronco doblado, cabeza colgando, brazos que arrastran.
-- server/Sewer.luau lo mueve. Este archivo solo lo construye y le pone el gruñido.
-- El modelo queda en Workspace, con PrimaryPart transparente llamado "Root".

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)

local SewerChaser = {}

local PALE = Color3.fromRGB(200, 196, 184)

local function part(parent, size, cf, color, material, name)
	local p = Instance.new("Part")
	p.Name = name or "Part"
	p.Size = size
	p.CFrame = cf
	p.Color = color
	p.Material = material or Enum.Material.SmoothPlastic
	p.Anchored = true
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.Parent = parent
	return p
end

local function ghost(p)
	p.CanCollide, p.CanQuery, p.CanTouch = false, false, false
	return p
end

-- Parte delgada de a hasta b (coordenadas locales del modelo)
local function limb(model, base: CFrame, a: Vector3, b: Vector3, thick: number, color)
	local mid = (a + b) / 2
	return ghost(part(model, Vector3.new(thick, thick, (b - a).Magnitude), base * CFrame.lookAt(mid, b), color or PALE))
end

function SewerChaser.create(playerName: string, pos: Vector3): Model
	local base = CFrame.new(pos)
	local model = Instance.new("Model")
	model.Name = "Ahogado_" .. playerName
	local root = ghost(part(model, Vector3.new(1, 1, 1), base, PALE, nil, "Root"))
	root.Transparency = 1
	model.PrimaryPart = root
	-- Piernas demasiado largas, tronco doblado hacia delante
	for _, sx in { -0.45, 0.45 } do
		limb(model, base, Vector3.new(sx, 0, 0.1), Vector3.new(sx * 0.8, 4.6, 0), 0.32)
	end
	local hip = CFrame.new(0, 4.6, 0) * CFrame.Angles(math.rad(-42), 0, 0)
	local torso = ghost(part(model, Vector3.new(0.9, 4.4, 0.55), base * hip * CFrame.new(0, 2.2, 0), PALE, nil, "Torso"))
	for k = 1, 5 do -- vértebras salidas
		ghost(part(model, Vector3.new(0.3, 0.3, 0.3), base * hip * CFrame.new(0, k * 0.8, 0.32), Color3.fromRGB(150, 140, 128), nil, "Spine")).Shape = Enum.PartType.Ball
	end
	local shoulder = (hip * CFrame.new(0, 4.2, 0)).Position
	-- Cabeza colgando, ladeada, sin ojos; solo una boca vertical negra
	local headCF = CFrame.new(shoulder + Vector3.new(0, 0.2, -0.9)) * CFrame.Angles(math.rad(25), 0, math.rad(14))
	local head = ghost(part(model, Vector3.new(0.85, 1.6, 0.85), base * headCF, Color3.fromRGB(210, 205, 194), nil, "Head"))
	limb(model, base, shoulder, (headCF * CFrame.new(0, -0.5, 0)).Position, 0.25)
	ghost(part(model, Vector3.new(0.1, 1.05, 0.05), head.CFrame * CFrame.new(0, -0.1, -0.44), Color3.new(0, 0, 0), nil, "Mouth"))
	-- Brazos larguísimos que se arrastran por el suelo
	for _, sx in { -1, 1 } do
		local a = shoulder + Vector3.new(sx * 0.6, 0, 0)
		local elbow = Vector3.new(sx * 1.2, 2.2, -3.4)
		local wrist = Vector3.new(sx * 1.0, 0.2, -1.6)
		limb(model, base, a, elbow, 0.26)
		limb(model, base, elbow, wrist, 0.22)
		for f = -1, 1 do
			limb(model, base, wrist, wrist + Vector3.new(f * 0.25 + sx * 0.1, 0, 1.3 + math.abs(f) * 0.3), 0.08, Color3.fromRGB(170, 160, 150))
		end
	end
	-- Goteo rojo oscuro
	for _, p in { torso, head } do
		local drip = Instance.new("ParticleEmitter")
		drip.Color = ColorSequence.new(Color3.fromRGB(80, 0, 0))
		drip.Rate = 18
		drip.Lifetime = NumberRange.new(0.8, 1.4)
		drip.Speed = NumberRange.new(0.2, 0.6)
		drip.Acceleration = Vector3.new(0, -25, 0)
		drip.Size = NumberSequence.new(0.14, 0.05)
		drip.LightEmission = 0
		drip.EmissionDirection = Enum.NormalId.Bottom
		drip.Parent = p
	end
	local light = Instance.new("PointLight")
	light.Color = Color3.fromRGB(150, 20, 20)
	light.Range = 7
	light.Brightness = 0.35
	light.Parent = torso
	local id, custom = Config.sound("Growl")
	local growl = Instance.new("Sound")
	growl.SoundId = id
	growl.Looped = true
	growl.Volume = 1.3
	growl.PlaybackSpeed = custom and 1 or 0.45
	growl.RollOffMinDistance = 6
	growl.RollOffMaxDistance = 70
	local dist = Instance.new("DistortionSoundEffect")
	dist.Level = 0.85
	dist.Parent = growl
	if not custom then
		local pitch = Instance.new("PitchShiftSoundEffect")
		pitch.Octave = 0.7
		pitch.Parent = growl
		local reverb = Instance.new("ReverbSoundEffect")
		reverb.DecayTime = 3
		reverb.Parent = growl
	end
	growl.Parent = torso
	model.Parent = workspace
	growl:Play()
	return model
end

return SewerChaser
