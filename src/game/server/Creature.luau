-- El hijo de Sol y la Luna (docs/diseno-loop.md, sección 5). Escala noche por noche:
--   velocidad · detección · interés salen de Config.sonStats(N); los comportamientos se
--   desbloquean con Config.SON_*_FROM. La silueta está en shared/Appearances/Creature.luau.
--   N1   aparece a los 40 s, camina lejos, no persigue ni entra
--   N2+  persigue si te ve (distancia y línea de visión) y pierde interés
--   N3+  a media noche puede ENTRAR al refugio: P = 0.25 × partes básicas que faltan (+0.05 por
--        jugador extra afuera). La Alarma avisa 5 s antes.
--   N4+  si nadie está afuera rodea el refugio y golpea las paredes (solo susto si está completo)
--   N8+  va al último lugar donde te vio          N10+ intenta romper una parte (el Refuerzo lo evita)
--   N16+ corta camino hacia el refugio            N20+ apunta 2 s adelante de tu ruta
-- Las Luces lo mantienen a LIGHTS_KEEP_OUT studs del borde. La muerte se resuelve en Death.luau.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local CreatureLook = require(ReplicatedStorage.Shared.Appearances.Creature)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local Run = require(script.Parent.Run)
local DayNight = require(script.Parent.DayNight)
local World = require(script.Parent.World)

local Creature = {}
-- (pos) el hijo pasó cerca de algo (Vigilia: apaga velas)
Creature.Moved = Instance.new("BindableEvent")

local HIT_DISTANCE = 4
local EDGE = Config.REFUGE_RADIUS + 3 -- sin irrumpir, nunca pasa de aquí hacia el centro
local HIP_HEIGHT = CreatureLook.HIP_HEIGHT
local TICK = 0.25

local models = {} -- [Model] = estado
local lastHit = {} -- [Player] = os.clock()
local breaching = false -- durante una irrupción el hijo puede entrar al refugio
local night = 0 -- contador de noches, para cancelar lo de noches pasadas

local function Nights()
	return require(script.Parent.Nights)
end

function Creature.buildModel(position: Vector3): Model
	return CreatureLook.forCutscene(position)
end

local function distorted(name: string, parent: Instance, looped: boolean, volume: number): Sound
	local id, custom = Config.sound(name)
	local s = Instance.new("Sound")
	s.SoundId, s.Looped, s.Volume = id, looped, volume
	s.RollOffMode = Enum.RollOffMode.InverseTapered
	s.RollOffMinDistance, s.RollOffMaxDistance = 8, 120
	if not custom then
		s.PlaybackSpeed = if name == "Scream" then 0.7 else 0.35
		Instance.new("PitchShiftSoundEffect", s).Octave = 0.6
	end
	Instance.new("DistortionSoundEffect", s).Level = 0.85
	local eq = Instance.new("EqualizerSoundEffect")
	eq.LowGain, eq.MidGain, eq.HighGain = 10, 5, -4
	eq.Parent = s
	s.Parent = parent
	return s
end

local function flat(v: Vector3): Vector3
	return Vector3.new(v.X, 0, v.Z)
end

local function nightNumber(): number
	return DayNight.getDay()
end

-- Velocidad de esta noche con todo lo que la cambia.
local function speedNow(): number
	local n = nightNumber()
	local s = Config.sonStats(n).speed
	if Nights().has("Roja") then
		s += 1.5
	end
	if Run.isVictim() then
		s *= 1 - Config.VICTIM_SON_SLOW
	end
	s *= 1 - (Run.nightFlag("sonSlow") or 0) -- le creíste al visitante
	if os.clock() < (Run.nightFlag("redPeak") or 0) then
		s += 2.5 -- el pico de la Noche Roja, a las 3:17
	end
	return s
end

local function build(position: Vector3, silent: boolean): Model
	local m = CreatureLook.create(position, silent)
	local root = m.PrimaryPart :: BasePart
	distorted("Growl", root, true, 1):Play()

	local humanoid = Instance.new("Humanoid")
	humanoid.RigType = Enum.HumanoidRigType.R15 -- sin piernas reales: R15 usa HipHeight para flotar
	humanoid.HipHeight = HIP_HEIGHT
	humanoid.RequiresNeck = false
	humanoid.WalkSpeed = speedNow()
	humanoid.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
	humanoid.HealthDisplayType = Enum.HumanoidHealthDisplayType.AlwaysOff
	humanoid.Parent = m

	for _, d in m:GetDescendants() do
		if d:IsA("BasePart") then
			d.CollisionGroup = "Creature"
		end
	end
	m.Parent = workspace
	root:SetNetworkOwner(nil)
	return m
end

local function edgePosition(): Vector3
	local half = Config.MAP_SIZE / 2 - 5
	local t = math.random(-half, half)
	local side = math.random(4)
	if side == 1 then
		return Vector3.new(half, 0, t)
	elseif side == 2 then
		return Vector3.new(-half, 0, t)
	elseif side == 3 then
		return Vector3.new(t, 0, half)
	end
	return Vector3.new(t, 0, -half)
end

-- Radio que no puede cruzar ahora (borde, o más afuera si las luces están prendidas).
local function keepOut(): number
	if breaching then
		return 0
	end
	return EDGE + (if World.lightsOn() then Config.LIGHTS_KEEP_OUT else 0)
end

-- Devuelve un objetivo de movimiento que respeta el borde del refugio.
local function safeGoal(from: Vector3, goal: Vector3): Vector3
	local limit = keepOut()
	if limit <= 0 then
		return goal
	end
	local center = flat(Config.REFUGE_CENTER)
	local toGoal = flat(goal) - flat(from)
	if toGoal.Magnitude < 0.1 then
		return goal
	end
	local fromC = flat(from) - center
	local dir = toGoal.Unit
	-- Cerca del borde y avanzando hacia dentro: rodear por la tangente.
	if fromC.Magnitude < limit + 4 and fromC.Magnitude > 0.1 and dir:Dot(-fromC.Unit) > 0 then
		local tangent = Vector3.new(-fromC.Z, 0, fromC.X).Unit
		if tangent:Dot(dir) < 0 then
			tangent = -tangent
		end
		return center + (fromC.Unit * (limit + 1)) + tangent * 6
	end
	if (flat(goal) - center).Magnitude < limit then
		local out = flat(goal) - center
		out = if out.Magnitude > 0.1 then out.Unit else Vector3.xAxis
		return center + out * limit
	end
	return goal
end

local function sightParams(m: Model): RaycastParams
	local params = RaycastParams.new()
	params.FilterType = Enum.RaycastFilterType.Exclude
	local ignore = { m }
	for other in models do
		table.insert(ignore, other)
	end
	for _, p in Players:GetPlayers() do
		if p.Character then
			table.insert(ignore, p.Character)
		end
	end
	params.FilterDescendantsInstances = ignore
	return params
end

-- Jugadores que este hijo ve ahora: dentro de la detección y sin nada en medio.
local function visibleTargets(m: Model, from: Vector3)
	local stats = Config.sonStats(nightNumber())
	local out = {}
	local params = sightParams(m)
	for _, player in Players:GetPlayers() do
		local character = player.Character
		local humanoid = character and character:FindFirstChildOfClass("Humanoid")
		local root = character and character:FindFirstChild("HumanoidRootPart") :: BasePart?
		if humanoid and root and humanoid.Health > 0 and not player:GetAttribute("InVision") then
			local away = math.max(math.abs(root.Position.X), math.abs(root.Position.Z)) > Config.MAP_SIZE / 2 + 50
			local inRefuge = Config.isInRefuge(root.Position)
			local d = (flat(root.Position) - flat(from)).Magnitude
			if not away and (breaching or not inRefuge) and d <= stats.detect then
				local eye = from + Vector3.new(0, 4, 0)
				local hit = workspace:Raycast(eye, root.Position - eye, params)
				if not hit or (hit.Position - root.Position).Magnitude < 3 then
					table.insert(out, { player = player, humanoid = humanoid, root = root, dist = d })
				end
			end
		end
	end
	table.sort(out, function(a, b)
		return a.dist < b.dist
	end)
	return out
end

local function anyoneOutside(): boolean
	for _, player in Players:GetPlayers() do
		local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
		local humanoid = player.Character and player.Character:FindFirstChildOfClass("Humanoid")
		if root and humanoid and humanoid.Health > 0 and not Config.isInRefuge(root.Position) and math.max(math.abs(root.Position.X), math.abs(root.Position.Z)) <= Config.MAP_SIZE / 2 + 50 then
			return true
		end
	end
	return false
end

local function hitPlayer(target, now: number)
	local player = target.player
	if lastHit[player] and now - lastHit[player] < Config.SON_HIT_COOLDOWN then
		return
	end
	lastHit[player] = now
	target.player.Character:SetAttribute("LastHit", "Criatura")
	target.humanoid:TakeDamage(Config.SON_DAMAGE)
end

-- El cerebro de un hijo. st = { mode, target, lastSeen, lastSeenPos, nextBang, circleA, born }
local function think(m: Model, st, now: number)
	local humanoid = m:FindFirstChildOfClass("Humanoid") :: Humanoid
	local root = m.PrimaryPart :: BasePart
	local n = nightNumber()
	local stats = Config.sonStats(n)
	local base = speedNow()
	local pos = root.Position
	Creature.Moved:Fire(pos)

	-- Seguro: si de algún modo entró al refugio sin irrupción, sacarlo al borde.
	local fromC = flat(pos) - flat(Config.REFUGE_CENTER)
	if not breaching and fromC.Magnitude < EDGE - 1 then
		local out = if fromC.Magnitude > 0.1 then fromC.Unit else Vector3.new(1, 0, 0)
		m:PivotTo(CFrame.new(flat(Config.REFUGE_CENTER) + out * EDGE + Vector3.new(0, HIP_HEIGHT + 1, 0)))
		return
	end

	-- Noche 1: camina lejos, no persigue.
	if n < Config.SON_CHASE_FROM then
		humanoid.WalkSpeed = base * 0.6
		if not st.goal or (flat(st.goal) - flat(pos)).Magnitude < 6 then
			local a = math.random() * math.pi * 2
			st.goal = flat(Config.REFUGE_CENTER) + Vector3.new(math.cos(a), 0, math.sin(a)) * (Config.MAP_SIZE * 0.3)
		end
		humanoid:MoveTo(st.goal)
		return
	end

	local seen = visibleTargets(m, pos)
	local target = seen[1]
	if target then
		if not st.target or st.target.player ~= target.player then
			st.screamed = st.screamed or {}
			if not st.screamed[target.player] then
				st.screamed[target.player] = true
				local scream = distorted("Scream", root, false, 2)
				scream:Play()
				game:GetService("Debris"):AddItem(scream, 6)
			end
		end
		st.target, st.lastSeen, st.lastSeenPos = target, now, target.root.Position
	elseif st.target and now - (st.lastSeen or 0) > stats.interest then
		st.target = nil -- perdió el interés
	end

	local chasing = st.target and st.target.player.Parent and st.target.humanoid.Health > 0
	if chasing then
		local t = st.target
		local dist = (flat(t.root.Position) - flat(pos)).Magnitude
		local aim = t.root.Position
		if not target and n >= Config.SON_LAST_SEEN_FROM then
			aim = st.lastSeenPos -- no te ve: va adonde te vio por última vez
		elseif n >= Config.SON_PREDICT_FROM then
			aim = t.root.Position + t.root.AssemblyLinearVelocity * Config.SON_PREDICT_SECONDS
		end
		-- Ritmo del pánico: ráfagas de carrera, y a veces se detiene a mirarte y se lanza.
		if now >= (st.stareUntil or 0) and now >= (st.nextStare or 0) and dist > 14 and dist < 40 and math.random() < 0.15 then
			st.stareUntil, st.nextStare = now + 1 + math.random() * 0.6, now + 12 + math.random() * 8
		end
		if now < (st.stareUntil or 0) then
			humanoid.WalkSpeed = 0
			local look = flat(t.root.Position) - flat(pos)
			if look.Magnitude > 0.1 then
				root.CFrame = CFrame.lookAt(pos, pos + look)
			end
			st.burstUntil, st.burstMult = st.stareUntil + 0.9, 1.6 -- al terminar de mirar: embestida
		else
			if now >= (st.nextSprint or 0) then
				st.nextSprint, st.burstUntil, st.burstMult = now + 5 + math.random() * 2, now + 1.5, 1.25
			end
			humanoid.WalkSpeed = base * (if now < (st.burstUntil or 0) then st.burstMult else 1)
			humanoid:MoveTo(safeGoal(pos, aim))
		end
		if target and target.player == t.player and dist <= HIT_DISTANCE then
			hitPlayer(t, now)
		end
		return
	end

	humanoid.WalkSpeed = base
	st.target = nil
	-- Sin presa a la vista
	if not anyoneOutside() and n >= Config.SON_CIRCLE_FROM then
		-- Rodea el refugio; a veces golpea las paredes (con todo comprado, solo susto)
		st.circleA = (st.circleA or math.atan2(fromC.Z, fromC.X)) + 0.12
		local r = keepOut() + 2
		humanoid:MoveTo(flat(Config.REFUGE_CENTER) + Vector3.new(math.cos(st.circleA), 0, math.sin(st.circleA)) * r)
		if now > (st.nextBang or 0) and fromC.Magnitude < keepOut() + 8 then
			st.nextBang = now + 14 + math.random() * 10
			local bang = distorted("Growl", root, false, 2)
			bang.PlaybackSpeed *= 1.6
			bang:Play()
			game:GetService("Debris"):AddItem(bang, 4)
			Remotes.Notify:FireAllClients(Lines.creatureBang)
		end
		return
	end
	if n >= Config.SON_CUT_FROM and anyoneOutside() then
		-- Corta camino hacia el refugio: espera a quien vuelve
		humanoid:MoveTo(safeGoal(pos, flat(Config.REFUGE_CENTER)))
		return
	end
	if not st.goal or (flat(st.goal) - flat(pos)).Magnitude < 6 then
		local a = math.random() * math.pi * 2
		local r = math.random(60, math.floor(Config.MAP_SIZE * 0.45))
		st.goal = flat(Config.REFUGE_CENTER) + Vector3.new(math.cos(a), 0, math.sin(a)) * r
	end
	humanoid:MoveTo(safeGoal(pos, st.goal))
end

local function despawn()
	for m in models do
		m:Destroy()
	end
	table.clear(models)
end

local function spawnOne()
	local pos = edgePosition()
	local silent = Nights().has("Silenciosa")
	local m = build(pos + Vector3.new(0, require(script.Parent.TerrainGen).groundAt(pos.X, pos.Z), 0), silent)
	local st = { born = os.clock() }
	models[m] = st
	task.spawn(function()
		while models[m] and m.Parent do
			think(m, st, os.clock())
			task.wait(TICK)
		end
	end)
end

-- Cuántos hijos esta noche: +1 cada 3 jugadores, +1 desde la Noche 6 y +1 con De Muchos.
function Creature.count(): number
	local n = nightNumber()
	local players = #Players:GetPlayers()
	local count = 1 + math.floor(players / Config.SON_EXTRA_PER_PLAYERS)
	if n >= 6 then
		count += 1
	end
	if Nights().has("Muchos") then
		count += 1
	end
	return math.min(count, 6)
end

function Creature.positions(): { Vector3 }
	local out = {}
	for m in models do
		if m.PrimaryPart then
			table.insert(out, m.PrimaryPart.Position)
		end
	end
	return out
end

local function isNight(id: number): boolean
	return night == id and DayNight.getPhase() == "Night"
end

-- Irrupción: el hijo puede entrar al refugio `duration` s. Avisa la Alarma (si hay).
function Creature.breach(duration: number, id: number?)
	local myNight = id or night
	task.spawn(function()
		if not World.alarm(Lines.creatureAlarm) then
			Remotes.Notify:FireAllClients(Lines.creatureBreach)
		end
		task.wait(Config.ALARM_WARNING)
		if not isNight(myNight) then
			return
		end
		breaching = true
		task.wait(duration)
		if night == myNight and breaching then
			breaching = false
			Remotes.Notify:FireAllClients(Lines.creatureLeft)
		end
	end)
end

-- A media noche se tira una vez si el hijo entra (desde la Noche 3).
local function rollEntry(id: number)
	local n = nightNumber()
	if n < Config.SON_ENTER_FROM_NIGHT then
		return
	end
	local outside = 0
	for _, player in Players:GetPlayers() do
		local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
		if root and not Config.isInRefuge(root.Position) then
			outside += 1
		end
	end
	local chance = Config.SON_ENTER_PER_MISSING_PART * World.missingBasic() + Config.SON_ENTER_PER_EXTRA_OUTSIDE * math.max(0, outside - 1)
	if World.isComplete() then
		chance = 0 -- con las 4 partes, nunca entra (salvo romper una, abajo)
	end
	if math.random() < chance then
		Creature.breach(Config.BREACH_DURATION, id)
	end
end

-- Noche 10+: intenta romper una parte. El Refuerzo (o la Vigilia completa) lo evita.
local function tryBreak(id: number)
	if nightNumber() < Config.SON_BREAK_FROM_NIGHT or not isNight(id) then
		return
	end
	local options = World.breakable()
	if #options == 0 then
		return
	end
	if World.has("Refuerzo") or Run.nightFlag("noBreak") then
		Remotes.Notify:FireAllClients(Lines.creatureBlocked)
		return
	end
	World.alarm(Lines.creatureBreaking)
	task.wait(Config.ALARM_WARNING)
	if not isNight(id) then
		return
	end
	local pick = options[math.random(#options)]
	World.breakPart(pick)
	Remotes.Notify:FireAllClients(string.format(Lines.creatureBroke, Config.REFUGE_PARTS[pick].name))
end

local function onNight()
	night += 1
	local id = night
	breaching = false
	despawn()
	local n = nightNumber()
	local len = DayNight.timeLeft()
	task.spawn(function()
		if n <= 1 then
			task.wait(Config.SON_NIGHT1_APPEAR)
		end
		if not isNight(id) then
			return
		end
		for _ = 1, Creature.count() do
			spawnOne()
		end
	end)
	task.delay(len * 0.4, tryBreak, id)
	task.delay(len * 0.5, function()
		if isNight(id) then
			rollEntry(id)
		end
	end)
end

local function onDay()
	night += 1
	breaching = false
	despawn()
end

function Creature.start()
	-- Las 3:17 de una Noche Roja: 30 s en que el hijo corre más
	DayNight.CallTime.Event:Connect(function()
		if Nights().has("Roja") then
			Run.nightFlag("redPeak", os.clock() + 30)
			Remotes.Notify:FireAllClients(Lines.redPeak)
		end
	end)
	DayNight.NightStarted.Event:Connect(onNight)
	DayNight.DayStarted.Event:Connect(onDay)
	if DayNight.getPhase() == "Night" then
		task.defer(onNight)
	end
	Players.PlayerRemoving:Connect(function(player)
		lastHit[player] = nil
	end)
end

return Creature
