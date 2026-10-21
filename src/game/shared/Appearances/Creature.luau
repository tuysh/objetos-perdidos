-- El hijo de Sol y la Luna (docs/lore.md y docs/direccion-arte.md, sección 4).
-- Casi el doble de alto que una persona, flaco, jorobado, con brazos que arrastran los dedos por
-- el suelo. Lleva una de las caras de Sol (una máscara de porcelana con rayos) que le quedó chica;
-- debajo cuelga una mandíbula negra con dientes de leche. Un babero rosa roto con un solecito,
-- medialunas plateadas en la espalda (es hijo de la Luna) y lágrimas negras bajo los ojos.
--
-- Es un esqueleto de Common.Rig (atributo Rig = "son"): Common.Animator lo hace cojear, correr a
-- cuatro patas, quedarse mirando con el cuello torcido y dar tirones, en cada cliente. Huesos:
--   Hips · Spine · Chest · Neck · Head · Jaw · ShoulderL/R · ElbowL/R · WristL/R · HipL/R · KneeL/R · AnkleL/R
-- Las partes "Eye" son de neón: el cliente las enrojece en la Luna roja.
--
-- silent = noche silenciosa: todo negro (también la máscara), sin humo ni luz.
-- create() no le pone Humanoid ni lo mete en el mundo: eso lo hace server/Creature.luau.
-- forCutscene() es el mismo cuerpo con la raíz anclada (cuando el hijo se lleva a un NPC).
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local LowPoly = require(ReplicatedStorage.Common.LowPoly)
local Rig = require(ReplicatedStorage.Common.Rig)

local CreatureLook = {}

-- El Humanoid flota con este HipHeight: la raíz (2 de alto) queda a 3 studs del suelo.
CreatureLook.HIP_HEIGHT = 2

local SKIN = Color3.fromRGB(24, 18, 32)
local KNOB = Color3.fromRGB(46, 34, 58)
local PORCELAIN = Color3.fromRGB(240, 234, 222)
local RAYS = Color3.fromRGB(232, 206, 128)
local MOON = Color3.fromRGB(206, 204, 236)
local BIB = Color3.fromRGB(246, 170, 196)
local TEETH = Color3.fromRGB(250, 246, 236)
local GUM = Color3.fromRGB(90, 8, 18)

local CF, V3, rad = CFrame.new, Vector3.new, math.rad
local function rx(a: number): CFrame
	return CFrame.Angles(rad(a), 0, 0)
end

-- Media luna hecha de cuadriláteros (el abanico de LowPoly.prism no sirve: es cóncava).
local function crescent(cf: CFrame, r: number, props)
	local outer, inner = {}, {}
	for i = 0, 5 do
		local a = rad(-110 + i * 44)
		table.insert(outer, cf * V3(math.cos(a) * r, math.sin(a) * r, 0))
		table.insert(inner, cf * V3(math.cos(a) * r * 0.72 + r * 0.32, math.sin(a) * r * 0.72, 0))
	end
	for i = 1, 5 do
		LowPoly.triangle(outer[i], outer[i + 1], inner[i + 1], props)
		LowPoly.triangle(outer[i], inner[i + 1], inner[i], props)
	end
end

function CreatureLook.create(position: Vector3, silent: boolean): Model
	local m = Instance.new("Model")
	m.Name = "Criatura"
	m:SetAttribute("Rig", "son")

	local root = Instance.new("Part")
	root.Name = "HumanoidRootPart"
	root.Size = V3(2, 2, 1)
	root.Transparency = 1
	root.CanCollide = true
	root.CFrame = CF(position + V3(0, CreatureLook.HIP_HEIGHT + 1, 0))
	root.Parent = m
	m.PrimaryPart = root

	local skin = if silent then Color3.new(0, 0, 0) else SKIN
	local knob = if silent then Color3.fromRGB(10, 10, 10) else KNOB
	-- Cada hueso con su forma: `build(cf, props)` dibuja en el CFrame del hueso; -Y va a lo largo
	local function bone(name: string, parent: BasePart, at: CFrame, build: (CFrame, any) -> ()): Part
		local b = Rig.bone(m, name, parent, at)
		local look = Instance.new("Model")
		look.Name = "Look" .. name
		look.Parent = m
		build(b.CFrame, look)
		Rig.dress(look, b)
		return b
	end
	local function props(color: Color3, parent: Instance, material: Enum.Material?)
		return { Color = color, Material = material or Enum.Material.SmoothPlastic, Parent = parent }
	end
	local function limb(cf: CFrame, length: number, r0: number, r1: number, parent: Instance)
		LowPoly.frustum(cf * CF(0, -length / 2, 0), 4, r1, r0, length, props(skin, parent))
		LowPoly.blob(cf, V3(r0, r0, r0) * 2.4, props(knob, parent), { detail = "octa", jitter = 0.2, seed = math.floor(length * 10) })
	end

	-- Tronco: cadera, espalda jorobada y pecho; el babero y las medialunas van en el pecho
	local hips = bone("Hips", root, CF(0, 0.6, 0.2), function(cf, look)
		LowPoly.bevelBox(cf, V3(1.4, 0.8, 0.9), 0.25, props(skin, look))
	end)
	local spine = bone("Spine", hips, CF(0, 0.3, 0) * rx(-20), function(cf, look)
		LowPoly.frustum(cf * CF(0, 1.2, 0) * CFrame.Angles(0, rad(36), 0), 5, 0.62, 0.78, 2.4, props(skin, look), true)
		for i = 1, 4 do -- costillas que se marcan
			LowPoly.part(props(knob, look), { Size = V3(1.5, 0.1, 0.25), CFrame = cf * CF(0, 0.6 + i * 0.4, -0.55) * rx(-15) })
		end
	end)
	local chest = bone("Chest", spine, CF(0, 2.4, 0) * rx(-30), function(cf, look)
		LowPoly.frustum(cf * CF(0, 0.75, 0) * CFrame.Angles(0, rad(36), 0), 5, 0.82, 0.62, 1.6, props(skin, look), true)
		LowPoly.bevelBox(cf * CF(0, 1.4, 0), V3(2.9, 0.5, 0.8), 0.2, props(skin, look))
		if not silent then
			-- Babero rosa, roto abajo, con un solecito
			local pts = { Vector2.new(-0.75, 0.45), Vector2.new(0.75, 0.45), Vector2.new(0.55, -0.25), Vector2.new(0.25, -0.45), Vector2.new(0, -0.3), Vector2.new(-0.3, -0.55), Vector2.new(-0.6, -0.2) }
			local front = cf * CF(0, 1.05, -0.78) * CFrame.Angles(rad(12), math.pi, 0)
			LowPoly.prism(pts, 0, front, props(BIB, look, Enum.Material.Fabric))
			LowPoly.prism(LowPoly.starPoints(8, 0.18, 0.1), 0, front * CF(0.1, 0.05, -0.03), props(RAYS, look))
			-- Medialunas en la espalda
			for i = 0, 2 do
				crescent(cf * CF(0, 0.2 + i * 0.55, 0.62 + i * 0.05) * CFrame.Angles(rad(-10), 0, rad(90)), 0.32 - i * 0.05, props(MOON, look, Enum.Material.Glass))
			end
		end
	end)

	-- Cuello largo y la cabeza: un bulbo oscuro con la cara de Sol, demasiado chica
	local neck = bone("Neck", chest, CF(0, 1.55, -0.1) * rx(-25), function(cf, look)
		limb(cf * rx(180), 1.3, 0.22, 0.18, look)
	end)
	local eyes = {}
	local head = bone("Head", neck, CF(0, 1.3, 0) * rx(75), function(cf, look)
		LowPoly.blob(cf * CF(0, 0.3, 0.15), V3(2.1, 2.4, 2.2), props(skin, look), { jitter = 0.12, seed = 17 })
		-- La máscara: un hexágono de porcelana con rayos de sol
		local face = cf * CF(0, 0.25, -1.0)
		local mask = if silent then Color3.fromRGB(14, 14, 14) else PORCELAIN
		LowPoly.prism(LowPoly.starPoints(6, 0.5, 0.45), 0.08, face * CFrame.Angles(0, 0, rad(30)), props(mask, look))
		if not silent then
			for i = 0, 9 do
				local a = i / 10 * math.pi * 2
				local dir = Vector2.new(math.cos(a), math.sin(a))
				local p0, p1 = dir * 0.5, dir * 0.78
				local side = Vector2.new(-dir.Y, dir.X) * 0.09
				LowPoly.triangle(face * V3(p0.X + side.X, p0.Y + side.Y, 0.02), face * V3(p0.X - side.X, p0.Y - side.Y, 0.02), face * V3(p1.X, p1.Y, 0.02), props(RAYS, look))
			end
		end
		-- Ojos: dos huecos con un puntito que brilla; lágrimas negras que bajan
		for _, sx in { -1, 1 } do
			LowPoly.part(props(Color3.new(0, 0, 0), look), { Size = V3(0.18, 0.22, 0.04), CFrame = face * CF(sx * 0.18, 0.08, -0.06) })
			local eye = LowPoly.part(props(if silent then Color3.new(0, 0, 0) else Color3.new(1, 1, 1), look, Enum.Material.Neon), {
				Name = "Eye",
				Size = V3(0.05, 0.05, 0.02),
				CFrame = face * CF(sx * 0.18, 0.1, -0.09),
			})
			table.insert(eyes, eye)
			if not silent then
				LowPoly.part(props(Color3.fromRGB(16, 12, 24), look), { Size = V3(0.05, 0.42, 0.03), CFrame = face * CF(sx * 0.18, -0.2, -0.07) * CFrame.Angles(0, 0, rad(sx * 6)) })
			end
		end
		LowPoly.part(props(Color3.fromRGB(60, 30, 40), look), { Size = V3(0.16, 0.03, 0.03), CFrame = face * CF(0, -0.22, -0.06) }) -- sonrisita pintada
	end)
	bone("Jaw", head, CF(0, -0.75, -0.45) * rx(20), function(cf, look)
		LowPoly.bevelBox(cf * CF(0, -0.45, -0.1), V3(0.95, 0.9, 0.5), 0.2, props(skin, look))
		LowPoly.part(props(GUM, look), { Size = V3(0.7, 0.65, 0.1), CFrame = cf * CF(0, -0.4, -0.36) })
		for k = -1.5, 1.5 do -- dientes de leche
			local x = k * 0.16
			LowPoly.triangle(cf * V3(x - 0.06, -0.08, -0.38), cf * V3(x + 0.06, -0.08, -0.38), cf * V3(x, -0.24, -0.4), props(TEETH, look))
		end
	end)

	-- Brazos larguísimos (los dedos arrastran) y piernas dobladas hacia atrás
	for _, side in { "L", "R" } do
		local sx = if side == "L" then -1 else 1
		local arm = bone("Shoulder" .. side, chest, CF(sx * 1.35, 1.35, 0) * rx(50) * CFrame.Angles(0, 0, rad(sx * 6)), function(cf, look)
			limb(cf, 3.0, 0.24, 0.18, look)
		end)
		local fore = bone("Elbow" .. side, arm, CF(0, -3.0, 0) * rx(-8), function(cf, look)
			limb(cf, 2.9, 0.2, 0.14, look)
		end)
		bone("Wrist" .. side, fore, CF(0, -2.9, 0), function(cf, look)
			LowPoly.blob(cf * CF(0, -0.15, 0), V3(0.45, 0.35, 0.3), props(knob, look), { detail = "octa" })
			for f = -1, 1 do -- tres dedos con la punta clara
				local finger = cf * CF(f * 0.13, -0.2, 0) * CFrame.Angles(rad(-8), 0, rad(f * 8))
				LowPoly.frustum(finger * CF(0, -0.6, 0), 3, 0.01, 0.06, 1.2, props(skin, look))
				LowPoly.part(props(if silent then skin else Color3.fromRGB(150, 140, 150), look), { Size = V3(0.04, 0.16, 0.04), CFrame = finger * CF(0, -1.12, 0) })
			end
		end)
		local thigh = bone("Hip" .. side, hips, CF(sx * 0.55, -0.1, 0) * rx(25), function(cf, look)
			limb(cf, 1.85, 0.28, 0.2, look)
		end)
		local shin = bone("Knee" .. side, thigh, CF(0, -1.85, 0) * rx(-52), function(cf, look)
			limb(cf, 1.85, 0.22, 0.14, look)
		end)
		bone("Ankle" .. side, shin, CF(0, -1.85, 0) * rx(27), function(cf, look)
			LowPoly.frustum(cf * CF(0, -0.12, -0.3) * rx(-90), 3, 0.2, 0.04, 0.8, props(skin, look)) -- pie en punta
		end)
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
		rim.Color, rim.Range, rim.Brightness = Color3.fromRGB(150, 20, 30), 12, 2
		rim.Parent = head
		local hl = Instance.new("Highlight")
		hl.FillTransparency = 1
		hl.OutlineColor = Color3.fromRGB(110, 10, 30)
		hl.OutlineTransparency = 0.45
		hl.DepthMode = Enum.HighlightDepthMode.Occluded
		hl.Parent = m
	end
	return m
end

-- Mismo aspecto, sin IA y sin padre, con la raíz anclada (Npcs.luau lo mueve a mano).
function CreatureLook.forCutscene(position: Vector3): Model
	local m = CreatureLook.create(position, false)
	m.Name = "HijoDeSolYLuna"
	m.PrimaryPart.Anchored = true
	return m
end

return CreatureLook
