-- Silueta del hijo de Sol y la Luna.
-- Demasiado alto, flaco, encorvado. La carita de bebé (SurfaceGui) es demasiado chica para la cabeza.
-- La mandíbula cuelga. Las soldaduras llamadas "Twitch" las mueve client/CreatureFx.luau.
--
-- Low-poly: cada pieza es una Part invisible (el "hueso" que suelda y sacude la Twitch) con
-- su forma facetada soldada encima (Common.LowPoly). Las formas:
--   limb  prisma de 4 lados, se afina abajo torso  prisma de 5 lados
--   ball  icosaedro deformado (la cabeza)  box    caja biselada
--   claw  pirámide de 3 lados (dedos)      plain  la Part tal cual (costillas, boca, máscara)
--
-- silent = noche silenciosa: cara negra, sin humo ni luz.
-- create() no le pone Humanoid ni lo mete en el mundo: eso lo hace server/Creature.luau.
-- forCutscene() es el mismo cuerpo, anclado, para cuando el hijo se lleva a un NPC.

local ReplicatedStorage = game:GetService("ReplicatedStorage")

local LowPoly = require(ReplicatedStorage.Common.LowPoly)

local CreatureLook = {}

-- El Humanoid de la criatura usa este HipHeight para flotar (no tiene piernas de R15).
CreatureLook.HIP_HEIGHT = 2

local SKIN = Color3.fromRGB(14, 12, 14)
local MASK = Color3.fromRGB(236, 226, 212)

function CreatureLook.create(position: Vector3, silent: boolean): Model
	local m = Instance.new("Model")
	m.Name = "Criatura"

	local root = Instance.new("Part")
	root.Name = "HumanoidRootPart"
	root.Size = Vector3.new(2, 2, 1)
	root.Transparency = 1
	root.CanCollide = true
	root.CFrame = CFrame.new(position + Vector3.new(0, CreatureLook.HIP_HEIGHT + 1, 0))
	root.Parent = m

	-- offset relativo al root (Y = 0 está 3 studs sobre el suelo; -Z es el frente)
	local seed = 0
	local function piece(name: string, size: Vector3, offset: CFrame, color: Color3, twitch: boolean, shape: string?): Part
		local p = Instance.new("Part")
		p.Name = name
		p.Size = size
		p.Color = color
		p.Material = Enum.Material.SmoothPlastic
		p.CanCollide, p.CanQuery, p.CanTouch, p.Massless = false, false, false, true
		p.CFrame = root.CFrame * offset
		local weld = Instance.new("Weld")
		weld.Name = if twitch then "Twitch" else "Weld"
		weld.Part0, weld.Part1, weld.C0 = root, p, offset
		weld.Parent = p
		p.Parent = m

		shape = shape or "limb"
		if shape == "plain" then
			return p
		end
		p.Transparency = 1
		seed += 1
		local look = { Color = color, Material = Enum.Material.SmoothPlastic, Parent = p }
		local w = math.max(size.X, size.Z)
		if shape == "limb" then
			LowPoly.frustum(p.CFrame, 4, w * 0.38, w * 0.6, size.Y, look) -- más grueso arriba, en la articulación
		elseif shape == "torso" then
			LowPoly.frustum(p.CFrame * CFrame.Angles(0, math.rad(36), 0), 5, w * 0.58, w * 0.45, size.Y, look, true)
		elseif shape == "ball" then
			LowPoly.blob(p.CFrame, size, look, { jitter = 0.14, seed = seed })
		elseif shape == "claw" then
			LowPoly.frustum(p.CFrame, 3, 0.01, w * 0.9, size.Y, look) -- la punta abajo
		else -- box
			LowPoly.bevelBox(p.CFrame, size, math.min(size.X, size.Y, size.Z) * 0.3, look)
		end
		LowPoly.attach(p, p)
		return p
	end
	local rad = math.rad
	local function at(x, y, z, rx, rz)
		return CFrame.new(x, y, z) * CFrame.Angles(rad(rx or 0), 0, rad(rz or 0))
	end

	piece("Pelvis", Vector3.new(1.3, 0.8, 0.8), at(0, 0.4, 0.2), SKIN, false, "box")
	local spine = piece("Spine", Vector3.new(1, 2.6, 0.7), at(0, 1.9, 0, -20), SKIN, false, "torso")
	piece("Back", Vector3.new(1.4, 2.4, 0.9), at(0, 3.8, -0.9, -45), SKIN, true, "torso")
	piece("Shoulders", Vector3.new(2.8, 0.55, 0.7), at(0, 4.7, -1.7, -10), SKIN, false, "box")
	for i = 1, 4 do -- costillas que se marcan
		piece("Rib", Vector3.new(1.6, 0.12, 0.8), at(0, 2.4 + i * 0.5, -0.4 - i * 0.3, -30), Color3.fromRGB(32, 26, 28), false, "plain")
	end
	piece("Neck", Vector3.new(0.35, 1.3, 0.35), at(0, 5.3, -2.3, -55), SKIN, true)
	local head = piece("Head", Vector3.new(1.9, 1.9, 1.9), at(0, 5.9, -3, 0, 8), SKIN, false, "ball")
	local mask = piece("Face", Vector3.new(0.75, 0.85, 0.1), at(0, 6.05, -3.93, 0, 8), if silent then Color3.fromRGB(20, 20, 20) else MASK, true, "plain")
	mask.Transparency = 1 -- solo se ve la carita redonda de la SurfaceGui
	local gui = Instance.new("SurfaceGui")
	gui.Face = Enum.NormalId.Front
	gui.LightInfluence = 0.3
	gui.CanvasSize = Vector2.new(80, 90)
	gui.Parent = mask
	local function dot(x, y, w, h, color: Color3)
		local f = Instance.new("Frame")
		f.AnchorPoint = Vector2.new(0.5, 0.5)
		f.Position, f.Size = UDim2.fromScale(x, y), UDim2.fromScale(w, h)
		f.BackgroundColor3, f.BorderSizePixel = color, 0
		Instance.new("UICorner", f).CornerRadius = UDim.new(0.5, 0)
		f.Parent = gui
	end
	dot(0.5, 0.5, 1, 1, if silent then Color3.fromRGB(20, 20, 20) else MASK) -- carita redonda
	dot(0.32, 0.4, 0.18, 0.2, Color3.new(0, 0, 0)) -- ojos: dos huecos
	dot(0.68, 0.42, 0.16, 0.18, Color3.new(0, 0, 0))
	dot(0.5, 0.72, 0.12, 0.08, Color3.fromRGB(60, 10, 10)) -- boquita
	piece("Jaw", Vector3.new(0.8, 1.1, 0.35), at(0, 4.9, -3.4, 25), SKIN, true, "box")
	piece("Mouth", Vector3.new(0.6, 0.8, 0.2), at(0, 5.1, -3.65, 20), Color3.fromRGB(70, 0, 0), false, "plain")

	for _, sx in { -1, 1 } do
		piece("UpperArm", Vector3.new(0.3, 3.2, 0.3), at(sx * 1.5, 3.2, -1.9, 10, sx * 8), SKIN, true)
		piece("Forearm", Vector3.new(0.25, 3.2, 0.25), at(sx * 1.85, 0.1, -2.3, -15, sx * 4), SKIN, true)
		for f = -1, 1 do -- dedos larguísimos
			piece("Finger", Vector3.new(0.08, 1.3, 0.08), at(sx * 1.95 + f * 0.12, -2, -2.1 + f * 0.1, -10), SKIN, true, "claw")
		end
		piece("Thigh", Vector3.new(0.35, 2, 0.35), at(sx * 0.5, -0.5, 0.1, -25), SKIN, true)
		piece("Shin", Vector3.new(0.3, 2, 0.3), at(sx * 0.55, -2.1, 0.1, 25), SKIN, true)
	end

	if not silent then -- Noche silenciosa: negro absoluto, sin humo ni luz
		local smoke = Instance.new("ParticleEmitter")
		smoke.Color = ColorSequence.new(Color3.new(0, 0, 0))
		smoke.LightEmission = 0
		smoke.Size = NumberSequence.new(1.5, 4)
		smoke.Transparency = NumberSequence.new(0.4, 1)
		smoke.Lifetime = NumberRange.new(1, 2.5)
		smoke.Rate = 25
		smoke.Speed = NumberRange.new(0.5, 2)
		smoke.SpreadAngle = Vector2.new(180, 180)
		smoke.Parent = spine
		local rim = Instance.new("PointLight")
		rim.Color, rim.Range, rim.Brightness = Color3.fromRGB(140, 0, 0), 10, 2
		rim.Parent = head
		local hl = Instance.new("Highlight")
		hl.FillTransparency = 1
		hl.OutlineColor = Color3.fromRGB(90, 0, 0)
		hl.OutlineTransparency = 0.5
		hl.DepthMode = Enum.HighlightDepthMode.Occluded
		hl.Parent = m
	end
	m.PrimaryPart = root
	return m
end

-- Mismo aspecto, sin IA y sin padre. Se puede anclar y mover a mano (Npcs.luau).
function CreatureLook.forCutscene(position: Vector3): Model
	local m = CreatureLook.create(position, false)
	m.Name = "HijoDeSolYLuna"
	m.PrimaryPart.Anchored = true
	return m
end

return CreatureLook
