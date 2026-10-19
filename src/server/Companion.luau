-- Acompañante "Eco": te sigue de día, olfatea spots comunes y puede ir a buscar hasta la noche.
-- Incómodo a propósito: te mira cuando te detienes, aparece donde no debe, repite lo que haces.
-- Si miras la Luna (noche, día >= MOON_FROM_DAY) muere y vuelve hueco: lejos, de frente, sin hablar.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local PlayerData = require(script.Parent.PlayerData)
local DayNight = require(script.Parent.DayNight)
local TerrainGen = require(script.Parent.TerrainGen)
local Digging = require(script.Parent.Digging)

local Companion = {}

local HIP = 1
local BODY = Vector3.new(1.5, 2.5, 1)
local TICK = 0.4

-- %n = DisplayName del dueño; "a|b" = dice a y, poco después, b (se contradice)
local LINES = {
	"%n, ¿por qué caminas así?",
	"%n. %n. Solo quería decirlo.",
	"¿Quién te puso %n? No te queda.",
	"Si oyes tu nombre, no contestes, %n.",
	"Sol no tiene cara. Sol tiene muchas.",
	"Sol lo quiere de vuelta. Todo. También a ti.",
	"Sol no duerme. Sol espera.",
	"Lo de Sol huele a leche tibia.",
	"Sonríe. Sol está mirando.",
	"Esa casa es tuya. ¿No te acuerdas?",
	"En la casa de la colina hay una luz. Nadie la prendió.",
	"No vayas a la casa. Ya estás en la casa.",
	"Antes había más gente aquí. Se fueron caminando hacia la casa.",
	"Hay una puerta en la colina. No tiene pared.",
	"Me gusta estar contigo.|Nunca dije eso.",
	"Ya encontramos todo.|No. No encontramos nada.",
	"Estoy detrás de ti.|Perdón. Estoy delante.",
	"Juguemos a que no estoy.|Perdiste.",
	"Cierra los ojos y cuenta hasta diez.|No me moví. Te lo juro.",
	"...",
	"...",
	". . .",
	"Hoy es martes. Siempre es martes.",
	"El cielo está demasiado bonito. No debería.",
	"Ese árbol estaba más lejos ayer.",
	"La hierba está tibia. Como si alguien acabara de levantarse.",
	"Me acuerdo de este sitio. Nunca estuve aquí.",
	"Las 3:17. Otra vez las 3:17.",
	"Cuento tus pasos. Ibas por el 4.000. Otra vez el 1.",
	"¿Por qué parpadeas tan seguido?",
	"Tu sombra se movió primero.",
	"No me mires mientras camino.",
	"Aquí el eco llega antes que la voz. Yo soy el eco.",
	"Tengo tu voz guardada. Por si acaso.",
	"Si te quedas quieto, el lugar te encuentra.",
	"No es el viento.",
	"Sol me salvó. Por eso estoy aquí. Por eso tú estás aquí.",
	"Antes no tenía forma. Sol me prestó esta.",
	"Le debo todo a Sol. Tú también, pero aún no lo sabes.",
	"Sol me sacó del agua roja. No le digas que te lo conté.",
	"Cuando Sol me salvó, dejó de salvar a otro.",
	"Sol me salvó y yo no pedí que lo hiciera.",
	"Estaba debajo de todo. Sol metió la mano y me sacó. Estaba tibia.",
	"Por Sol camino. Por Sol hablo. Por Sol te sigo.",
	"Sol salvó a uno. Los demás seguimos esperando.",
	"Si Sol llora, es porque me salvó a mí y no al otro.",
}
local MOON_LINES = {
	"No mires la Luna. Yo no quiero irme.",
	"La Luna sabe mi nombre. No se lo digas.",
	"Si miras arriba esta noche, me apago.",
	"La Luna no es la Luna. Es un ojo de lado.",
}
-- Frases que se desbloquean con cada nivel de deformidad (Companion.deform, al salir de la alcantarilla)
local DEFORM_LINES = {
	{ "Me siento más cerca de ti.", "Me estiré para verte mejor, %n.", "Sol me salvó así. Con el cuello largo." },
	{ "¿Por qué me miras así? Así me hiciste.", "Tengo más brazos. No sé de quién son.", "Sol me dio la forma. Yo le puse los brazos." },
	{ "La otra cabeza no habla. Escucha.", "Bajaste y yo cambié. ¿Te parece justo, %n?", "Sol me sacó del agua roja y volví distinto." },
	{ "Ya casi me parezco a lo de abajo.", "No me arregles. Me gusta doler así.", "Cada vez que subes, yo bajo un poco.", "Sol me salvó. Esto es lo que quedó de salvarme." },
}
local MAX_DEFORM = #DEFORM_LINES
local STARE_LINES = { "¿Por qué te detuviste?", "...", "%n.", "Sigo aquí.", "Te estoy viendo pensar." }
local SEND_LINES = { "Vuelvo antes de que oscurezca. Creo.", "Voy. No me sigas.", "Hay algo detrás de la pared. Lo traigo." }

-- [Player] = { model, humanoid, root, neck, speech, away, mode = "follow"|"sniff"|"leaving", target, sniffUntil,
--   lastSniff, nextTalk, nextOdd, holdUntil, holdKind, lastMoved, lastOwnerPos, staring, lastAction,
--   dead (miró la Luna: Eco hueco el resto de la sesión), nextMove, lastStare, deform (0..4), neckBase }
local states = {}

local NECK = CFrame.new(0, BODY.Y / 2 + 0.6, 0)
local EDGE = Config.MAP_SIZE / 2 - 8
local WAIT_SPOT = Vector3.new(4, 0, 10) -- junto al refugio, si el dueño está fuera del mapa

local function outsideMap(pos: Vector3): boolean
	return math.max(math.abs(pos.X), math.abs(pos.Z)) > Config.MAP_SIZE / 2 + 50
end

local function ownerRoot(player: Player): BasePart?
	local character = player.Character
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	local root = character and character:FindFirstChild("HumanoidRootPart")
	if humanoid and root and humanoid.Health > 0 then
		return root :: BasePart
	end
	return nil
end

local function standCFrame(pos: Vector3): CFrame
	if outsideMap(pos) then
		return CFrame.new(pos) -- sala secreta: a la altura del dueño
	end
	local y = TerrainGen.groundAt(pos.X, pos.Z) or pos.Y
	return CFrame.new(pos.X, y + HIP + BODY.Y / 2, pos.Z)
end

-- CFrame en pos mirando (en horizontal) hacia target
local function faceCF(pos: Vector3, target: Vector3): CFrame
	local flat = Vector3.new(target.X, pos.Y, target.Z)
	if (flat - pos).Magnitude < 0.5 then
		return CFrame.new(pos)
	end
	return CFrame.lookAt(pos, flat)
end

local function format(player: Player, text: string): string
	return (text:gsub("%%n", function()
		return player.DisplayName
	end))
end

-- Único dueño del globo: cada say reemplaza el texto y invalida timers anteriores (token).
-- Marca a Eco "ocupado" mientras dura el globo (más si hay segunda parte): no hay charla aleatoria encima.
function Companion.say(st, text: string, busyFor: number?)
	local gui = st.speech
	if not gui then
		return
	end
	st.token = (st.token or 0) + 1
	local token = st.token
	st.busyUntil = os.clock() + (busyFor or 5.5)
	gui.Text.Text = text
	gui.Enabled = true
	task.delay(5, function()
		if st.token == token then
			gui.Enabled = false
		end
	end)
end
local say = Companion.say

local function busy(st, now: number): boolean
	return now < (st.busyUntil or 0)
end

local function talk(player: Player, st)
	local r, text = math.random(), nil
	if st.lastAction and r < 0.25 then
		local a = st.lastAction
		text = a .. ". " .. a .. ". " .. a .. "."
		st.lastAction = nil
	elseif (st.deform or 0) > 0 and r < 0.4 then
		local pool = DEFORM_LINES[math.random(st.deform)]
		text = pool[math.random(#pool)]
	elseif DayNight.getDay() >= Config.MOON_FROM_DAY and r < 0.55 then
		text = MOON_LINES[math.random(#MOON_LINES)]
	else
		text = LINES[math.random(#LINES)]
	end
	text = format(player, text)
	local first, second = text:match("^(.-)|(.+)$")
	if not first then
		say(st, text)
		return
	end
	say(st, first, 9)
	local model, token = st.model, st.token
	task.delay(3, function()
		if st.model == model and st.token == token then
			say(st, second)
		end
	end)
end

local function makeBillboard(parent, name, offsetY, size, color)
	local gui = Instance.new("BillboardGui")
	gui.Name = name
	gui.Size = size
	gui.StudsOffset = Vector3.new(0, offsetY, 0)
	gui.MaxDistance = 80
	local label = Instance.new("TextLabel")
	label.Name = "Text"
	label.Size = UDim2.fromScale(1, 1)
	label.BackgroundTransparency = 1
	label.TextColor3 = color
	label.TextStrokeTransparency = 0.5
	label.TextScaled = true
	label.Font = Enum.Font.Gotham
	label.Parent = gui
	gui.Parent = parent
	return gui, label
end

local function despawn(st, delaySec)
	local model = st.model
	st.model, st.humanoid, st.root, st.neck, st.speech = nil, nil, nil, nil, nil
	if model then
		task.delay(delaySec or 0, function()
			model:Destroy()
		end)
	end
end

-- La cabeza gira a un ángulo imposible un momento
local function twist(st)
	local neck = st.neck
	if not neck then
		return
	end
	local side = math.random(2) == 1 and 1 or -1
	neck.C0 = st.neckBase * CFrame.Angles(math.rad(math.random(-30, 30)), 0, math.rad(math.random(70, 140)) * side)
	task.delay(1.2, function()
		neck.C0 = st.neckBase
	end)
end

local function sendAway(player: Player, st)
	local root = ownerRoot(player)
	if DayNight.getPhase() ~= "Day" or st.dead or st.away or not st.model or not root then
		return
	end
	st.away = true
	st.mode = "leaving"
	say(st, SEND_LINES[math.random(#SEND_LINES)], 8)
	local dir = st.root.Position - root.Position
	dir = Vector3.new(dir.X, 0, dir.Z)
	dir = if dir.Magnitude > 0.1 then dir.Unit else Vector3.new(1, 0, 0)
	st.humanoid:MoveTo(root.Position + dir * 25)
	despawn(st, 4)
end

local function sniff(player: Player, st)
	local root = ownerRoot(player)
	if st.dead or not st.model or not root or st.mode ~= "follow" then
		return
	end
	local left = Config.COMPANION_SNIFF_COOLDOWN - (os.clock() - (st.lastSniff or -math.huge))
	if left > 0 then
		Remotes.Notify:FireClient(player, "Eco necesita descansar la nariz (" .. math.ceil(left) .. "s)")
		return
	end
	st.lastSniff = os.clock()
	local spot = Digging.nearestCommon(root.Position, Config.COMPANION_SNIFF_RANGE)
	if not spot then
		say(st, "No huele a nada. Nada huele a nada.")
		return
	end
	-- Mover el modelo es la pista; la posición nunca viaja por remotes
	st.mode = "sniff"
	st.target = spot
	st.sniffUntil = nil
	st.sniffGiveUp = os.clock() + 40
	say(st, "*olfatea* ...por aquí.")
end

local function addPrompt(parent, player, st, action, key, fn)
	local prompt = Instance.new("ProximityPrompt")
	prompt.ActionText = action
	prompt.ObjectText = "Eco"
	prompt.KeyboardKeyCode = key
	prompt.HoldDuration = 0
	prompt.MaxActivationDistance = 10
	prompt.RequiresLineOfSight = false
	-- dos prompts en la misma parte se dibujan uno encima del otro: apilarlos
	prompt.UIOffset = Vector2.new(0, if parent:FindFirstChildOfClass("ProximityPrompt") then 80 else 0)
	prompt.Parent = parent
	prompt.Triggered:Connect(function(who)
		if who == player then
			fn(player, st)
		end
	end)
end

-- Eco hueco: lejos (60-90), siempre de frente al dueño, nunca se acerca
local function relocateHollow(st, ownerPos: Vector3)
	local a = math.random() * math.pi * 2
	local p = ownerPos + Vector3.new(math.cos(a), 0, math.sin(a)) * math.random(60, 90)
	p = Vector3.new(math.clamp(p.X, -EDGE, EDGE), 0, math.clamp(p.Z, -EDGE, EDGE))
	st.model:PivotTo(faceCF(standCFrame(p).Position, ownerPos))
	st.nextMove = os.clock() + math.random(17, 23)
end

-- Deformidad acumulada: cuello estirado y cabeza ladeada (1), miembros extra y manchas (2),
-- segunda cabeza (3), todo peor (4). Partes soldadas, sin masa ni colisión.
local function deformModel(st, body: BasePart, head: BasePart, neck: Weld)
	local lvl = st.deform or 0
	st.neckBase = NECK
	if lvl == 0 then
		return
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
	local skin = body.Color:Lerp(Color3.fromRGB(120, 105, 95), 0.15 * lvl)
	body.Color = skin
	head.Color = head.Color:Lerp(Color3.fromRGB(95, 80, 75), 0.12 * lvl)
	local stretch = 0.8 * math.min(lvl, 3) + (lvl >= 4 and 0.6 or 0)
	st.neckBase = CFrame.new(0, BODY.Y / 2 + 0.6 + stretch, 0.15 * lvl) * CFrame.Angles(math.rad(8 * lvl), 0, math.rad(18 + 9 * lvl))
	neck.C0 = st.neckBase
	head.CFrame = body.CFrame * st.neckBase
	attach(Vector3.new(0.35, stretch + 0.4, 0.35), CFrame.new(0, BODY.Y / 2 + stretch / 2, 0.1 * lvl), skin) -- cuello
	if lvl >= 2 then
		local patch = Color3.fromRGB(58, 44, 40)
		for k = 1, 2 * lvl do
			local side = k % 2 == 0 and 1 or -1
			attach(Vector3.new(0.5, 0.6, 0.1), CFrame.new(side * math.random(0, 6) / 10, math.random(-10, 10) / 10, side * 0.52), patch)
		end
		for k = 1, lvl do -- brazos finos de más, en ángulos que no son de brazo
			local side = k % 2 == 0 and 1 or -1
			local len = 2 + lvl * 0.4
			attach(Vector3.new(0.15, len, 0.15), CFrame.new(side * 0.85, 0.4 - k * 0.3, 0) * CFrame.Angles(math.rad(math.random(-25, 25)), 0, math.rad(side * math.random(15, 50))) * CFrame.new(0, -len / 2, 0), skin)
		end
	end
	if lvl >= 3 then
		local small = attach(Vector3.new(0.7, 0.7, 0.7), CFrame.new(0.7, BODY.Y / 2 + 0.2, 0.2) * CFrame.Angles(0, math.rad(40), math.rad(-60)), skin:Lerp(Color3.new(), 0.25), Enum.PartType.Ball)
		small.Name = "SecondHead"
	end
end

local function build(player: Player, st, cf: CFrame)
	local hollow = st.dead
	local model = Instance.new("Model")
	model.Name = "Eco_" .. player.Name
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
	deformModel(st, body, head, neck)

	local humanoid = nil
	if not hollow then
		humanoid = Instance.new("Humanoid")
		humanoid.RigType = Enum.HumanoidRigType.R15
		humanoid.HipHeight = HIP
		humanoid.WalkSpeed = 18
		humanoid.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
		humanoid.Parent = model
		makeBillboard(head, "NameTag", 1.2, UDim2.fromOffset(80, 20), Color3.fromRGB(235, 230, 210))
		head.NameTag.Text.Text = "Eco"
		addPrompt(body, player, st, "Enviar a buscar", Enum.KeyCode.R, sendAway)
		addPrompt(body, player, st, "Olfatear", Enum.KeyCode.F, sniff)
	end
	local speech = makeBillboard(head, "Speech", 3, UDim2.fromOffset(220, 50), Color3.fromRGB(255, 250, 225))
	speech.Enabled = false
	if hollow then
		speech.MaxDistance = 150
	end

	if not hollow then
		body:SetNetworkOwner(nil)
	end
	st.model, st.humanoid, st.root, st.neck, st.speech = model, humanoid, body, neck, speech
	st.mode = "follow"
	st.holdUntil, st.staring = nil, false
	st.nextTalk = os.clock() + math.random(15, 30)
	st.nextOdd = os.clock() + math.random(25, 60)
end

local function spawnFor(player: Player)
	local st = states[player]
	local root = ownerRoot(player)
	if not st or st.away or not root or DayNight.getPhase() ~= "Day" then
		return
	end
	local outside = outsideMap(root.Position)
	local cf = outside and standCFrame(WAIT_SPOT) or standCFrame((root.CFrame * CFrame.new(3, 0, 3)).Position)
	if not st.model then
		build(player, st, cf)
	end
	if st.dead then
		relocateHollow(st, outside and WAIT_SPOT or root.Position)
	else
		st.model:PivotTo(cf)
		st.holdUntil = nil
	end
end

local function pickCommon()
	local total = 0
	for _, item in Config.COMMON_ITEMS do
		total += item.weight
	end
	local r = math.random() * total
	for _, item in Config.COMMON_ITEMS do
		r -= item.weight
		if r <= 0 then
			return item
		end
	end
	return Config.COMMON_ITEMS[1]
end

local function returnWithFinds(player: Player, st)
	st.away = false
	local profile = PlayerData.get(player)
	if not profile then
		return
	end
	local level = profile.Upgrades.Companion or 0
	local count = Config.COMPANION_FINDS[level + 1] or Config.COMPANION_FINDS[#Config.COMPANION_FINDS]
	local names, total = {}, 0
	for _ = 1, count do
		local item = pickCommon()
		table.insert(names, item.name)
		total += item.value
	end
	profile.Money += total
	PlayerData.sync(player)
	Remotes.Notify:FireClient(player, "Eco volvió con: " .. table.concat(names, ", ") .. " (+$" .. total .. ")")
end

-- Rarezas ocasionales: cabeza torcida, aparece delante, o se queda lejos y de pronto está al lado
local function oddEvent(st, root: BasePart, now: number)
	st.nextOdd = now + math.random(25, 60)
	local r = math.random()
	if r < 0.4 then
		twist(st)
	elseif r < 0.6 then
		st.model:PivotTo(faceCF(standCFrame((root.CFrame * CFrame.new(0, 0, -5)).Position).Position, root.Position))
		st.holdUntil, st.holdKind = now + 3.5, "front"
	elseif r < 0.8 then
		local a = math.random() * math.pi * 2
		local p = root.Position + Vector3.new(math.cos(a), 0, math.sin(a)) * math.random(45, 65)
		p = Vector3.new(math.clamp(p.X, -EDGE, EDGE), 0, math.clamp(p.Z, -EDGE, EDGE))
		st.model:PivotTo(faceCF(standCFrame(p).Position, root.Position))
		st.holdUntil, st.holdKind = now + math.random(4, 7), "far"
	end
end

local function updateHollow(player: Player, st, root: BasePart, now: number)
	local pos = st.root.Position
	local d = Vector3.new(root.Position.X - pos.X, 0, root.Position.Z - pos.Z).Magnitude
	if now > (st.nextMove or 0) or d < 45 or d > 110 then
		relocateHollow(st, root.Position)
	else
		st.model:PivotTo(faceCF(pos, root.Position))
	end
	if now > st.nextTalk and not busy(st, now) then
		st.nextTalk = now + math.random(15, 30)
		say(st, math.random() < 0.5 and "..." or player.DisplayName)
	end
end

local function update(player: Player, st)
	local root = ownerRoot(player)
	if not st.model or not root or st.mode == "leaving" then
		return
	end
	local now = os.clock()
	local pos = st.root.Position
	local opos = root.Position
	if not st.lastOwnerPos or (opos - st.lastOwnerPos).Magnitude > 0.5 then
		st.lastOwnerPos, st.lastMoved = opos, now
	end
	if st.deform > 0 and st.neck and math.random() < 0.15 * st.deform then
		-- Tics: pequeñas sacudidas de la cabeza, más seguido cuanto más deforme
		local neck, base = st.neck, st.neckBase
		neck.C0 = base * CFrame.Angles(math.rad(math.random(-12, 12)), math.rad(math.random(-20, 20)), math.rad(math.random(-15, 15)))
		task.delay(0.15, function()
			neck.C0 = base
		end)
	end
	if outsideMap(opos) then
		-- El dueño no está en el campo: Eco espera donde está
		if st.humanoid then
			st.humanoid:MoveTo(pos)
		end
		return
	end
	if st.dead then
		updateHollow(player, st, root, now)
		return
	end
	if st.mode == "sniff" then
		local flat = Vector3.new(st.target.X - pos.X, 0, st.target.Z - pos.Z).Magnitude
		if not st.sniffUntil and flat < 4 then
			st.sniffUntil = now + 10
			say(st, "Aquí. Huele a ayer.")
		end
		local ownerClose = (opos - pos).Magnitude < 6
		if (st.sniffUntil and (now > st.sniffUntil or ownerClose)) or now > st.sniffGiveUp then
			st.mode = "follow"
		else
			st.humanoid:MoveTo(st.target)
			return
		end
	end
	if st.holdUntil then
		if now < st.holdUntil then
			st.humanoid:MoveTo(pos)
			st.root.CFrame = faceCF(pos, opos)
			return
		end
		st.holdUntil = nil
		if st.holdKind == "far" then
			st.model:PivotTo(faceCF(standCFrame((root.CFrame * CFrame.new(1.5, 0, 1.5)).Position).Position, opos))
			say(st, format(player, "%n."))
			return
		end
	end
	if (opos - pos).Magnitude > 70 then
		st.model:PivotTo(standCFrame((root.CFrame * CFrame.new(3, 0, 3)).Position))
	elseif now - st.lastMoved > 4 then
		-- Quieto: se gira, se detiene y te mira
		st.humanoid:MoveTo(pos)
		st.root.CFrame = faceCF(pos, opos)
		if not st.staring then
			st.staring = true
			if math.random() < 0.35 and not busy(st, now) then
				say(st, format(player, STARE_LINES[math.random(#STARE_LINES)]))
			end
		end
	else
		st.staring = false
		st.humanoid:MoveTo((root.CFrame * CFrame.new(0, 0, 4)).Position)
	end
	if now > st.nextOdd and not busy(st, now) then
		oddEvent(st, root, now)
	end
	if now > st.nextTalk and not busy(st, now) then
		st.nextTalk = now + math.random(18, 35)
		talk(player, st)
	end
end

-- Mirar la Luna acaba con Eco para toda la sesión
local function onMoonStare(player: Player)
	local st = states[player]
	if not st or st.dead or DayNight.getPhase() ~= "Night" or DayNight.getDay() < Config.MOON_FROM_DAY then
		return
	end
	if os.clock() - (st.lastStare or -math.huge) < 2 then
		return
	end
	st.lastStare = os.clock()
	st.dead = true
	st.away = false -- lo que estuviera buscando se pierde
	despawn(st)
	require(script.Parent.Collection).award(player, "eco_hueco")
	Remotes.Notify:FireClient(player, "Algo se rompió en el pasillo.")
end

local function onPlayerAdded(player: Player)
	local st = { away = false, mode = "follow", deform = 0, neckBase = NECK }
	states[player] = st
	player.CharacterAdded:Connect(function(character)
		local humanoid = character:WaitForChild("Humanoid", 10)
		if humanoid then
			humanoid.Jumping:Connect(function(active)
				if active then
					st.lastAction = "Saltaste"
				end
			end)
		end
		character:WaitForChild("HumanoidRootPart", 10)
		task.wait(0.5)
		spawnFor(player)
	end)
	if player.Character then
		spawnFor(player)
	end
end

-- Sube un nivel de deformidad (0..4) y reconstruye a Eco donde esté
function Companion.deform(player: Player)
	local st = states[player]
	if not st then
		return
	end
	st.deform = math.min((st.deform or 0) + 1, MAX_DEFORM)
	if st.model then
		local cf = st.root.CFrame
		local model = st.model
		st.model = nil
		model:Destroy()
		build(player, st, cf)
		say(st, format(player, DEFORM_LINES[st.deform][1]), 8)
	end
end

local ACTIONS = { Dig = "Cavaste", Sell = "Vendiste", Buy = "Compraste", AddMarker = "Marcaste" }

function Companion.start()
	Players.PlayerAdded:Connect(onPlayerAdded)
	for _, player in Players:GetPlayers() do
		onPlayerAdded(player)
	end
	Players.PlayerRemoving:Connect(function(player)
		local st = states[player]
		if st then
			despawn(st)
		end
		states[player] = nil
	end)

	-- Eco repite lo último que hiciste
	for remote, word in ACTIONS do
		Remotes[remote].OnServerEvent:Connect(function(player)
			local st = states[player]
			if st then
				st.lastAction = word
			end
		end)
	end
	Remotes.MoonStare.OnServerEvent:Connect(onMoonStare)

	DayNight.DayStarted.Event:Connect(function()
		local day = DayNight.getDay()
		for player, st in states do
			spawnFor(player)
			if day == 2 and not st.dead then
				task.delay(4, function()
					if st.model and not st.dead then
						say(st, "Sol dejó otra nota. No la leas en voz alta.")
					end
				end)
			end
		end
	end)
	DayNight.NightStarted.Event:Connect(function()
		for player, st in states do
			if st.model then
				st.mode = "leaving"
				if not st.dead then
					say(st, "Voy a esperar en el pasillo.")
				end
				despawn(st, 3)
			end
			if st.away then
				returnWithFinds(player, st)
			end
		end
	end)

	task.spawn(function()
		while true do
			task.wait(TICK)
			for player, st in states do
				update(player, st)
			end
		end
	end)
end

return Companion
