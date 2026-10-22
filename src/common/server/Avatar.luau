-- El soñador (docs/direccion-arte.md, secciones 4 y 9): el personaje de todos los jugadores en
-- los dos places, en vez del avatar de Roblox. Chibi low-poly en pijama con pantuflas de conejo.
-- El color del pijama, la piel, el pelo y el peinado salen del UserId: cada quien se ve siempre
-- igual y distinto de los demás.
--
-- Es un rig R15 de verdad (mismas partes, articulaciones y RigAttachments): las herramientas, los
-- gorros cosméticos (PlayerData) y Common.Animator funcionan como con un avatar normal. Las
-- partes con nombre de R15 son huesos invisibles; lo que se ve va soldado encima.
-- Avatar.ENABLED = false vuelve al avatar de Roblox (Common.Animator también lo anima).
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local StarterPlayer = game:GetService("StarterPlayer")

local LowPoly = require(ReplicatedStorage.Common.LowPoly)

local Avatar = {}

Avatar.ENABLED = true
Avatar.HIP_HEIGHT = 1.35 -- del suelo a la base del HumanoidRootPart (2 de alto)

local SKIN = {
	Color3.fromRGB(255, 226, 202),
	Color3.fromRGB(244, 198, 166),
	Color3.fromRGB(214, 160, 122),
	Color3.fromRGB(170, 116, 84),
	Color3.fromRGB(124, 84, 62),
	Color3.fromRGB(255, 214, 220),
}
local PAJAMAS = {
	Color3.fromRGB(255, 182, 206), -- rosa
	Color3.fromRGB(196, 182, 240), -- lavanda
	Color3.fromRGB(166, 224, 204), -- menta
	Color3.fromRGB(176, 206, 245), -- celeste
	Color3.fromRGB(255, 224, 150), -- mantequilla
	Color3.fromRGB(255, 198, 172), -- durazno
	Color3.fromRGB(226, 178, 236), -- lila
}
local HAIR = {
	Color3.fromRGB(74, 52, 46),
	Color3.fromRGB(40, 34, 42),
	Color3.fromRGB(132, 86, 62),
	Color3.fromRGB(236, 206, 142),
	Color3.fromRGB(255, 168, 200),
	Color3.fromRGB(186, 168, 240),
	Color3.fromRGB(242, 238, 232),
}
local SLIPPERS = {
	Color3.fromRGB(252, 246, 236),
	Color3.fromRGB(255, 214, 230),
	Color3.fromRGB(214, 236, 255),
}
local STYLES = { "plain", "pigtails", "bun", "sprout" }

local FIXED = {
	ink = Color3.fromRGB(60, 44, 56),
	white = Color3.fromRGB(255, 255, 255),
	cheek = Color3.fromRGB(255, 150, 180),
	cuff = Color3.fromRGB(252, 246, 236),
	slipperIn = Color3.fromRGB(255, 170, 196),
}

local V3, CF = Vector3.new, CFrame.new

-- Construye las piezas de `fn` dentro de `container` y les pone el atributo Paint.
local function painted(container: Instance, key: string, fn: () -> ())
	local seen = {}
	for _, c in container:GetChildren() do
		seen[c] = true
	end
	fn()
	for _, c in container:GetChildren() do
		if not seen[c] then
			c:SetAttribute("Paint", key)
			if FIXED[key] and c:IsA("BasePart") then
				c.Color = FIXED[key]
			end
		end
	end
end

local function look(container: Instance, material: Enum.Material?)
	return { Color = Color3.fromRGB(230, 230, 230), Material = material or Enum.Material.SmoothPlastic, Parent = container }
end

-- Gema: un cubo girado sobre dos ejes (manos, colitas, el chongo).
local function gem(cf: CFrame, size: number, props)
	LowPoly.part(props, { Size = Vector3.one * size, CFrame = cf * CFrame.Angles(math.rad(45), math.rad(45), 0) })
end

function Avatar.build(): Model
	local model = Instance.new("Model")
	model.Name = "StarterCharacter"

	local function bone(name: string, size: Vector3, cf: CFrame, collide: boolean?): Part
		local p = Instance.new("Part")
		p.Name = name
		p.Size = size
		p.CFrame = cf
		p.Transparency = 1
		p.CanCollide = collide == true
		p.CanQuery = collide == true
		p.Massless = not collide
		p.TopSurface, p.BottomSurface = Enum.SurfaceType.Smooth, Enum.SurfaceType.Smooth
		p.Parent = model
		return p
	end
	-- Articulación R15: Motor6D en la parte hija y los dos RigAttachment, con el pivote en `at`.
	local function joint(name: string, part0: BasePart, part1: BasePart, at: Vector3)
		local pivot = CF(at)
		local m = Instance.new("Motor6D")
		m.Name = name
		m.Part0, m.Part1 = part0, part1
		m.C0 = part0.CFrame:ToObjectSpace(pivot)
		m.C1 = part1.CFrame:ToObjectSpace(pivot)
		m.Parent = part1
		for _, pair in { { part0, m.C0 }, { part1, m.C1 } } do
			local a = Instance.new("Attachment")
			a.Name = name .. "RigAttachment"
			a.CFrame = pair[2]
			a.Parent = pair[1]
		end
	end

	-- Huesos con los nombres de R15 (pies en y = 0; el frente es -Z)
	local root = bone("HumanoidRootPart", V3(2, 2, 1), CF(0, Avatar.HIP_HEIGHT + 1, 0))
	root.Massless = false
	root.CanQuery = true
	local lower = bone("LowerTorso", V3(1.5, 0.6, 0.95), CF(0, 1.75, 0), true)
	local upper = bone("UpperTorso", V3(1.6, 1.25, 0.95), CF(0, 2.675, 0), true)
	local head = bone("Head", V3(1.9, 1.75, 1.75), CF(0, 4.175, 0), true)
	joint("Root", root, lower, V3(0, 1.75, 0))
	joint("Waist", lower, upper, V3(0, 2.05, 0))
	joint("Neck", upper, head, V3(0, 3.3, 0))

	local limbs = {}
	for _, side in { "Left", "Right" } do
		local sx = if side == "Left" then -1 else 1
		local arm = bone(side .. "UpperArm", V3(0.5, 0.72, 0.5), CF(sx * 1.0, 2.76, 0))
		local fore = bone(side .. "LowerArm", V3(0.46, 0.62, 0.46), CF(sx * 1.0, 2.09, 0))
		local hand = bone(side .. "Hand", V3(0.5, 0.42, 0.5), CF(sx * 1.0, 1.57, 0))
		local thigh = bone(side .. "UpperLeg", V3(0.6, 0.55, 0.6), CF(sx * 0.42, 1.205, 0))
		local shin = bone(side .. "LowerLeg", V3(0.55, 0.55, 0.55), CF(sx * 0.42, 0.655, 0))
		local foot = bone(side .. "Foot", V3(0.62, 0.36, 0.95), CF(sx * 0.42, 0.2, -0.12))
		joint(side .. "Shoulder", upper, arm, V3(sx * 1.0, 3.12, 0))
		joint(side .. "Elbow", arm, fore, V3(sx * 1.0, 2.4, 0))
		joint(side .. "Wrist", fore, hand, V3(sx * 1.0, 1.78, 0))
		joint(side .. "Hip", lower, thigh, V3(sx * 0.42, 1.48, 0))
		joint(side .. "Knee", thigh, shin, V3(sx * 0.42, 0.93, 0))
		joint(side .. "Ankle", shin, foot, V3(sx * 0.42, 0.38, 0))
		local grip = Instance.new("Attachment")
		grip.Name = side .. "GripAttachment"
		grip.CFrame = CF(0, -0.12, 0) * CFrame.Angles(math.rad(-90), 0, 0)
		grip.Parent = hand
		limbs[side] = { sx = sx, arm = arm, fore = fore, hand = hand, thigh = thigh, shin = shin, foot = foot }
	end
	for _, a in { { "HatAttachment", CF(0, 0.875, 0) }, { "HairAttachment", CF(0, 0.875, 0) }, { "FaceFrontAttachment", CF(0, 0, -0.88) } } do
		local att = Instance.new("Attachment")
		att.Name = a[1]
		att.CFrame = a[2]
		att.Parent = head
	end

	-- Lo que se ve, hueso por hueso (cada contenedor se suelda a su hueso)
	local function dress(bonePart: BasePart, build: (Model) -> ())
		local container = Instance.new("Model")
		container.Name = "Look" .. bonePart.Name
		container.Parent = model
		build(container)
		LowPoly.attach(container, bonePart)
	end

	-- Cabeza: prisma de 6 caras (una mira al frente: ahí va la cara) con pirámides arriba y abajo
	dress(head, function(c)
		local h = CF(0, 4.175, 0)
		local R = 0.95
		local front = -R * math.cos(math.pi / 6) -- plano de la cara
		painted(c, "skin", function()
			LowPoly.band(h, 6, R, 0.9, look(c), 0.12)
			LowPoly.frustum(h * CF(0, 0.6, 0), 6, R, 0, 0.3, look(c))
			LowPoly.frustum(h * CF(0, -0.65, 0), 6, 0, R, 0.4, look(c))
		end)
		painted(c, "hair", function()
			LowPoly.band(h * CF(0, 0.38, 0.03), 6, R * 1.07, 0.34, look(c, Enum.Material.Fabric), 0.1)
			LowPoly.frustum(h * CF(0, 0.75, 0.03), 6, R * 1.07, 0, 0.42, look(c, Enum.Material.Fabric))
			LowPoly.part(look(c, Enum.Material.Fabric), { Size = V3(1.5, 0.85, 0.2), CFrame = h * CF(0, 0.05, 0.86) })
			for _, x in { -0.22, 0, 0.22 } do -- flequillo
				LowPoly.triangle(h * V3(x - 0.14, 0.48, front - 0.04), h * V3(x + 0.14, 0.48, front - 0.04), h * V3(x, 0.24, front - 0.04), look(c, Enum.Material.Fabric))
			end
		end)
		-- Peinados: todos están; Avatar.paint deja ver solo el de cada quien
		local styles = {
			pigtails = function(p)
				for _, sx in { -1, 1 } do
					gem(h * CF(sx * 1.05, 0.05, 0.25), 0.42, p)
				end
			end,
			bun = function(p)
				gem(h * CF(0, 1.05, 0.2), 0.48, p)
			end,
			sprout = function(p)
				LowPoly.triangle(h * V3(-0.05, 0.95, 0), h * V3(0.08, 0.95, 0), h * V3(0.28, 1.45, -0.1), p)
			end,
		}
		for name, fn in styles do
			local seen = {}
			for _, part in c:GetChildren() do
				seen[part] = true
			end
			fn(look(c, Enum.Material.Fabric))
			for _, part in c:GetChildren() do
				if not seen[part] then
					part:SetAttribute("Paint", "hair")
					part:SetAttribute("HairStyle", name)
					part.Transparency = 1 -- Avatar.paint muestra el de cada quien
				end
			end
		end
		-- La cara: ojos con brillo, boca chiquita y cachetes en las caras de los lados
		painted(c, "ink", function()
			for _, sx in { -1, 1 } do
				LowPoly.part(look(c), { Size = V3(0.17, 0.27, 0.06), CFrame = h * CF(sx * 0.2, 0.0, front - 0.02) })
			end
			LowPoly.part(look(c), { Size = V3(0.13, 0.035, 0.04), CFrame = h * CF(0, -0.27, front - 0.01) })
		end)
		painted(c, "white", function()
			for _, sx in { -1, 1 } do
				LowPoly.part(look(c), { Size = V3(0.06, 0.06, 0.03), CFrame = h * CF(sx * 0.2 + 0.04, 0.07, front - 0.055) * CFrame.Angles(0, 0, math.rad(45)) })
			end
		end)
		painted(c, "cheek", function()
			for _, sx in { -1, 1 } do
				local n = V3(sx * math.sin(math.pi / 3), 0, -math.cos(math.pi / 3)) -- cara de al lado
				local at = h.Position + n * (-front + 0.01) + V3(0, -0.18, 0)
				LowPoly.part(look(c), { Size = V3(0.16, 0.16, 0.03), CFrame = CFrame.lookAt(at, at + n) * CFrame.Angles(0, 0, math.rad(45)) })
			end
		end)
	end)

	-- Pijama: torso de 6 caras con una estrellita al frente, cuello y tapa de hombros
	dress(upper, function(c)
		local t = CF(0, 2.675, 0)
		painted(c, "pj", function()
			LowPoly.band(t, 6, 0.86, 1.25, look(c, Enum.Material.Fabric), 0.12)
			LowPoly.frustum(t * CF(0, 0.7, 0), 6, 0.86, 0.3, 0.16, look(c, Enum.Material.Fabric))
		end)
		painted(c, "pjDark", function()
			local front = -0.86 * math.cos(math.pi / 6) - 0.02
			for _, r in { 0, 90 } do
				LowPoly.part(look(c), { Size = V3(0.06, 0.34, 0.03), CFrame = t * CF(0.12, 0.12, front) * CFrame.Angles(0, 0, math.rad(r + 45)) })
			end
		end)
		painted(c, "skin", function()
			LowPoly.part(look(c), { Size = V3(0.42, 0.25, 0.42), CFrame = t * CF(0, 0.7, 0) })
		end)
	end)
	dress(lower, function(c)
		local p = CF(0, 1.75, 0)
		painted(c, "pants", function()
			LowPoly.band(p, 6, 0.84, 0.6, look(c, Enum.Material.Fabric), 0.12)
			LowPoly.frustum(p * CF(0, -0.38, 0), 6, 0.5, 0.84, 0.16, look(c, Enum.Material.Fabric))
		end)
		painted(c, "cuff", function()
			LowPoly.band(p * CF(0, 0.28, 0), 6, 0.88, 0.08, look(c, Enum.Material.Fabric), 0.1)
		end)
	end)

	-- Brazos, piernas y pantuflas de conejo
	for _, l in limbs do
		local sx = l.sx
		dress(l.arm, function(c)
			painted(c, "pj", function()
				LowPoly.part(look(c, Enum.Material.Fabric), { Size = V3(0.48, 0.74, 0.48), CFrame = CF(sx * 1.0, 2.76, 0) })
			end)
		end)
		dress(l.fore, function(c)
			painted(c, "pj", function()
				LowPoly.part(look(c, Enum.Material.Fabric), { Size = V3(0.44, 0.6, 0.44), CFrame = CF(sx * 1.0, 2.1, 0) })
			end)
			painted(c, "cuff", function()
				LowPoly.part(look(c, Enum.Material.Fabric), { Size = V3(0.5, 0.1, 0.5), CFrame = CF(sx * 1.0, 1.82, 0) })
			end)
		end)
		dress(l.hand, function(c)
			painted(c, "skin", function()
				gem(CF(sx * 1.0, 1.58, 0), 0.36, look(c))
			end)
		end)
		dress(l.thigh, function(c)
			painted(c, "pants", function()
				LowPoly.part(look(c, Enum.Material.Fabric), { Size = V3(0.56, 0.58, 0.56), CFrame = CF(sx * 0.42, 1.2, 0) })
			end)
		end)
		dress(l.shin, function(c)
			painted(c, "pants", function()
				LowPoly.part(look(c, Enum.Material.Fabric), { Size = V3(0.52, 0.5, 0.52), CFrame = CF(sx * 0.42, 0.68, 0) })
			end)
			painted(c, "cuff", function()
				LowPoly.part(look(c, Enum.Material.Fabric), { Size = V3(0.58, 0.1, 0.58), CFrame = CF(sx * 0.42, 0.43, 0) })
			end)
		end)
		dress(l.foot, function(c)
			local f = CF(sx * 0.42, 0.2, -0.12)
			painted(c, "slipper", function()
				LowPoly.bevelBox(f, V3(0.64, 0.36, 0.98), 0.14, look(c, Enum.Material.Fabric))
				for _, ex in { -0.14, 0.14 } do -- orejas de conejo
					LowPoly.part(look(c, Enum.Material.Fabric), { Size = V3(0.12, 0.42, 0.06), CFrame = f * CF(ex, 0.36, -0.22) * CFrame.Angles(math.rad(-20), 0, math.rad(ex * -60)) })
				end
			end)
			painted(c, "slipperIn", function()
				for _, ex in { -0.14, 0.14 } do
					LowPoly.part(look(c), { Size = V3(0.06, 0.28, 0.02), CFrame = f * CF(ex, 0.36, -0.255) * CFrame.Angles(math.rad(-20), 0, math.rad(ex * -60)) })
				end
				LowPoly.part(look(c), { Size = V3(0.08, 0.06, 0.04), CFrame = f * CF(0, 0.05, -0.5) })
			end)
			painted(c, "ink", function()
				for _, ex in { -0.12, 0.12 } do
					LowPoly.part(look(c), { Size = V3(0.05, 0.07, 0.02), CFrame = f * CF(ex, 0.11, -0.495) })
				end
			end)
		end)
	end

	local humanoid = Instance.new("Humanoid")
	humanoid.RigType = Enum.HumanoidRigType.R15
	humanoid.AutomaticScalingEnabled = false
	humanoid.HipHeight = Avatar.HIP_HEIGHT
	humanoid.BreakJointsOnDeath = false -- se desploma (Common.Animator), no se despedaza
	humanoid.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
	humanoid.HealthDisplayType = Enum.HumanoidHealthDisplayType.AlwaysOff
	humanoid.Parent = model
	model.PrimaryPart = root
	model:SetAttribute("Dreamer", true)
	return model
end

-- Colores y peinado de cada quien, siempre los mismos para el mismo UserId.
function Avatar.paint(character: Model, userId: number)
	local rng = Random.new(math.abs(userId) * 7 + 13)
	local pj = PAJAMAS[rng:NextInteger(1, #PAJAMAS)]
	local colors = {
		skin = SKIN[rng:NextInteger(1, #SKIN)],
		pj = pj,
		pjDark = pj:Lerp(FIXED.ink, 0.35),
		pants = pj:Lerp(Color3.new(1, 1, 1), 0.4),
		hair = HAIR[rng:NextInteger(1, #HAIR)],
		slipper = SLIPPERS[rng:NextInteger(1, #SLIPPERS)],
	}
	local style = STYLES[rng:NextInteger(1, #STYLES)]
	character:SetAttribute("Tint", pj) -- su color en el mapa (client/MapUi)
	for _, d in character:GetDescendants() do
		if d:IsA("BasePart") then
			local key = d:GetAttribute("Paint")
			if key and colors[key] then
				d.Color = colors[key]
			end
			local hairStyle = d:GetAttribute("HairStyle")
			if hairStyle then
				d.Transparency = if hairStyle == style then 0 else 1
			end
		end
	end
end

function Avatar.start()
	if not Avatar.ENABLED then
		return
	end
	local ok, template = pcall(Avatar.build)
	if not ok then
		warn("[Avatar] no se pudo armar el soñador; se usan los avatares de Roblox:", template)
		return
	end
	template.Parent = StarterPlayer
	StarterPlayer.LoadCharacterAppearance = false
	local function hook(player: Player)
		player.CharacterAdded:Connect(function(character)
			Avatar.paint(character, player.UserId)
		end)
		if player.Character then
			Avatar.paint(player.Character, player.UserId)
		end
	end
	Players.PlayerAdded:Connect(hook)
	for _, player in Players:GetPlayers() do
		hook(player)
	end
end

return Avatar
