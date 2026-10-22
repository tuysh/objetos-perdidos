-- Excavación, objetos y piedad (docs/diseno-loop.md, secciones 7 y 8).
--   · Cualquier hoyo (3 golpes) tira la tabla: nada / común / poco común / raro. Un mismo sitio
--     no se cava dos veces en el día. Los primeros FIRST_HOLES_SAFE hoyos de la partida dan algo.
--   · Spots ocultos del día (detector, olfato de Eco): nunca salen vacíos.
--   · Puntos brillantes: se ven; siempre dan algo y tiran la piedad "de brillo".
--   · El lugar del destello: la noche señala con destellos dónde hay un objeto perdido. Cavar ahí
--     lo da seguro. Además cada hoyo tira la piedad (Run.pityHole) y puede sacar uno en cualquier lado.
--   · Un objeto perdido encontrado se CARGA (PlayerData.carry) y se entrega a Sol en la mesa.
-- Cómo se ven la pala, el hoyo y los objetos: shared/Appearances/Dig.luau e Items.luau.
local Players = game:GetService("Players")
local Debris = game:GetService("Debris")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerScriptService = game:GetService("ServerScriptService")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local Collection = require(ServerScriptService.Common.Collection)
local DigLook = require(ReplicatedStorage.Shared.Appearances.Dig)
local ItemsLook = require(ReplicatedStorage.Shared.Appearances.Items)
local Sfx = require(ReplicatedStorage.Common.Sfx)
local Run = require(script.Parent.Run)
local PlayerData = require(script.Parent.PlayerData)
local DayNight = require(script.Parent.DayNight)
local TerrainGen = require(script.Parent.TerrainGen)
local Ground = require(ReplicatedStorage.Shared.Ground)

local Digging = {}
-- (player, lostId, source) se encontró un objeto perdido nuevo ("hoyo"|"brillo"|"destello"|evento)
Digging.LostFound = Instance.new("BindableEvent")
-- (player, pos, hits) un golpe de pala (La pala del cobertizo, Los Otros miran)
Digging.Dug = Instance.new("BindableEvent")

local SHOVEL_NAME = "Pala"
local HOLE_LIFETIME = 45 -- segundos que queda un hoyo terminado o abandonado
local DUG_RADIUS = 4 -- no se cava dos veces en el mismo sitio el mismo día

-- spot común = { pos, tier, consumed }; brillo = { pos, glint: Part, consumed }
local commonSpots = {}
local glints = {}
local dugToday = {} -- { Vector3 } hoyos terminados hoy
local lostSpot: Vector3? = nil -- lo que señalan los destellos
local special = {} -- [key] = { pos, hits, radius, onDug(player, at) } (Lugar verde)
local digState = {} -- [Player] = { pos, normal, hits, seed, hole: Model? }
local lastDig = {} -- [Player] = os.clock()
local lastIntensity = {} -- [Player] = número
local glintFolder = Instance.new("Folder")
glintFolder.Name = "Glints"
glintFolder.Parent = workspace
local holeFolder = Instance.new("Folder")
holeFolder.Name = "Holes"
holeFolder.Parent = workspace

local function flatDist(a: Vector3, b: Vector3): number
	return Vector2.new(a.X - b.X, a.Z - b.Z).Magnitude
end

local function ground(x: number, z: number): Vector3
	return Vector3.new(x, TerrainGen.groundAt(x, z), z)
end

-- Punto al azar del campo, lejos del refugio. `rng` decide (semilla del día) o math.random.
local function randomPos(rng: Random?): Vector3
	local half = Config.MAP_SIZE / 2 - Config.MAP_MARGIN
	for _ = 1, 50 do
		local x = if rng then rng:NextInteger(-half, half) else math.random(-half, half)
		local z = if rng then rng:NextInteger(-half, half) else math.random(-half, half)
		local pos = Vector3.new(x, 0, z)
		if (pos - Config.REFUGE_CENTER).Magnitude > Config.REFUGE_RADIUS + 10 then
			return pos
		end
	end
	return Vector3.new(half, 0, half)
end

local function getRoot(player: Player): BasePart?
	local character = player.Character
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	local root = character and character:FindFirstChild("HumanoidRootPart")
	if humanoid and root and humanoid.Health > 0 then
		return root :: BasePart
	end
	return nil
end

local function isNight(): boolean
	return DayNight.getPhase() == "Night"
end

---------------------------------------------------------------------------------------------
-- Objetos perdidos
---------------------------------------------------------------------------------------------

local spotsMade = 0 -- cada lugar nuevo sale de su propia semilla (nunca repite el anterior)
local function newLostSpot()
	if #Run.freeLost() == 0 then
		lostSpot = nil
		return
	end
	spotsMade += 1
	lostSpot = randomPos(Run.rng("lostSpot", spotsMade))
end

-- Lugar que señalan los destellos (nil si no queda nada por encontrar).
function Digging.lostSpot(): Vector3?
	if lostSpot then
		return ground(lostSpot.X, lostSpot.Z)
	end
	return nil
end

-- Da al jugador un objeto perdido nuevo (de los libres). Devuelve su id o nil si no queda.
function Digging.grantLost(player: Player, at: Vector3, source: string): string?
	local free = Run.freeLost()
	if #free == 0 then
		return nil
	end
	local id = free[math.random(#free)]
	Run.setLost(id, "carried")
	Run.onLostFound()
	PlayerData.carry(player, id)
	local item = Config.getLostItem(id)
	DigLook.reveal(ItemsLook.build(id, CFrame.new(at), 1.6, nil), at, holeFolder)
	Sfx.at(at, "dig.reveal", { volume = 1, max = 90 })
	Remotes.DigResult:FireClient(player, "lost", { id = id, name = item.name, desc = item.desc })
	Remotes.Notify:FireAllClients(string.format(Lines.lostFound, player.DisplayName, item.name))
	newLostSpot()
	Digging.LostFound:Fire(player, id, source)
	return id
end

---------------------------------------------------------------------------------------------
-- Objetos comunes
---------------------------------------------------------------------------------------------

local function nightValue(item)
	if isNight() then
		item.value = math.floor(item.value * Config.NIGHT_LOOT_MULT + 0.5)
	end
	return item
end

-- Tira la tabla del tercer golpe. `noNothing` = spots y brillos (nunca vacíos).
local function rollTier(player: Player, noNothing: boolean?): string?
	local t = Config.DIG_TABLE
	local rareBonus = if PlayerData.level(player, "Shovel") >= 4 then Config.SHOVEL_RARE_BONUS else 0
	local nothing = if noNothing then 0 else t.nothing - rareBonus
	local common, uncommon, rare = t.common, t.uncommon, t.rare + rareBonus
	local r = math.random() * (nothing + common + uncommon + rare)
	if r < nothing then
		return nil
	end
	r -= nothing
	if r < common then
		return "common"
	end
	r -= common
	return if r < uncommon then "uncommon" else "rare"
end

-- Mete un objeto en la bolsa y lo muestra saliendo del hoyo. false si la bolsa está llena.
local function giveItem(player: Player, tier: string, at: Vector3?): boolean
	local item = nightValue(Config.rollItem(tier))
	if not PlayerData.addToBag(player, item) then
		Remotes.DigResult:FireClient(player, "bagfull")
		return false
	end
	if at then
		DigLook.reveal(ItemsLook.build(item.id, CFrame.new(at), 1.6, nil), at, holeFolder)
		Sfx.at(at, "dig.reveal", { volume = 0.8, max = 70 })
	end
	Remotes.DigResult:FireClient(player, "common", { id = item.id, name = item.name, value = item.value, tier = tier })
	return true
end
Digging.giveItem = giveItem

---------------------------------------------------------------------------------------------
-- Cavar
---------------------------------------------------------------------------------------------

-- Agranda el hoyo de este golpe y hace saltar unos terrones.
local function dirtEffect(state, need: number)
	if state.hole then
		state.hole:Destroy()
	end
	state.hole = DigLook.hole(state.pos, state.normal, math.min(state.hits / need, 1), state.seed, holeFolder)
	DigLook.burst(state.pos, holeFolder)
end

-- Deja el hoyo actual en el suelo un rato y lo olvida (el siguiente golpe empieza otro).
local function leaveHole(state)
	if state and state.hole then
		Debris:AddItem(state.hole, HOLE_LIFETIME)
		state.hole = nil
	end
end

-- Punto del suelo justo frente al jugador (raycast hacia el terreno) y su normal.
local function groundInFront(root: BasePart): (Vector3?, Vector3?)
	local origin = root.Position + root.CFrame.LookVector * 3
	local hit = workspace:Raycast(origin, Vector3.new(0, -12, 0), Ground.params())
	if not hit then
		return nil, nil
	end
	return hit.Position, hit.Normal
end

local function alreadyDug(pos: Vector3): boolean
	for _, p in dugToday do
		if flatDist(p, pos) < DUG_RADIUS then
			return true
		end
	end
	return false
end

local function nearestOf(list, pos: Vector3, within: number)
	local best, bestDist = nil, within
	for _, spot in list do
		if not spot.consumed then
			local d = flatDist(spot.pos, pos)
			if d <= bestDist then
				best, bestDist = spot, d
			end
		end
	end
	return best
end

local function specialAt(pos: Vector3)
	for _, s in special do
		if flatDist(s.pos, pos) <= s.radius then
			return s
		end
	end
	return nil
end

-- Golpes que hacen falta aquí (la pala del cobertizo cava en 1; el Lugar verde pide 6).
local function hitsNeeded(pos: Vector3): number
	local s = specialAt(pos)
	if s then
		return s.hits
	end
	return if Run.dayFlag("shedShovel") then 1 else Config.DIG_HITS
end

-- Tercer golpe: qué sale del hoyo.
local function resolve(player: Player, at: Vector3)
	local detMult = Config.DETECTOR_MULT[PlayerData.level(player, "Detector") + 1] or 1
	local s = specialAt(at)
	if s then
		s.onDug(player, at)
		return
	end
	-- El lugar que señalan los destellos
	if lostSpot and flatDist(lostSpot, at) <= Config.DIG_RADIUS then
		Digging.grantLost(player, at, "destello")
		return
	end
	local glint = nearestOf(glints, at, Config.DIG_RADIUS)
	if glint then
		if math.random() < Run.pityFlash(detMult) and Digging.grantLost(player, at, "brillo") then
			glint.consumed = true
			glint.part:Destroy()
			return
		end
		if giveItem(player, rollTier(player, true) :: string, at) then
			glint.consumed = true
			glint.part:Destroy()
			Collection.rollCollectible(player, 0.03)
		end
		return
	end
	-- La piedad va antes y reemplaza el resultado
	if math.random() < Run.pityHole(detMult) and Digging.grantLost(player, at, "hoyo") then
		return
	end
	local spot = nearestOf(commonSpots, at, Config.DIG_RADIUS)
	local tier
	if spot then
		spot.consumed = true
		tier = spot.tier
	else
		tier = rollTier(player)
		if not tier and Run.holeDug() <= Config.FIRST_HOLES_SAFE then
			tier = "common" -- aprender "tres golpes = algo" sin leer nada
		end
	end
	if not tier then
		Remotes.DigResult:FireClient(player, "empty")
		Sfx.at(at, "dig.empty", { volume = 0.8, max = 50 })
		return
	end
	if giveItem(player, tier, at) then
		Collection.rollCollectible(player, 0.03)
	elseif spot then
		spot.consumed = false -- sigue ahí para cuando vacíes la bolsa
	end
end

local function onDig(player: Player)
	local profile = PlayerData.get(player)
	local root = getRoot(player)
	if not profile or not root or Config.isInRefuge(root.Position) then
		return
	end
	if not player.Character:FindFirstChild(SHOVEL_NAME) then
		Remotes.Notify:FireClient(player, Lines.dig.equip)
		return
	end
	local now = os.clock()
	local cooldown = Config.DIG_COOLDOWN * (1 - Config.SHOVEL_SPEEDUP) ^ PlayerData.level(player, "Shovel")
	if lastDig[player] and now - lastDig[player] < cooldown then
		return
	end
	lastDig[player] = now
	local pos, normal = groundInFront(root)
	if not pos or Config.isInRefuge(pos) then
		return
	end
	-- Cada cliente anima el golpe de pala y lo hace sonar (Common.Animator)
	player.Character:SetAttribute("DigAt", workspace:GetServerTimeNow())
	if alreadyDug(pos) and not specialAt(pos) then
		Remotes.DigResult:FireClient(player, "dug")
		return
	end

	-- Se cava donde estás: moverse a otro sitio empieza un hoyo nuevo.
	local state = digState[player]
	if not state or flatDist(state.pos, pos) > 3 then
		leaveHole(state)
		state = { pos = pos, normal = normal, hits = 0, seed = math.random(1, 1e6) }
		digState[player] = state
	end
	local need = hitsNeeded(state.pos)
	state.hits += 1
	dirtEffect(state, need)
	Digging.Dug:Fire(player, state.pos, state.hits)
	if state.hits < need then
		Remotes.DigResult:FireClient(player, "progress", { hits = state.hits, need = need })
		return
	end
	table.insert(dugToday, state.pos)
	Remotes.MapDug:FireAllClients(dugToday)
	resolve(player, state.pos)
	leaveHole(state)
	digState[player] = nil -- hoyo terminado
end

---------------------------------------------------------------------------------------------
-- Pala, brillos y objetos sueltos
---------------------------------------------------------------------------------------------

-- Pala inicial en StarterPack (se copia a la mochila en cada aparición).
local function makeShovel()
	local tool = DigLook.shovel(SHOVEL_NAME)
	tool.Parent = game:GetService("StarterPack")
	for _, player in Players:GetPlayers() do
		local backpack = player:FindFirstChildOfClass("Backpack")
		if backpack and not backpack:FindFirstChild(SHOVEL_NAME) then
			tool:Clone().Parent = backpack
		end
	end
end

-- Punto brillante: siempre tiene algo. Se ve de lejos con su destello de partículas.
local function makeGlint(pos: Vector3)
	local glint = Instance.new("Part")
	glint.Name = "Glint"
	glint.Anchored = true
	glint.CanCollide = false
	glint.CanQuery = false
	glint.Transparency = 1
	glint.Size = Vector3.new(2, 0.2, 2)
	glint.Position = ground(pos.X, pos.Z) + Vector3.new(0, 0.5, 0)
	local sparkle = Instance.new("ParticleEmitter")
	sparkle.Color = ColorSequence.new(Color3.fromRGB(255, 240, 160), Color3.fromRGB(255, 180, 220))
	sparkle.LightEmission = 1
	sparkle.Size = NumberSequence.new(0.7, 0)
	sparkle.Lifetime = NumberRange.new(0.8, 1.4)
	sparkle.Rate = 10
	sparkle.Speed = NumberRange.new(1, 3)
	sparkle.SpreadAngle = Vector2.new(25, 25)
	sparkle.Parent = glint
	local light = Instance.new("PointLight")
	light.Color, light.Range, light.Brightness = Color3.fromRGB(255, 230, 170), 8, 1
	light.Parent = glint
	glint.Parent = glintFolder
	table.insert(glints, { pos = pos, part = glint, consumed = false })
end

-- Objeto tirado en la superficie: su modelo low-poly y una caja invisible con el prompt.
function Digging.makeLoose(pos: Vector3, tier: string?, itemId: string?)
	local item = Config.rollItem(tier or "loose")
	if itemId and Config.ITEMS[itemId] then
		item.id, item.name = itemId, Config.ITEMS[itemId].name -- objeto fijo con el precio de su rareza
	end
	local at = ground(pos.X, pos.Z)
	local model = ItemsLook.build(item.id, CFrame.new(at) * CFrame.Angles(0, math.random() * 6, 0), 1.6, nil)
	model.Name = "Loose"
	model:SetAttribute("Loose", true)
	local hitbox = Instance.new("Part")
	hitbox.Name = "Hitbox"
	hitbox.Anchored = true
	hitbox.CanCollide = false
	hitbox.Transparency = 1
	hitbox.Size = Vector3.new(2, 2, 2)
	hitbox.Position = at + Vector3.new(0, 1, 0)
	hitbox.Parent = model
	model.PrimaryPart = hitbox
	local sparkle = Instance.new("ParticleEmitter") -- un brillito para encontrarlo entre el pasto
	sparkle.Color = ColorSequence.new(Color3.fromRGB(255, 236, 246))
	sparkle.LightEmission = 1
	sparkle.Size = NumberSequence.new(0.3, 0)
	sparkle.Lifetime = NumberRange.new(0.6, 1)
	sparkle.Rate = 2
	sparkle.Speed = NumberRange.new(0.5, 1)
	sparkle.Parent = hitbox
	local prompt = Instance.new("ProximityPrompt")
	prompt.ActionText = Lines.dig.pick
	prompt.ObjectText = item.name
	prompt.HoldDuration = 0.3
	prompt.MaxActivationDistance = 8
	prompt.RequiresLineOfSight = false
	prompt.Parent = hitbox
	prompt.Triggered:Connect(function(player)
		Digging.pickLoose(player, model)
	end)
	model:SetAttribute("ItemId", item.id)
	model:SetAttribute("ItemValue", item.value)
	model:SetAttribute("ItemTier", item.tier)
	model.Parent = glintFolder
	return model
end

-- Recoger un objeto suelto (el jugador o Eco por él). true si entró en la bolsa.
function Digging.pickLoose(player: Player, model: Model): boolean
	if not model.Parent then
		return false
	end
	local id = model:GetAttribute("ItemId")
	local item = id and Config.getItem(id)
	if not item then
		return false
	end
	item.value = model:GetAttribute("ItemValue") or 5
	item.tier = model:GetAttribute("ItemTier") or "loose"
	nightValue(item)
	if not PlayerData.addToBag(player, item) then
		Remotes.DigResult:FireClient(player, "bagfull")
		return false
	end
	Sfx.at(model:GetPivot().Position, "item.pick", { volume = 0.7, max = 50 })
	model:Destroy()
	Remotes.DigResult:FireClient(player, "common", { id = item.id, name = item.name, value = item.value, tier = item.tier })
	Collection.rollCollectible(player, 0.05)
	return true
end

-- Objeto suelto más cercano a `pos` dentro de `range` (para que Eco lo traiga).
function Digging.nearestLoose(pos: Vector3, range: number): Model?
	local best, bestDist = nil, range
	for _, m in glintFolder:GetChildren() do
		if m:GetAttribute("Loose") and m:IsA("Model") and m.PrimaryPart then
			local d = flatDist(m.PrimaryPart.Position, pos)
			if d < bestDist then
				best, bestDist = m, d
			end
		end
	end
	return best
end

-- Spot oculto del día: su rareza ya está decidida (el detector de nivel 2 la distingue).
local function spotTier(rng: Random): string
	local t = Config.DIG_TABLE
	local r = rng:NextNumber() * (t.common + t.uncommon + t.rare)
	return if r < t.common then "common" elseif r < t.common + t.uncommon then "uncommon" else "rare"
end

local function regenerateDay()
	local day = DayNight.getDay()
	glintFolder:ClearAllChildren()
	table.clear(glints)
	table.clear(commonSpots)
	table.clear(dugToday)
	Remotes.MapDug:FireAllClients(dugToday)
	local rng = Run.rng("spots", day) -- semilla del día: el mismo mapa de hoyos en todos los servidores
	for _ = 1, Config.COMMON_SPOTS_PER_DAY do
		table.insert(commonSpots, { pos = randomPos(rng), tier = spotTier(rng), consumed = false })
	end
	for _ = 1, Config.GLINTS_PER_DAY do
		makeGlint(randomPos(rng))
	end
	for _ = 1, Config.LOOSE_ITEMS_PER_DAY do
		Digging.makeLoose(randomPos(rng))
	end
	if day == 1 then
		-- El gancho: un punto brillante que se ve desde el refugio y un objeto suelto cerca para
		-- que Eco lo traiga con R la primera vez.
		local c = Config.REFUGE_CENTER
		makeGlint(c + Vector3.new(14, 0, 62))
		Digging.makeLoose(c + Vector3.new(-30, 0, 46), "common")
	end
	if not lostSpot then
		newLostSpot()
	end
end

-- Los eventos agregan cosas al día ya generado (Estática: +3 brillos; Lluvia: el doble de sueltos).
function Digging.addGlints(n: number)
	for _ = 1, n do
		makeGlint(randomPos())
	end
end

function Digging.addLoose(n: number)
	for _ = 1, n do
		Digging.makeLoose(randomPos())
	end
end

-- Lugar especial que se cava distinto (Lugar verde). onDug(player, at) decide qué sale.
function Digging.addSpecial(key: string, pos: Vector3, radius: number, hits: number, onDug: (Player, Vector3) -> ())
	special[key] = { pos = pos, radius = radius, hits = hits, onDug = onDug }
end

function Digging.removeSpecial(key: string)
	special[key] = nil
end

---------------------------------------------------------------------------------------------
-- Detector
---------------------------------------------------------------------------------------------

local TIER_RANK = { common = 1, uncommon = 2, rare = 3, lost = 4 }

local function detectorTick()
	for _, player in Players:GetPlayers() do
		local root = getRoot(player)
		local level = PlayerData.level(player, "Detector")
		local intensity, tier = 0, nil
		if level >= 1 and root and not Config.isInRefuge(root.Position) and not Run.dayFlag("static") then
			local range = Config.DETECTOR_RANGE[level + 1]
			local best = range
			local function consider(pos: Vector3, t: string)
				local d = flatDist(pos, root.Position)
				if d < best or (d < range and tier and TIER_RANK[t] > TIER_RANK[tier] and d < best + 6) then
					best, tier = math.min(best, d), t
				end
			end
			for _, spot in commonSpots do
				if not spot.consumed then
					consider(spot.pos, spot.tier)
				end
			end
			for _, g in glints do
				if not g.consumed then
					consider(g.pos, "common")
				end
			end
			if lostSpot then
				consider(lostSpot, "lost")
			end
			intensity = math.clamp(1 - best / range, 0, 1)
			if level < 2 then
				tier = nil -- desde el nivel 2 distingue rareza
			end
		end
		if intensity > 0 or (lastIntensity[player] or 0) > 0 then
			Remotes.Detector:FireClient(player, intensity, tier)
		end
		lastIntensity[player] = intensity
	end
end

---------------------------------------------------------------------------------------------
-- Destellos (de noche, hacia el lugar del objeto perdido)
---------------------------------------------------------------------------------------------

-- Error (grados) de los destellos de este jugador ahora.
function Digging.beaconError(player: Player): number
	local n = DayNight.getDay()
	local Nights = require(script.Parent.Nights)
	local err = Config.beaconStats(n).err
	err -= Config.CONDITION_ERR_REDUCTION * #Nights.conditions()
	err -= Config.PITY_FLASH_ERR_PER_DAY * Run.pityDays()
	err -= Run.nightFlag("beaconErr_" .. player.UserId) or 0 -- Alcantarilla, Oculista
	if Run.isTruth() then
		err *= Config.TRUTH_BEACON_ERR_MULT
	end
	return math.max(0, err)
end

-- Posición del destello: el lugar real girado `err` grados alrededor del jugador.
local function aimed(from: Vector3, target: Vector3, errDeg: number): Vector3
	local offset = Vector3.new(target.X - from.X, 0, target.Z - from.Z)
	local a = math.rad((math.random() * 2 - 1) * errDeg)
	local rot = CFrame.Angles(0, a, 0):VectorToWorldSpace(offset)
	local p = Vector3.new(from.X + rot.X, 0, from.Z + rot.Z)
	local half = Config.MAP_SIZE / 2 - 5
	p = Vector3.new(math.clamp(p.X, -half, half), 0, math.clamp(p.Z, -half, half))
	return ground(p.X, p.Z)
end

-- Un destello para un jugador. perfect = 0° de error (la Llamada). fake = de la Noche de Ecos.
function Digging.flash(player: Player, opts: { perfect: boolean?, fake: boolean? }?)
	local o = opts or {}
	local root = getRoot(player)
	local spot = Digging.lostSpot()
	if not root or (not spot and not o.fake) then
		return
	end
	local Nights = require(script.Parent.Nights)
	local pos
	if o.fake then
		local p = randomPos()
		pos = ground(p.X, p.Z)
	else
		pos = aimed(root.Position, spot :: Vector3, if o.perfect then 0 else Digging.beaconError(player))
	end
	Remotes.Beacon:FireClient(player, pos, {
		bright = not o.fake,
		long = Nights.has("Ciega"),
		sound = Nights.has("Silenciosa"),
	})
end

local function beaconLoop()
	local n = DayNight.getDay()
	local Nights = require(script.Parent.Nights)
	local real = 0
	task.wait(4)
	while isNight() and DayNight.getDay() == n do
		local stats = Config.beaconStats(n)
		for _, player in Players:GetPlayers() do
			Digging.flash(player)
			if player:GetAttribute("OjoLuna") then -- el Ojo de la Luna: destellos ×2
				task.delay(stats.interval / 2, function()
					if isNight() and DayNight.getDay() == n then
						Digging.flash(player)
					end
				end)
			end
		end
		real += 1
		if Nights.has("Ecos") and real % 2 == 0 then
			task.delay(stats.interval / 3, function()
				for _, player in Players:GetPlayers() do
					Digging.flash(player, { fake = true })
				end
			end)
		end
		Remotes.Notify:FireAllClients(Lines.beacon)
		task.wait(stats.interval)
	end
end

---------------------------------------------------------------------------------------------
-- API para los demás sistemas
---------------------------------------------------------------------------------------------

-- Llamado al morir: el hoyo a medias queda en el suelo.
function Digging.forget(player: Player)
	leaveHole(digState[player])
	digState[player] = nil
end

-- Posición del spot común sin cavar más cercano dentro de `range` (olfato de Eco).
function Digging.nearestCommon(pos: Vector3, range: number): Vector3?
	local spot = nearestOf(commonSpots, pos, range)
	return spot and spot.pos or nil
end

function Digging.start()
	makeShovel()
	DayNight.DayStarted.Event:Connect(regenerateDay)
	DayNight.NightStarted.Event:Connect(function()
		task.spawn(beaconLoop)
		Digging.addLoose(Config.NIGHT_LOOSE_ITEMS) -- de noche lo suelto vale ×1.5: salir paga
	end)
	Run.Looped.Event:Connect(newLostSpot)
	Run.Restarted.Event:Connect(function()
		lostSpot, spotsMade = nil, 0
	end)
	-- Un objeto volvió a esconderse (bulto perdido) y no había lugar marcado: marcar uno
	Run.Changed.Event:Connect(function(key: string)
		if key == "lost" and not lostSpot and #Run.freeLost() > 0 then
			newLostSpot()
		end
	end)

	Remotes.Dig.OnServerEvent:Connect(onDig) -- sin argumentos: se ignoran los extras

	Players.PlayerAdded:Connect(function(player)
		task.delay(2, function()
			Remotes.MapDug:FireClient(player, dugToday) -- el mapa de quien llega tarde
		end)
	end)
	Players.PlayerRemoving:Connect(function(player)
		lastDig[player] = nil
		lastIntensity[player] = nil
		leaveHole(digState[player])
		digState[player] = nil
	end)

	task.spawn(function()
		while true do
			task.wait(0.5)
			detectorTick()
		end
	end)
end

return Digging
