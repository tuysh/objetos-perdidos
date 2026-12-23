-- Animación procedural (docs/direccion-arte.md, sección 5). Corre en cada cliente y escribe
-- Motor6D.Transform, que no se replica: cada quien anima lo que ve y el servidor solo mueve la raíz.
--   Jugadores (R15 o R6; el soñador de Common.Avatar es R15): pasitos con rebote, respirar, mirar
--     alrededor, saltar encogido, caer "flotando", aterrizar aplastado, sostener la herramienta,
--     el golpe de pala (atributo DigAt del personaje) y desplomarse al morir. Los pasos suenan
--     cuando el pie toca el suelo, según lo que pisa.
--   Modelos con el atributo Rig (sus articulaciones las arma cada apariencia con Common.Rig):
--     "son"      el hijo (atributo Mode: "chase" | "stare" | …): cojea, corre a cuatro patas, se
--                queda mirando con el cuello torcido; pasos, mandíbula, llanto de bebé y risita
--     "eco"      saltitos de muñeco y bracitos que aletean al hablar
--     "npc"      respira, sigue al jugador con la cabeza, camina rígido (atributo Style)
--     "drowned"  el Ahogado: zancadas largas y la cabeza que se bambolea
-- Lo que está a más de FAR studs de la cámara no se anima.
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")

local Sfx = require(script.Parent.Sfx)

local Animator = {}

local FAR = 260
local NEAR = 120
local TAU = math.pi * 2
local sin, cos, abs, clamp, exp, max = math.sin, math.cos, math.abs, math.clamp, math.exp, math.max
local Angles = CFrame.Angles
local ID = CFrame.identity

local player = Players.LocalPlayer
local rigs = {} -- [Model] = estado
local rng = Random.new()
local params = RaycastParams.new()
params.FilterType = Enum.RaycastFilterType.Exclude

local function approach(cur: number, target: number, rate: number, dt: number): number
	return cur + (target - cur) * (1 - exp(-rate * dt))
end

local function scan(st)
	st.j = {}
	for _, d in st.model:GetDescendants() do
		if d:IsA("Motor6D") then
			st.j[d.Name] = d
		end
	end
	st.scannedAt = os.clock()
end

local function set(st, name: string, cf: CFrame)
	local j = st.j[name]
	if j and j.Parent then
		j.Transform = cf
	end
end

-- Paso: lo que suena depende de lo que pisa (pasto del campo, madera, alfombra, azulejo).
local TILE = { Marble = true, Granite = true, Slate = true, Concrete = true, Glass = true, Pebble = true, CeramicTiles = true, Ice = true, Metal = true, DiamondPlate = true, SmoothPlastic = true, Plastic = true, Neon = true }
local function step(st, volume: number)
	params.FilterDescendantsInstances = { st.model }
	local hit = workspace:Raycast(st.root.Position, Vector3.new(0, -9, 0), params)
	local name, speed = "step.grass", 1
	if hit then
		local mat = hit.Material.Name
		if hit.Instance:GetAttribute("ShallowWater") then
			name, speed, volume = "splash", 1.47, volume * 0.48
		elseif mat == "Asphalt" then
			name, speed = "step.tile", 0.71
		elseif mat == "Sand" then
			speed = 0.74
		elseif hit.Instance:FindFirstAncestor("Ground") then
			name = "step.grass"
		elseif mat == "Wood" or mat == "WoodPlanks" or mat == "Cardboard" then
			name = "step.wood"
		elseif mat == "Fabric" or mat == "Carpet" or mat == "Leather" or mat == "Rubber" then
			name = "step.fabric"
		elseif TILE[mat] then
			name = "step.tile"
		end
	end
	Sfx.at(st.root, name, { volume = volume, speed = speed, vary = 0.08, min = if st.isLocal then 10 else 6, max = 50 })
end

-- Cambió de pie (dos veces por ciclo): true si toca suena el paso.
local function footfall(st): boolean
	local q = math.floor((st.phase + math.pi / 2) / math.pi)
	if q ~= st.stepQ then
		st.stepQ = q
		return true
	end
	return false
end

local function flatSpeed(v: Vector3): number
	return Vector3.new(v.X, 0, v.Z).Magnitude
end

---------------------------------------------------------------------------------------------
-- Jugadores
---------------------------------------------------------------------------------------------

local function humanoidStep(st, dt: number, now: number)
	local root, hum = st.root, st.humanoid
	local v = st.vel
	local speed = flatSpeed(v)
	local dead = hum.Health <= 0

	local grounded = true
	if st.near then
		params.FilterDescendantsInstances = { st.model }
		grounded = workspace:Raycast(root.Position, Vector3.new(0, -st.reach, 0), params) ~= nil
	end
	if grounded then
		if st.airT > 0.3 and not dead then
			st.land = clamp(-st.fall / 45, 0.35, 1)
			Sfx.at(root, "land", { volume = 0.15 + 0.3 * st.land, max = 40 })
		end
		st.airT, st.fall = 0, 0
	else
		if st.wasGrounded and v.Y > 6 and not dead then
			Sfx.at(root, "jump", { volume = 0.25, vary = 0.08, max = 40 })
		end
		st.airT += dt
		st.fall = math.min(st.fall, v.Y)
	end
	st.wasGrounded = grounded

	st.air = approach(st.air, if grounded then 0 else 1, 12, dt)
	st.move = approach(st.move, if grounded then clamp(speed / 15, 0, 1.25) else 0, 9, dt)
	if grounded then
		st.phase += dt * speed / st.stride * TAU
	end
	local m, a = st.move, st.air
	local s, c = sin(st.phase), cos(st.phase)
	local idle = clamp(1 - m * 2.5, 0, 1) * (1 - a)

	-- Caminar: piernas, rodillas que se doblan al levantar el pie, brazos opuestos
	local hipL, hipR = 0.7 * m * s, -0.7 * m * s
	local kneeL = -(0.12 * m + 0.95 * m * max(0, c))
	local kneeR = -(0.12 * m + 0.95 * m * max(0, -c))
	local armL, armR = -0.55 * m * s, 0.55 * m * s
	local rollL, rollR = -0.07, 0.07
	local elbowL, elbowR = 0.2 + 0.25 * m, 0.2 + 0.25 * m
	local bob = 0.11 * m * (abs(c) - 0.6)
	local lean = -0.09 * m
	local twist = 0.14 * m * s
	local sway = 0.04 * m * s

	-- Quieto: respira, mira alrededor y a veces ladea la cabeza como si oyera algo
	local breathe = sin(now * 1.8 + st.seed) * 0.03 * idle
	if now > st.nextTilt then
		st.nextTilt = now + rng:NextNumber(6, 12)
		st.tiltGoal = (rng:NextNumber() * 2 - 1) * 0.35
		st.tiltUntil = now + rng:NextNumber(1.2, 2.2)
	end
	st.tilt = approach(st.tilt, if now < st.tiltUntil then st.tiltGoal * idle else 0, 3.5, dt)
	local look = (sin(now * 0.31 + st.seed) * 0.3 + sin(now * 0.83) * 0.08) * idle
	local nod = 0.04 * m * cos(2 * st.phase) - 0.03 * idle * sin(now * 1.8 + st.seed)
	armL += 0.04 * idle * sin(now * 1.8 + st.seed)
	armR -= 0.04 * idle * sin(now * 1.8 + st.seed)

	-- En el aire: encogido; si la caída dura, flota con los brazos abiertos
	local float = clamp((st.airT - 0.45) / 0.5, 0, 1) * a
	hipL, hipR = hipL * (1 - a) + 0.6 * a, hipR * (1 - a) + 0.25 * a
	kneeL = kneeL * (1 - a) - 1.0 * a + 0.6 * float
	kneeR = kneeR * (1 - a) - 0.5 * a + 0.3 * float
	armL, armR = armL * (1 - a) - 0.3 * a, armR * (1 - a) - 0.3 * a
	rollL -= 0.5 * a + 1.1 * float
	rollR += 0.5 * a + 1.1 * float
	elbowL += 0.3 * a
	elbowR += 0.3 * a
	nod += 0.15 * a - 0.25 * float

	-- Aterrizaje aplastado
	st.land = max(0, st.land - dt * 3.5)
	local sq = st.land
	bob -= 0.32 * sq
	kneeL -= 0.9 * sq
	kneeR -= 0.9 * sq
	hipL += 0.45 * sq
	hipR += 0.45 * sq
	lean -= 0.15 * sq

	-- La herramienta en la mano derecha
	local tool = st.model:FindFirstChildOfClass("Tool")
	st.hold = approach(st.hold, if tool then 1 else 0, 10, dt)
	armR = armR * (1 - st.hold * 0.85) + 1.7 * st.hold
	elbowR = elbowR * (1 - st.hold) + 0.15 * st.hold
	rollR *= 1 - st.hold

	-- Golpe de pala: levanta, golpea (suena) y vuelve
	local waistDig = 0
	if st.digT then
		st.digT += dt
		local u = st.digT / 0.42
		local sh
		if u < 0.35 then
			sh = 0.9 * (u / 0.35)
			waistDig = 0.15 * (u / 0.35)
		elseif u < 0.55 then
			local k = (u - 0.35) / 0.2
			sh = 0.9 - 2.4 * k
			waistDig = 0.15 - 0.55 * k
		else
			local k = 1 - (u - 0.55) / 0.45
			sh = -1.5 * k
			waistDig = -0.4 * k
		end
		armR += sh
		armL += sh * 0.5
		kneeL -= 0.3 * max(0, -waistDig)
		kneeR -= 0.3 * max(0, -waistDig)
		if not st.digHit and u >= 0.5 then
			st.digHit = true
			Sfx.at(root, "dig.hit", { volume = 0.8, vary = 0.06, max = 70 })
		end
		if u >= 1 then
			st.digT, st.digHit = nil, false
		end
	end

	-- Muerto: se desploma de rodillas, la cabeza cae
	st.dead = approach(st.dead, if dead then 1 else 0, 5, dt)
	local d = st.dead
	if d > 0.001 then
		kneeL, kneeR = kneeL * (1 - d) - 1.5 * d, kneeR * (1 - d) - 1.5 * d
		hipL, hipR = hipL * (1 - d) + 1.3 * d, hipR * (1 - d) + 1.3 * d
		lean = lean * (1 - d) - 0.6 * d
		nod = nod * (1 - d) - 0.5 * d
		armL, armR = armL * (1 - d) + 0.3 * d, armR * (1 - d) + 0.3 * d
		bob = bob * (1 - d) - 1.0 * d
	end

	if st.r6 then
		set(st, "Left Hip", Angles(0, 0, -hipL))
		set(st, "Right Hip", Angles(0, 0, hipR))
		set(st, "Left Shoulder", Angles(0, 0, -armL))
		set(st, "Right Shoulder", Angles(0, 0, armR))
	else
		set(st, "Root", CFrame.new(0, bob, 0) * Angles(0, twist * 0.3, sway))
		set(st, "Waist", Angles(lean + breathe + waistDig, -twist, 0))
		set(st, "Neck", Angles(nod, look - twist * 0.5, st.tilt))
		set(st, "LeftHip", Angles(hipL, 0, 0))
		set(st, "RightHip", Angles(hipR, 0, 0))
		set(st, "LeftKnee", Angles(kneeL, 0, 0))
		set(st, "RightKnee", Angles(kneeR, 0, 0))
		set(st, "LeftAnkle", Angles(-0.6 * (hipL + kneeL), 0, 0))
		set(st, "RightAnkle", Angles(-0.6 * (hipR + kneeR), 0, 0))
		set(st, "LeftShoulder", Angles(armL, 0, rollL))
		set(st, "RightShoulder", Angles(armR, 0, rollR))
		set(st, "LeftElbow", Angles(elbowL, 0, 0))
		set(st, "RightElbow", Angles(elbowR, 0, 0))
	end

	if grounded and m > 0.25 and not dead and footfall(st) then
		step(st, (if st.isLocal then 0.3 else 0.4) * clamp(m, 0.5, 1))
	end
end

---------------------------------------------------------------------------------------------
-- El hijo de Sol y la Luna
---------------------------------------------------------------------------------------------

local TWITCH = { "Neck", "Head", "ShoulderL", "ShoulderR", "ElbowL", "ElbowR", "Chest", "WristL", "WristR" }

local function sonStep(st, dt: number, now: number)
	local speed = flatSpeed(st.vel)
	local mode = st.model:GetAttribute("Mode")
	st.chase = approach(st.chase, if mode == "chase" then 1 else 0, 3, dt)
	st.stare = approach(st.stare, if mode == "stare" or (mode == "chase" and speed < 0.6) then 1 else 0, 2.5, dt)
	st.move = approach(st.move, clamp(speed / 12, 0, 1.6), 6, dt)
	st.phase += dt * speed / (8 - 2 * st.chase) * TAU
	local m, ch, sr = st.move, st.chase, st.stare
	local s, c = sin(st.phase), cos(st.phase)
	local walk, run = m * (1 - ch), m * ch

	-- Zancada que cojea (la izquierda arrastra); corriendo, a cuatro patas
	local hipL = 0.45 * walk * s + 0.55 * run * s
	local hipR = -0.38 * walk * s - 0.55 * run * s
	local kneeL = -(0.5 * m * max(0, c)) - 0.3 * run
	local kneeR = -(0.6 * m * max(0, -c)) - 0.3 * run
	local shL = 0.18 * walk * -s + run * (1.5 + 0.9 * s)
	local shR = 0.18 * walk * s + run * (1.5 - 0.9 * s)
	local elL = 0.1 + 0.3 * run * (1 + c)
	local elR = 0.1 + 0.3 * run * (1 - c)
	local spine = -0.12 * walk * abs(s) - 0.55 * run
	local chest = -0.25 * run + 0.06 * sin(now * 0.9)
	-- La cabeza compensa para mirar al frente al correr; cuando te mira, el cuello se tuerce
	local neckX = 0.35 * run + 0.1 * walk * c
	local neckZ = 1.25 * sr
	local jaw = 0.12 + 0.08 * sin(now * 2.3) + 0.45 * run * (0.6 + 0.4 * sin(now * 9)) + 0.7 * sr
	local bob = 0.25 * m * abs(c) - 0.6 * run

	local pose = {
		Hips = CFrame.new(0, bob, 0) * Angles(0, 0, 0.06 * walk * s),
		Spine = Angles(spine, 0, 0.05 * walk * s),
		Chest = Angles(chest, 0.08 * walk * s, 0),
		Neck = Angles(neckX, 0, neckZ * 0.6),
		Head = Angles(neckX * 0.5, 0.05 * sin(now * 0.6), neckZ * 0.4),
		Jaw = Angles(jaw, 0, 0),
		ShoulderL = Angles(shL, 0, -0.05),
		ShoulderR = Angles(shR, 0, 0.05),
		ElbowL = Angles(elL, 0, 0),
		ElbowR = Angles(elR, 0, 0),
		WristL = Angles(0.25 * run, 0, 0),
		WristR = Angles(0.25 * run, 0, 0),
		HipL = Angles(hipL, 0, 0),
		HipR = Angles(hipR, 0, 0),
		KneeL = Angles(kneeL, 0, 0),
		KneeR = Angles(kneeR, 0, 0),
		AnkleL = Angles(-0.5 * (hipL + kneeL), 0, 0),
		AnkleR = Angles(-0.5 * (hipR + kneeR), 0, 0),
	}
	-- Tics: un tirón brusco en una articulación al azar que vuelve de golpe
	if now > st.nextTwitch then
		st.nextTwitch = now + rng:NextNumber(0.5, 2.2)
		st.twJoint = TWITCH[rng:NextInteger(1, #TWITCH)]
		st.twRot = Angles(rng:NextNumber(-0.7, 0.7), rng:NextNumber(-0.5, 0.5), rng:NextNumber(-0.7, 0.7))
		st.twT = 0
	end
	if st.twT and st.twT < 0.25 and pose[st.twJoint] then
		st.twT += dt
		local k = 1 - st.twT / 0.25
		pose[st.twJoint] *= ID:Lerp(st.twRot, k * k)
	end
	for name, cf in pose do
		set(st, name, cf)
	end

	if m > 0.2 and footfall(st) then
		Sfx.at(st.root, "son.step", { volume = 0.6 + 0.8 * ch, vary = 0.1, min = 10, max = 140 })
	end
	if now > st.nextJaw then
		st.nextJaw = now + rng:NextNumber(3, 8)
		Sfx.at(st.root, "son.jaw", { volume = 0.7, max = 60 })
	end
	-- Camina solo: llora como un bebé. Te mira: se ríe.
	if mode ~= "chase" and m > 0.1 and now > st.nextCry then
		st.nextCry = now + rng:NextNumber(14, 30)
		Sfx.at(st.root, if rng:NextNumber() < 0.6 then "cry.baby" else "son.babble", { volume = 1.4, min = 12, max = 180 })
	end
	if sr > 0.8 and not st.giggled then
		st.giggled = true
		Sfx.at(st.root, "laugh.baby", { volume = 1.2, max = 120 })
	elseif sr < 0.2 then
		st.giggled = false
	end
end

---------------------------------------------------------------------------------------------
-- Eco, los NPCs y el Ahogado
---------------------------------------------------------------------------------------------

local function ecoStep(st, dt: number, now: number)
	local speed = flatSpeed(st.vel)
	st.move = approach(st.move, clamp(speed / 10, 0, 1.2), 10, dt)
	st.phase += dt * speed / 2.4 * TAU
	local m, s = st.move, sin(st.phase)
	if not st.speech or not st.speech.Parent then
		st.speech = st.model:FindFirstChild("Speech", true)
	end
	local talking = st.speech ~= nil and st.speech:IsA("BillboardGui") and st.speech.Enabled
	st.talk = approach(st.talk, if talking then 1 else 0, 8, dt)
	set(st, "Waddle", CFrame.new(0, 0.22 * m * abs(s), 0) * Angles(0, 0, 0.14 * m * s))
	set(st, "Neck", Angles(0.06 * st.talk * sin(now * 11), 0, -0.1 * m * s))
	local flap = 0.5 * m * abs(sin(st.phase * 2)) + 0.45 * st.talk * abs(sin(now * 9))
	set(st, "ArmL", Angles(0, 0, -flap))
	set(st, "ArmR", Angles(0, 0, flap))
	if m > 0.3 and footfall(st) then
		Sfx.at(st.root, "eco.step", { volume = 0.22, vary = 0.1, max = 30 })
	end
	if m < 0.1 and now > st.nextGiggle then
		st.nextGiggle = now + rng:NextNumber(60, 140)
		Sfx.at(st.root, "laugh.eco", { volume = 0.5, max = 40 })
	end
end

local function npcStep(st, dt: number, now: number)
	local speed = flatSpeed(st.vel)
	st.move = approach(st.move, clamp(speed / 4, 0, 1.2), 6, dt)
	st.phase += dt * speed / 3.2 * TAU
	local m, s = st.move, sin(st.phase)
	local style = st.model:GetAttribute("Style")
	local breath = sin(now * 1.6 + st.seed)

	-- La cabeza sigue al jugador cercano (los Otros, además, la ladean)
	local yaw, pitch = 0, 0
	local mine = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
	local body = st.j.Neck and st.j.Neck.Part0
	if mine and body and (mine.Position - st.root.Position).Magnitude < 28 then
		local rel = body.CFrame:PointToObjectSpace((mine :: BasePart).Position)
		yaw = clamp(math.atan2(-rel.X, -rel.Z), -1.1, 1.1)
		pitch = clamp(math.atan2(rel.Y + 1.5, Vector3.new(rel.X, 0, rel.Z).Magnitude) * 0.5, -0.35, 0.35)
	end
	st.yaw = approach(st.yaw, yaw, 3, dt)
	st.pitch = approach(st.pitch, pitch, 3, dt)
	local tilt = if style == "otro" then 0.35 * clamp(abs(st.yaw) * 2, 0, 1) else 0

	local bodyCf = CFrame.new(0, 0.03 * breath, 0) * Angles(0.02 * breath, 0, 0)
	local shL, shR = -0.35 * m * s, 0.35 * m * s
	local headCf = Angles(st.pitch, st.yaw, tilt)
	if style == "oculista" then
		headCf *= Angles(rng:NextNumber(-0.03, 0.03), rng:NextNumber(-0.03, 0.03), 0) -- tiembla, no parpadea
	elseif style == "visitante" then
		local sob = abs(sin(now * 7))
		bodyCf *= Angles(0.05 * sob, 0, 0.03 * sin(now * 5))
		shL -= 0.08 * sob
		shR -= 0.08 * sob
	elseif style == "cartero" then
		shR += 0.6 + 0.08 * sin(now * 3) -- cuenta sobres
		headCf *= Angles(0.05 * sin(now * 3), 0, 0)
	end
	set(st, "Body", bodyCf)
	set(st, "Neck", headCf)
	set(st, "ShoulderL", Angles(shL, 0, -0.04))
	set(st, "ShoulderR", Angles(shR, 0, 0.04))
	set(st, "HipL", Angles(0.45 * m * s, 0, 0))
	set(st, "HipR", Angles(-0.45 * m * s, 0, 0))
end

local function drownedStep(st, dt: number, now: number)
	local speed = flatSpeed(st.vel)
	st.move = approach(st.move, clamp(speed / 10, 0, 1.4), 6, dt)
	st.phase += dt * speed / 7 * TAU
	local m = st.move
	local s, c = sin(st.phase), cos(st.phase)
	set(st, "Hips", CFrame.new(0, 0.2 * m * abs(c), 0))
	set(st, "Spine", Angles(-0.3 - 0.1 * m * abs(s), 0, 0.06 * m * s))
	set(st, "Neck", Angles(-0.5 + 0.15 * sin(st.phase), 0.3 * sin(now * 0.7), 0.4 * sin(st.phase * 0.5)))
	set(st, "ShoulderL", Angles(0.1 * m * s, 0, -0.05))
	set(st, "ShoulderR", Angles(-0.1 * m * s, 0, 0.05))
	set(st, "ElbowL", Angles(0.2, 0, 0))
	set(st, "ElbowR", Angles(0.2, 0, 0))
	set(st, "HipL", Angles(0.6 * m * s, 0, 0))
	set(st, "HipR", Angles(-0.6 * m * s, 0, 0))
	set(st, "KneeL", Angles(-0.7 * m * max(0, c), 0, 0))
	set(st, "KneeR", Angles(-0.7 * m * max(0, -c), 0, 0))
	if m > 0.2 and footfall(st) then
		Sfx.at(st.root, "drowned.step", { volume = 0.7, vary = 0.1, max = 70 })
	end
end

local STEPS = { humanoid = humanoidStep, son = sonStep, eco = ecoStep, npc = npcStep, drowned = drownedStep }

---------------------------------------------------------------------------------------------
-- Registro
---------------------------------------------------------------------------------------------

local function register(model: Model, kind: string, root: BasePart)
	local now = os.clock()
	local st = {
		model = model,
		kind = kind,
		root = root,
		j = {},
		lastPos = root.Position,
		vel = Vector3.zero,
		lastT = now,
		born = now,
		scannedAt = 0,
		seed = rng:NextNumber(0, 100),
		phase = 0,
		stepQ = 0,
		move = 0,
		air = 0,
		airT = 0,
		fall = 0,
		land = 0,
		hold = 0,
		dead = 0,
		tilt = 0,
		tiltGoal = 0,
		tiltUntil = 0,
		nextTilt = now + rng:NextNumber(3, 8),
		wasGrounded = true,
		chase = 0,
		stare = 0,
		talk = 0,
		yaw = 0,
		pitch = 0,
		nextTwitch = now + 1,
		nextJaw = now + rng:NextNumber(2, 6),
		nextCry = now + rng:NextNumber(6, 16),
		nextGiggle = now + rng:NextNumber(40, 90),
		near = false,
	}
	scan(st)
	rigs[model] = st
	model.Destroying:Once(function()
		rigs[model] = nil
	end)
	return st
end

local function watchCharacter(p: Player, character: Model)
	local hum = character:WaitForChild("Humanoid", 10)
	local root = character:WaitForChild("HumanoidRootPart", 10)
	if not hum or not root or not hum:IsA("Humanoid") or not root:IsA("BasePart") or not character.Parent then
		return
	end
	local st = register(character, "humanoid", root)
	st.humanoid = hum
	st.isLocal = p == player
	st.r6 = hum.RigType == Enum.HumanoidRigType.R6
	st.reach = (if st.r6 then 3 else hum.HipHeight + root.Size.Y / 2) + 0.9
	st.stride = if character:GetAttribute("Dreamer") then 4.2 else 5.5
	character:GetAttributeChangedSignal("DigAt"):Connect(function()
		st.digT, st.digHit = 0, false
	end)
end

local function watchPlayer(p: Player)
	p.CharacterAdded:Connect(function(character)
		watchCharacter(p, character)
	end)
	if p.Character then
		task.spawn(watchCharacter, p, p.Character)
	end
end

local function maybeRig(inst: Instance)
	if inst:IsA("Model") then
		local kind = inst:GetAttribute("Rig")
		if type(kind) == "string" and STEPS[kind] and not rigs[inst] then
			local root = inst.PrimaryPart or inst:FindFirstChild("HumanoidRootPart")
			if root and root:IsA("BasePart") then
				register(inst, kind, root)
			else
				-- La raíz puede llegar después que el modelo: se reintenta
				task.delay(0.5, function()
					local r = inst.PrimaryPart or inst:FindFirstChild("HumanoidRootPart")
					if inst.Parent and r and r:IsA("BasePart") and not rigs[inst] then
						register(inst, kind, r)
					end
				end)
			end
		end
	end
end

function Animator.start()
	Players.PlayerAdded:Connect(watchPlayer)
	for _, p in Players:GetPlayers() do
		watchPlayer(p)
	end
	workspace.DescendantAdded:Connect(maybeRig)
	for _, d in workspace:GetDescendants() do
		maybeRig(d)
	end

	RunService.PreSimulation:Connect(function()
		local now = os.clock()
		local camera = workspace.CurrentCamera
		local eye = if camera then camera.CFrame.Position else Vector3.zero
		for model, st in rigs do
			local root = st.root
			if not model.Parent or not root.Parent then
				rigs[model] = nil
				continue
			end
			local pos = root.Position
			local dist = (pos - eye).Magnitude
			if dist > FAR then
				st.lastPos, st.lastT = pos, now
				continue
			end
			local dt = now - st.lastT
			if dist > NEAR and dt < 1 / 30 then
				continue -- lejos: a medio ritmo
			end
			st.lastT = now
			dt = math.min(dt, 0.1)
			if dt <= 0 then
				continue
			end
			local v = (pos - st.lastPos) / dt
			st.lastPos = pos
			if v.Magnitude > 150 then
				v = Vector3.zero -- teletransporte: no es velocidad
			end
			st.vel = st.vel:Lerp(v, 1 - exp(-dt * 12))
			st.near = dist < NEAR
			-- Las articulaciones pueden llegar después que el modelo: se buscan otra vez al principio
			if now - st.born < 6 and now - st.scannedAt > 1 then
				scan(st)
			end
			STEPS[st.kind](st, dt, now)
		end
	end)
end

return Animator
