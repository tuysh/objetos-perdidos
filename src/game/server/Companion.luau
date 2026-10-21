-- Acompañante "Eco": te sigue de día, trae objetos sueltos (R) y olfatea (F).
-- Incómodo a propósito: te mira cuando te detienes, aparece donde no debe, repite lo que haces.
-- Si miras la Luna (noche, día >= MOON_FROM_DAY) muere y vuelve hueco: lejos, de frente, sin hablar.
--   R  trae el objeto suelto más cercano (COMPANION_FETCH_RANGE, COMPANION_FETCH_COOLDOWN)
--   F  olfatea un spot oculto: alcance y descanso por nivel de Olfato (SNIFF_RANGE/SNIFF_COOLDOWN);
--      desde SNIFF_MARKS_LOST_LEVEL (o tras encontrarlo en "Eco se pierde") marca el objeto perdido.
--   Deformación: 5 etapas (sube al escapar de la alcantarilla); cada etapa vista se guarda como
--   cosmético ("eco_k") y la puesta se ve aunque esta partida vaya en otra.
--   Al atardecer jala hacia el refugio. Con el modificador "Sin Eco" no aparece.
-- Lo que dice está en shared/Story/EcoLines.luau. El cuerpo, en shared/Appearances/Companion.luau.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerScriptService = game:GetService("ServerScriptService")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Collection = require(ServerScriptService.Common.Collection)
local EcoLines = require(ReplicatedStorage.Shared.Story.EcoLines)
local Look = require(ReplicatedStorage.Shared.Appearances.Companion)
local Theme = require(ReplicatedStorage.Common.Theme)
local Sfx = require(ReplicatedStorage.Common.Sfx)
local Run = require(script.Parent.Run)
local PlayerData = require(script.Parent.PlayerData)
local DayNight = require(script.Parent.DayNight)
local TerrainGen = require(script.Parent.TerrainGen)
local Digging = require(script.Parent.Digging)
local Shop = require(script.Parent.Shop)

local Companion = {}
-- (player) usó el olfato (petición NoSniff del visitante)
Companion.Sniffed = Instance.new("BindableEvent")

local HIP = Look.HIP
local BODY = Look.BODY
local TICK = 0.4
local LINES = EcoLines.ambient
local MOON_LINES = EcoLines.moon
local DEFORM_LINES = EcoLines.deform
local MAX_DEFORM = EcoLines.maxDeform()
local STARE_LINES = EcoLines.stare
local SEND_LINES = EcoLines.send

-- [Player] = { model, humanoid, root, neck, speech, mode = "follow"|"sniff"|"fetch"|"home"|"leaving",
--   target, sniffUntil, lastSniff, lastFetch, fetchModel, nextTalk, nextOdd, holdUntil, holdKind,
--   lastMoved, lastOwnerPos, staring, lastAction, dead, nextMove, lastStare, deform (0..5),
--   neckBase, lost (Eco se pierde), markNext (el siguiente F marca un objeto perdido) }
local states = {}
local chatty = false -- Día tranquilo: habla más

local NECK = Look.NECK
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

-- Etapa que se ve: la de esta partida o, si es mayor, la puesta como cosmético.
local function shownDeform(player: Player, st): number
	local id = Collection.equipped(player).eco
	local skinStage = id and tonumber(string.match(id, "^eco_(%d)$")) or 0
	return math.max(st.deform or 0, skinStage)
end

-- Único dueño del globo: cada say reemplaza el texto y invalida timers anteriores (token).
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
	elseif shownDeform(player, st) > 0 and r < 0.4 then
		local pool = DEFORM_LINES[math.random(shownDeform(player, st))]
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

-- Globo de papel con letra a mano (Speech) o el nombre flotando (NameTag), con el tema.
-- El cliente escribe el texto letra por letra y le pone la voz de Eco (client/Speech.luau).
local function makeBillboard(parent, name, offsetY, size, _color)
	local gui = Instance.new("BillboardGui")
	gui.Name = name
	gui.Size = size
	gui.StudsOffset = Vector3.new(0, offsetY, 0)
	gui.MaxDistance = 80
	gui.LightInfluence = 0
	local label = Instance.new("TextLabel")
	label.Name = "Text"
	label.Size = UDim2.fromScale(1, 1)
	label.TextScaled = true
	label.TextColor3 = Theme.color.ink
	if name == "Speech" then
		label.BackgroundColor3 = Theme.color.paper
		label.BackgroundTransparency = 0.04
		label.FontFace = Theme.font.hand
		local corner = Instance.new("UICorner")
		corner.CornerRadius = UDim.new(0, 12)
		corner.Parent = label
		local stroke = Instance.new("UIStroke")
		stroke.Color = Theme.color.ink
		stroke.Thickness = 2
		stroke.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
		stroke.Parent = label
		local pad = Instance.new("UIPadding")
		pad.PaddingLeft, pad.PaddingRight = UDim.new(0, 10), UDim.new(0, 10)
		pad.PaddingTop, pad.PaddingBottom = UDim.new(0, 4), UDim.new(0, 4)
		pad.Parent = label
	else
		label.BackgroundTransparency = 1
		label.FontFace = Theme.font.title
		label.TextColor3 = Theme.color.paper
		label.TextStrokeColor3 = Theme.color.ink
		label.TextStrokeTransparency = 0.2
	end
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

-- R: trae el objeto suelto más cercano.
local function fetch(player: Player, st)
	local root = ownerRoot(player)
	if DayNight.getPhase() ~= "Day" or st.dead or st.lost or not st.model or not root or st.mode ~= "follow" then
		return
	end
	local left = Config.COMPANION_FETCH_COOLDOWN - (os.clock() - (st.lastFetch or -math.huge))
	if left > 0 then
		Remotes.Notify:FireClient(player, string.format(EcoLines.fetchRest, math.ceil(left)))
		return
	end
	local item = Digging.nearestLoose(root.Position, Config.COMPANION_FETCH_RANGE)
	if not item then
		say(st, EcoLines.fetchNone)
		return
	end
	st.lastFetch = os.clock()
	st.mode = "fetch"
	st.fetchModel = item
	st.fetchGiveUp = os.clock() + 30
	say(st, SEND_LINES[math.random(#SEND_LINES)], 6)
end

-- F: olfatea. Con nivel alto (o tras encontrarlo perdido) va al lugar de un objeto perdido.
local function sniff(player: Player, st)
	local root = ownerRoot(player)
	if st.dead or st.lost or not st.model or not root or st.mode ~= "follow" then
		return
	end
	local level = PlayerData.level(player, "Companion")
	local left = Config.SNIFF_COOLDOWN[level + 1] - (os.clock() - (st.lastSniff or -math.huge))
	if left > 0 then
		Remotes.Notify:FireClient(player, string.format(EcoLines.sniffRest, math.ceil(left)))
		return
	end
	st.lastSniff = os.clock()
	Companion.Sniffed:Fire(player)
	local range = Config.SNIFF_RANGE[level + 1]
	local lost = Digging.lostSpot()
	local marksLost = level >= Config.SNIFF_MARKS_LOST_LEVEL or st.markNext
	local lostRange = if st.markNext then math.max(range, Config.EVENT.EcoPerdido.markRange) else range
	if marksLost and lost and (Vector3.new(lost.X, 0, lost.Z) - Vector3.new(root.Position.X, 0, root.Position.Z)).Magnitude <= lostRange then
		st.markNext = false
		st.mode, st.target, st.sniffUntil, st.sniffGiveUp = "sniff", lost, nil, os.clock() + 60
		st.sniffLost = true
		say(st, EcoLines.sniffStart)
		Sfx.at(st.root, "eco.sniff", { volume = 0.8, max = 40 })
		return
	end
	local spot = Digging.nearestCommon(root.Position, range)
	if not spot then
		say(st, EcoLines.sniffEmpty)
		return
	end
	-- Mover el modelo es la pista; la posición nunca viaja por remotes
	st.mode, st.target, st.sniffUntil, st.sniffGiveUp, st.sniffLost = "sniff", spot, nil, os.clock() + 40, false
	say(st, EcoLines.sniffStart)
	Sfx.at(st.root, "eco.sniff", { volume = 0.8, max = 40 })
end

local function addPrompt(parent, player, st, action, key, fn)
	local prompt = Instance.new("ProximityPrompt")
	prompt.ActionText = action
	prompt.ObjectText = EcoLines.nameTag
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

-- El cuerpo y la deformidad están en shared/Appearances/Companion.luau.
local function build(player: Player, st, cf: CFrame)
	local hollow = st.dead or st.lost
	local deform = shownDeform(player, st)
	local model, body, head, neck, neckBase = Look.assemble("Eco_" .. player.Name, cf, hollow == true, deform)
	st.neckBase = neckBase
	if deform > 0 then
		Collection.skin(player, "eco_" .. deform)
	end

	local humanoid = nil
	if not hollow then
		humanoid = Instance.new("Humanoid")
		humanoid.RigType = Enum.HumanoidRigType.R15
		humanoid.HipHeight = HIP
		humanoid.WalkSpeed = 18
		humanoid.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
		humanoid.Parent = model
		makeBillboard(head, "NameTag", 1.2, UDim2.fromOffset(80, 20), Color3.fromRGB(235, 230, 210))
		head.NameTag.Text.Text = EcoLines.nameTag
		addPrompt(body, player, st, EcoLines.promptSend, Enum.KeyCode.R, fetch)
		addPrompt(body, player, st, EcoLines.promptSniff, Enum.KeyCode.F, sniff)
	end
	local speech = makeBillboard(head, "Speech", 3, UDim2.fromOffset(220, 50), Color3.fromRGB(255, 250, 225))
	speech.Enabled = false
	if hollow then
		speech.MaxDistance = if st.lost then 400 else 150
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

-- Eco perdido: lejos, quieto, repitiendo lo que hiciste. Encontrarlo lo devuelve.
local function placeLost(player: Player, st)
	local a = math.random() * math.pi * 2
	local r = math.random(140, 260)
	local p = Vector3.new(math.cos(a) * r, 0, math.sin(a) * r)
	if st.model then
		st.model:Destroy()
		st.model = nil
	end
	build(player, st, standCFrame(p))
	st.lostPos = p
end

local function spawnFor(player: Player)
	local st = states[player]
	local root = ownerRoot(player)
	if Run.hasMod("SinEco") or not st or not root or DayNight.getPhase() ~= "Day" then
		return
	end
	if st.lost then
		if not st.model then
			placeLost(player, st)
		end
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

local function updateLost(player: Player, st, root: BasePart, now: number)
	local pos = st.root.Position
	if (Vector3.new(root.Position.X - pos.X, 0, root.Position.Z - pos.Z)).Magnitude < 8 then
		Companion.found(player)
		return
	end
	st.model:PivotTo(faceCF(pos, root.Position))
	if now > (st.nextTalk or 0) and not busy(st, now) then
		st.nextTalk = now + math.random(6, 10)
		local lines = EcoLines.lost
		local text = if st.lastAction then st.lastAction .. ". " .. st.lastAction .. ". " .. st.lastAction .. "." else lines[math.random(#lines)]
		say(st, format(player, text), 6)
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
	if st.lost then
		updateLost(player, st, root, now)
		return
	end
	local deform = shownDeform(player, st)
	if deform > 0 and st.neck and math.random() < 0.12 * deform then
		-- Tics: pequeñas sacudidas de la cabeza, más seguido cuanto más deforme
		local neck, base = st.neck, st.neckBase
		neck.C0 = base * CFrame.Angles(math.rad(math.random(-12, 12)), math.rad(math.random(-20, 20)), math.rad(math.random(-15, 15)))
		task.delay(0.15, function()
			neck.C0 = base
		end)
	end
	if outsideMap(opos) then
		if st.humanoid then
			st.humanoid:MoveTo(pos)
		end
		return
	end
	if st.dead then
		updateHollow(player, st, root, now)
		return
	end
	if st.mode == "fetch" then
		local item = st.fetchModel
		local itemPos = item and item.Parent and item.PrimaryPart and item.PrimaryPart.Position
		if not itemPos or now > st.fetchGiveUp then
			st.mode = "follow"
		elseif (Vector3.new(itemPos.X - pos.X, 0, itemPos.Z - pos.Z)).Magnitude < 4 then
			if Digging.pickLoose(player, item) then
				say(st, EcoLines.fetchBack)
			end
			st.mode = "follow"
		else
			st.humanoid:MoveTo(itemPos)
			return
		end
	end
	if st.mode == "sniff" then
		local flat = Vector3.new(st.target.X - pos.X, 0, st.target.Z - pos.Z).Magnitude
		if not st.sniffUntil and flat < 4 then
			st.sniffUntil = now + (if st.sniffLost then 25 else 10)
			say(st, if st.sniffLost then EcoLines.sniffLost else EcoLines.sniffFound)
		end
		local ownerClose = (opos - pos).Magnitude < 6
		if (st.sniffUntil and (now > st.sniffUntil or ownerClose)) or now > st.sniffGiveUp then
			st.mode = "follow"
		else
			st.humanoid:MoveTo(st.target)
			return
		end
	end
	if st.mode == "home" then
		-- Atardecer: jala hacia el refugio
		local home = Config.REFUGE_CENTER + Vector3.new(4, 0, 10)
		if (Vector3.new(pos.X - home.X, 0, pos.Z - home.Z)).Magnitude > 6 then
			st.humanoid:MoveTo(home)
		else
			st.humanoid:MoveTo(pos)
			st.root.CFrame = faceCF(pos, opos)
		end
		if now > st.nextTalk and not busy(st, now) then
			st.nextTalk = now + math.random(8, 14)
			say(st, format(player, EcoLines.dusk[math.random(#EcoLines.dusk)]))
		end
		return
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
	-- Con Verdad alta, Eco te mira más tiempo (señal indirecta, nunca un número)
	local stareAfter = if Run.isTruth() then 2 else 4
	if (opos - pos).Magnitude > 70 then
		st.model:PivotTo(standCFrame((root.CFrame * CFrame.new(3, 0, 3)).Position))
	elseif now - st.lastMoved > stareAfter then
		st.humanoid:MoveTo(pos)
		st.root.CFrame = faceCF(pos, opos)
		if not st.staring then
			st.staring = true
			if math.random() < 0.35 and not busy(st, now) then
				local line = if Run.isTruth() and math.random() < 0.3 then EcoLines.truthStare else STARE_LINES[math.random(#STARE_LINES)]
				say(st, format(player, line))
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
		st.nextTalk = now + (if chatty then math.random(8, 14) else math.random(18, 35))
		talk(player, st)
	end
end

-- Mirar la Luna acaba con Eco para toda la partida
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
	despawn(st)
	Collection.award(player, "eco_hueco")
	Remotes.Notify:FireClient(player, EcoLines.moonBroken)
end

local function newState()
	return { mode = "follow", deform = 0, neckBase = NECK }
end

local function onPlayerAdded(player: Player)
	local st = newState()
	states[player] = st
	player.CharacterAdded:Connect(function(character)
		local humanoid = character:WaitForChild("Humanoid", 10)
		if humanoid then
			humanoid.Jumping:Connect(function(active)
				local current = states[player] -- puede ser otro tras una partida nueva
				if active and current then
					current.lastAction = EcoLines.jumped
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

-- Sube una etapa de deformidad (0..5) y reconstruye a Eco donde esté
function Companion.deform(player: Player)
	local st = states[player]
	if not st then
		return
	end
	st.deform = math.min((st.deform or 0) + 1, MAX_DEFORM)
	if st.model and not st.lost then
		local cf = st.root.CFrame
		local model = st.model
		st.model = nil
		model:Destroy()
		build(player, st, cf)
		say(st, format(player, DEFORM_LINES[st.deform][1]), 8)
	end
end

-- Día tranquilo: Eco habla más.
function Companion.setChatty(on: boolean)
	chatty = on
end

-- Eco se pierde (evento): todos los Ecos amanecen lejos.
function Companion.loseAll()
	for player, st in states do
		if not st.dead then
			st.lost = true
			if DayNight.getPhase() == "Day" then
				placeLost(player, st)
			end
		end
	end
end

function Companion.found(player: Player)
	local st = states[player]
	if not st or not st.lost then
		return
	end
	st.lost = false
	st.markNext = true
	local cf = st.model and st.model:GetPivot() or nil
	if st.model then
		st.model:Destroy()
		st.model = nil
	end
	if cf then
		build(player, st, cf)
	end
	say(st, EcoLines.found, 6)
	Run.fragment("eco_repite")
	Remotes.Notify:FireClient(player, require(ReplicatedStorage.Shared.Story.EventCopy).lines.ecoFound)
end

-- Al terminar el día vuelven solos (aunque nadie los haya encontrado).
function Companion.findAll()
	for _, st in states do
		st.lost = false
	end
end

-- Eco te trae algo (Mesa para tres). Funciona aunque no esté cerca.
function Companion.bring(player: Player, tier: string)
	local st = states[player]
	Digging.giveItem(player, tier, nil)
	if st and st.model and not st.dead then
		say(st, EcoLines.bring, 6)
	end
end

local ACTIONS = EcoLines.actions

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
	local function noteAction(player: Player, word: string)
		local st = states[player]
		if st then
			st.lastAction = word
		end
	end
	for _, remote in { "Dig", "AddMarker" } do
		Remotes[remote].OnServerEvent:Connect(function(player)
			noteAction(player, ACTIONS[remote])
		end)
	end
	Shop.Sold.Event:Connect(function(player)
		noteAction(player, ACTIONS.Sell)
	end)
	Shop.Bought.Event:Connect(function(player)
		noteAction(player, ACTIONS.Buy)
	end)
	Remotes.MoonStare.OnServerEvent:Connect(onMoonStare)

	DayNight.DayStarted.Event:Connect(function()
		local day = DayNight.getDay()
		for player, st in states do
			if st.mode == "home" then
				st.mode = "follow"
			end
			spawnFor(player)
			if day == 2 and not st.dead and not st.lost then
				task.delay(4, function()
					if st.model and not st.dead then
						say(st, EcoLines.dayTwoNote)
					end
				end)
			end
		end
	end)
	DayNight.DuskStarted.Event:Connect(function()
		for player, st in states do
			if st.model and not st.dead and not st.lost and st.mode == "follow" then
				st.mode = "home"
				st.nextTalk = 0
			end
		end
	end)
	DayNight.NightStarted.Event:Connect(function()
		for _, st in states do
			if st.model then
				st.mode = "leaving"
				if not st.dead and not st.lost then
					say(st, EcoLines.nightLeave)
				end
				despawn(st, 3)
			end
		end
	end)
	Run.Restarted.Event:Connect(function()
		for player, st in states do
			despawn(st)
			states[player] = newState()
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
