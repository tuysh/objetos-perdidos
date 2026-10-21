-- La tierra que se abre: la pala, el hoyo, los terrones que saltan en cada golpe, lo que sale
-- del hoyo y la explosión de una mina. Los hoyos son modelos low-poly encima del pasto (ya no
-- se abre el terreno de vóxeles). La lógica está en server/Digging.luau y server/Mines.luau.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")
local Debris = game:GetService("Debris")

local LowPoly = require(ReplicatedStorage.Common.LowPoly)

local DigLook = {}

local SOIL = Color3.fromRGB(150, 112, 104) -- tierra un poco malva, no café de Roblox
local DEEP = Color3.fromRGB(70, 48, 58)
local MOUND = Color3.fromRGB(176, 138, 122)

-- Pala con mango rosa, agarradera en D y hoja lila con un corazón. Tool listo para StarterPack.
-- A la medida del soñador (Common.Avatar): un poco más corta que una pala de verdad.
local S = 0.8

function DigLook.shovel(name: string): Tool
	local tool = Instance.new("Tool")
	tool.Name = name
	tool.CanBeDropped = false
	tool.GripPos = Vector3.new(0, 1.2, 0) -- se sujeta por arriba: la hoja queda abajo

	local handle = Instance.new("Part")
	handle.Name = "Handle"
	handle.Size = Vector3.new(0.3, 4 * S, 0.3)
	handle.Color = Color3.fromRGB(244, 176, 196)
	handle.Material = Enum.Material.Wood
	handle.CanCollide = false
	handle.CFrame = CFrame.identity
	handle.Parent = tool

	local grip = { Color = Color3.fromRGB(252, 240, 230), Material = Enum.Material.SmoothPlastic, Parent = tool }
	for _, x in { -0.35, 0.35 } do
		LowPoly.part(grip, { Size = Vector3.new(0.14, 0.7, 0.2) * S, CFrame = CFrame.new(x * S, 2.3 * S, 0) })
	end
	LowPoly.part(grip, { Size = Vector3.new(0.84, 0.16, 0.22) * S, CFrame = CFrame.new(0, 2.65 * S, 0) })
	local metal = { Color = Color3.fromRGB(210, 204, 236), Material = Enum.Material.Metal, Parent = tool }
	LowPoly.frustum(CFrame.new(0, -1.85 * S, 0), 6, 0.26 * S, 0.2 * S, 0.45 * S, metal, true)
	-- Hoja: pentágono con punta, apenas grueso
	local blade = {
		Vector2.new(-0.55, 0.45) * S, Vector2.new(0.55, 0.45) * S, Vector2.new(0.6, -0.3) * S,
		Vector2.new(0, -0.95) * S, Vector2.new(-0.6, -0.3) * S,
	}
	LowPoly.prism(blade, 0.08, CFrame.new(0, -2.55 * S, 0), metal)
	LowPoly.prism(LowPoly.heartPoints(0.4 * S), 0, CFrame.new(0, -2.45 * S, -0.06), { Color = Color3.fromRGB(255, 130, 170), Parent = tool })

	LowPoly.attach(tool, handle)
	return tool
end

-- Hoyo irregular sobre el suelo en `pos`, alineado a `normal`. `progress` de 0 a 1 lo agranda.
-- Misma semilla = misma forma, para que crezca sin cambiar de cara en cada golpe.
function DigLook.hole(pos: Vector3, normal: Vector3, progress: number, seed: number, parent: Instance): Model
	local model = Instance.new("Model")
	model.Name = "Hole"
	local rng = Random.new(seed)
	local r = 1.1 + 1.4 * progress
	local outer, inner = {}, {}
	for i = 0, 8 do
		local a = i / 9 * 2 * math.pi
		local k = 0.8 + rng:NextNumber() * 0.35
		local p = Vector2.new(math.cos(a), math.sin(a)) * r * k
		table.insert(outer, p)
		table.insert(inner, p * (0.45 + 0.2 * progress))
	end
	-- Plano del suelo: -Z local apunta hacia arriba (a lo largo de la normal)
	local ground = CFrame.lookAt(pos, pos + normal, Vector3.zAxis)
	LowPoly.prism(outer, 0, ground * CFrame.new(0, 0, -0.06), { Color = SOIL, Material = Enum.Material.Ground, Parent = model })
	LowPoly.prism(inner, 0, ground * CFrame.new(0, 0, -0.1), { Color = DEEP, Parent = model })
	for i = 1, 5 + math.floor(progress * 3) do
		local a = rng:NextNumber() * 2 * math.pi
		local d = r * (1 + rng:NextNumber() * 0.25)
		local at = ground * CFrame.new(math.cos(a) * d, math.sin(a) * d, -0.2) * CFrame.Angles(rng:NextNumber() * 6, rng:NextNumber() * 6, 0)
		LowPoly.blob(at, Vector3.new(0.7, 0.45, 0.6) * (0.8 + progress * 0.6), { Color = MOUND, Material = Enum.Material.Ground, Parent = model }, { detail = "octa", jitter = 0.25, seed = seed + i })
	end
	model.Parent = parent
	return model
end

-- Terrones que saltan del hoyo y caen. Son cubos girados: ya parecen piedritas low-poly.
function DigLook.burst(pos: Vector3, parent: Instance)
	for i = 1, 4 do
		local chunk = LowPoly.part({ Color = if i % 2 == 0 then SOIL else MOUND, Material = Enum.Material.Ground, Parent = parent }, {
			Size = Vector3.one * (0.35 + math.random() * 0.25),
			CFrame = CFrame.new(pos + Vector3.new(0, 0.3, 0)) * CFrame.Angles(math.random() * 6, math.random() * 6, math.random() * 6),
		})
		local out = Vector3.new(math.random() - 0.5, 0, math.random() - 0.5).Unit * (1 + math.random() * 1.5)
		local up = TweenService:Create(chunk, TweenInfo.new(0.25, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), {
			CFrame = CFrame.new(pos + out * 0.6 + Vector3.new(0, 1.6 + math.random(), 0)) * CFrame.Angles(math.random() * 6, math.random() * 6, 0),
		})
		local down = TweenService:Create(chunk, TweenInfo.new(0.35, Enum.EasingStyle.Quad, Enum.EasingDirection.In), {
			CFrame = CFrame.new(pos + out + Vector3.new(0, 0.1, 0)),
			Transparency = 1,
		})
		up.Completed:Connect(function()
			down:Play()
		end)
		up:Play()
		Debris:AddItem(chunk, 0.7)
	end
end

-- Lo que encontraste sube del hoyo girando y desaparece. `model` = Items.build(...).
function DigLook.reveal(model: Model, pos: Vector3, parent: Instance)
	local root = LowPoly.part({ Name = "RevealRoot", Transparency = 1, Parent = model }, { Size = Vector3.one * 0.2, CFrame = model:GetPivot() })
	LowPoly.attach(model, root)
	model.PrimaryPart = root
	local sparkle = Instance.new("ParticleEmitter")
	sparkle.Color = ColorSequence.new(Color3.fromRGB(255, 240, 200), Color3.fromRGB(255, 170, 210))
	sparkle.LightEmission = 1
	sparkle.Size = NumberSequence.new(0.35, 0)
	sparkle.Lifetime = NumberRange.new(0.5, 0.9)
	sparkle.Rate = 30
	sparkle.Speed = NumberRange.new(1.5, 3)
	sparkle.SpreadAngle = Vector2.new(180, 180)
	sparkle.Parent = root
	model.Parent = parent
	TweenService:Create(root, TweenInfo.new(1.4, Enum.EasingStyle.Back, Enum.EasingDirection.Out), {
		CFrame = CFrame.new(pos + Vector3.new(0, 3, 0)) * CFrame.Angles(0, math.pi * 0.9, 0), -- media vuelta: un CFrame no interpola más de 180°
	}):Play()
	Debris:AddItem(model, 2.6)
end

-- Explosión de mina: dos cubos de neón que crecen y se apagan, terrones y un hoyo que queda.
function DigLook.blast(pos: Vector3, parent: Instance)
	for i, color in { Color3.fromRGB(255, 150, 110), Color3.fromRGB(255, 110, 170) } do
		local flash = LowPoly.part({ Color = color, Material = Enum.Material.Neon, Parent = parent }, {
			Size = Vector3.one,
			CFrame = CFrame.new(pos + Vector3.new(0, 1, 0)) * CFrame.Angles(i, i * 0.7, 0.4),
		})
		TweenService:Create(flash, TweenInfo.new(0.45, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), {
			Size = Vector3.one * (7 - i),
			Transparency = 1,
		}):Play()
		Debris:AddItem(flash, 0.5)
	end
	DigLook.burst(pos, parent)
	DigLook.burst(pos, parent)
	local hole = DigLook.hole(pos, Vector3.yAxis, 1, math.random(1, 1e6), parent)
	Debris:AddItem(hole, 40)
end

return DigLook
