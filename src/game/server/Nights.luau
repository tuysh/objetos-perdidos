-- Noches (docs/diseno-loop.md, secciones 4, 5 y 9):
--   · Condiciones: se tiran y se anuncian al empezar el atardecer; desde la Noche 8 puede haber
--     dos (y tres desde la 25). Nunca Ciega + Silenciosa. Cada una suma su bono al amanecer.
--   · Luna roja: la primera noche Roja de la partida enciende la luz de la visión.
--   · Tiempo afuera: quien pasa 60 s fuera del refugio de noche cobra ×1.5 al amanecer.
--   · Amanecer: bono = (BASE + PER_NIGHT × N) × (1 + condiciones) × (1 + racha) × (afuera)
--     × eventos; racha, grietas que se cierran, mejoras agrietadas que sanan solas, récords,
--     red contra espirales y piedad. Manda el resumen al cliente (DawnUi).
--
-- Atributos de workspace: NightConds (JSON) · NightModText · RedMoon · NightMod (la primera, compat.)
local Players = game:GetService("Players")
local Lighting = game:GetService("Lighting")
local HttpService = game:GetService("HttpService")
local TweenService = game:GetService("TweenService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerScriptService = game:GetService("ServerScriptService")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Collection = require(ServerScriptService.Common.Collection)
local Records = require(ServerScriptService.Common.Records)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local Run = require(script.Parent.Run)
local DayNight = require(script.Parent.DayNight)
local PlayerData = require(script.Parent.PlayerData)

local Nights = {}
-- (n) el amanecer de la noche n ya se cobró (Endings, métricas)
Nights.Survived = Instance.new("BindableEvent")

local TEXT = Lines.nightMods
local LOOK = {
	Roja = { TintColor = Color3.fromRGB(255, 120, 110), Brightness = -0.05, Contrast = 0.15, Saturation = 0.2 },
	Ciega = { TintColor = Color3.fromRGB(200, 200, 215), Brightness = -0.2, Contrast = 0.2, Saturation = -0.3 },
}
local NEUTRAL = { TintColor = Color3.new(1, 1, 1), Brightness = 0, Contrast = 0, Saturation = 0 }

local conds = {} :: { string } -- condiciones de la noche que viene (o la actual)
local condsNight = -1
local effect: ColorCorrectionEffect
local redSeen = false -- la luz de la visión sale una sola vez por partida
local lastDawn = 0 -- última noche cobrada (el día sin fin cobra antes del amanecer siguiente)
local pillar: Model? = nil

function Nights.number(): number
	return DayNight.getDay()
end

function Nights.conditions(): { string }
	return conds
end

function Nights.has(id: string): boolean
	return table.find(conds, id) ~= nil
end

function Nights.isRedMoon(): boolean
	return DayNight.getPhase() == "Night" and Nights.has("Roja")
end

-- Compat.: la primera condición (Creature usa "Silenciosa", etc.).
function Nights.mod(): string?
	return if DayNight.getPhase() == "Night" then conds[1] else nil
end

local function exclusive(a: string, b: string): boolean
	for _, pair in Config.CONDITIONS_EXCLUSIVE do
		if (pair[1] == a and pair[2] == b) or (pair[1] == b and pair[2] == a) then
			return true
		end
	end
	return false
end

-- ¿El Final 3 está cargado? (5 peticiones del visitante cumplidas por alguien presente)
local function final3Loaded(): boolean
	for _, player in Players:GetPlayers() do
		if Collection.count(player, "requests") >= Config.VISITOR_REQUESTS_NEEDED then
			return true
		end
	end
	return false
end

-- Tira las condiciones de la noche n (idempotente).
local function decide(n: number)
	if condsNight == n then
		return
	end
	condsNight = n
	table.clear(conds)
	if Run.hasMod("SiempreRoja") then
		table.insert(conds, "Roja")
	end
	if n < Config.CONDITIONS_FROM_NIGHT then
		return
	end
	local rng = Run.rng("conditions", n)
	local want = 1
	if rng:NextNumber() < Config.doubleChance(n) then
		want += 1
	end
	if n >= Config.TRIPLE_FROM_NIGHT and rng:NextNumber() < Config.TRIPLE_CHANCE then
		want += 1
	end
	local redWeight = if final3Loaded() then Config.FINAL3_RED_WEIGHT else 1
	while #conds < want do
		local pool, total = {}, 0
		for _, id in Config.CONDITION_ORDER do
			local def = Config.CONDITIONS[id]
			local ok = not table.find(conds, id) and n >= (def.fromNight or 0)
			for _, other in conds do
				ok = ok and not exclusive(id, other)
			end
			if ok then
				local w = if id == "Roja" then redWeight else 1
				table.insert(pool, { id = id, w = w })
				total += w
			end
		end
		if total <= 0 then
			break
		end
		local r = rng:NextNumber() * total
		for _, e in pool do
			r -= e.w
			if r <= 0 then
				table.insert(conds, e.id)
				break
			end
		end
	end
end

-- Suma de los bonos de condición de esta noche (Roja + De Muchos = +90 %).
function Nights.conditionBonus(): number
	local b = 0
	for _, id in conds do
		b += Config.CONDITIONS[id].bonus
	end
	return b
end

local function publish()
	workspace:SetAttribute("NightConds", HttpService:JSONEncode(conds))
	local texts = {}
	for _, id in conds do
		table.insert(texts, TEXT[id])
	end
	workspace:SetAttribute("NightModText", table.concat(texts, "  ·  "))
	workspace:SetAttribute("NightMod", conds[1] or "")
end

---------------------------------------------------------------------------------------------
-- Luna roja: columna de luz cálida dentro del mapa, hacia la casa lejana. Entrar muestra la visión.
---------------------------------------------------------------------------------------------
local function buildPillar(n: number)
	local hill = workspace:GetAttribute("HouseHill")
	local dir = typeof(hill) == "Vector3" and Vector3.new(hill.X, 0, hill.Z) or Vector3.new(0, 0, -1)
	dir = if dir.Magnitude > 0.1 then dir.Unit else Vector3.new(0, 0, -1)
	local flatPos = dir * (Config.MAP_SIZE / 2 - 30)
	local base = Vector3.new(flatPos.X, require(script.Parent.TerrainGen).groundAt(flatPos.X, flatPos.Z), flatPos.Z)
	local m = Instance.new("Model")
	m.Name = "LuzLunaRoja"
	local function part(size: Vector3, offset: number, transparency: number): Part
		local p = Instance.new("Part")
		p.Anchored, p.CanCollide, p.CanQuery, p.CanTouch = true, false, false, false
		p.Material = Enum.Material.Neon
		p.Color = Color3.fromRGB(255, 190, 120)
		p.Transparency = transparency
		p.Shape = Enum.PartType.Cylinder
		p.Size = size
		p.CFrame = CFrame.new(base + Vector3.new(0, offset, 0)) * CFrame.Angles(0, 0, math.rad(90))
		p.Parent = m
		return p
	end
	local core = part(Vector3.new(400, 3, 3), 200, 0.2)
	part(Vector3.new(400, 10, 10), 200, 0.8)
	part(Vector3.new(0.4, 12, 12), 0.2, 0.3) -- círculo en el suelo
	local light = Instance.new("PointLight")
	light.Color, light.Range, light.Brightness = Color3.fromRGB(255, 170, 110), 40, 3
	light.Parent = part(Vector3.new(1, 1, 1), 3, 1)
	m.PrimaryPart = core
	m.Parent = workspace
	pillar = m
	local seen = {}
	task.spawn(function()
		while pillar == m and m.Parent and Nights.number() == n and DayNight.getPhase() == "Night" do
			for _, player in Players:GetPlayers() do
				local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
				if root and not seen[player] and (Vector3.new(root.Position.X, 0, root.Position.Z) - Vector3.new(base.X, 0, base.Z)).Magnitude <= 6 then
					seen[player] = true
					-- ~20 s de visión a pantalla completa: la criatura no lo persigue mientras tanto
					player:SetAttribute("InVision", true)
					task.delay(24, function()
						player:SetAttribute("InVision", nil)
					end)
					Remotes.Vision:FireClient(player)
					Collection.award(player, "vision")
				end
			end
			task.wait(0.25)
		end
	end)
end

---------------------------------------------------------------------------------------------
-- Atardecer, noche y amanecer
---------------------------------------------------------------------------------------------

local function onDusk()
	local n = DayNight.getDay()
	decide(n)
	publish()
	if #conds > 0 then
		Remotes.Notify:FireAllClients(string.format(Lines.duskConditions, workspace:GetAttribute("NightModText")))
	end
	Remotes.Dusk:FireAllClients(conds)
end

local function onNight()
	local n = DayNight.getDay()
	decide(n) -- por si no hubo atardecer (el hijo madruga lo acorta, no lo quita)
	publish()
	local red = Nights.has("Roja")
	workspace:SetAttribute("RedMoon", red)
	if red and not redSeen then
		redSeen = true
		Remotes.Notify:FireAllClients(Lines.redMoon)
		buildPillar(n)
	end
	local look = if red then LOOK.Roja elseif Nights.has("Ciega") then LOOK.Ciega else NEUTRAL
	TweenService:Create(effect, TweenInfo.new(5), look):Play()
	if #conds >= 3 then
		Run.awardAll("tres_condiciones")
	end
	for _, player in Players:GetPlayers() do
		local profile = PlayerData.get(player)
		if profile then
			profile.OutsideNight = 0
		end
	end
end

local NIGHT_ACHIEVEMENTS = { [1] = "primera_noche", [5] = "cinco_noches", [10] = "noche_10", [20] = "noche_20", [30] = "noche_30" }

-- Cobra la noche `n` para todos. eventMult viene de los eventos (El hijo madruga, Vigilia, día sin fin).
local function dawn(n: number, eventMult: number)
	if n <= lastDawn then
		return
	end
	lastDawn = n
	local spiralAny = 0
	local wasRed = table.find(conds, "Roja") ~= nil
	local condBonus = Nights.conditionBonus()
	local condList = table.clone(conds)
	for _, player in Players:GetPlayers() do
		local profile = PlayerData.get(player)
		if not profile or profile.Out then
			continue
		end
		local died = profile.DiedNight == n
		local summary = {
			night = n,
			died = died,
			delivered = Run.deliveredCount(),
			total = #Config.LOST_ITEMS,
			conditions = condList,
			bonus = 0,
			streak = profile.Streak,
			grietas = profile.Grietas,
		}
		if died then
			if profile.DiedNight - 1 == profile.PrevDiedNight then
				-- Red contra espirales: dos noches seguidas muerto → el día vende +50 % y la piedad sube
				profile.SpiralDay = DayNight.getDay()
				spiralAny = 1
			end
		else
			profile.Streak += 1
			profile.CleanNights += 1
			local streakBonus = math.min(Config.STREAK_BONUS_CAP, Config.STREAK_BONUS_STEP * profile.Streak)
			local outside = profile.OutsideNight >= Config.OUTSIDE_BONUS_SECONDS
			local bonus = (Config.DAWN_BONUS_BASE + Config.DAWN_BONUS_PER_NIGHT * n) * (1 + condBonus) * (1 + streakBonus)
				* (if outside then Config.OUTSIDE_BONUS_MULT else 1) * eventMult
			bonus = math.floor(bonus + 0.5)
			profile.Money += bonus
			summary.bonus, summary.streak, summary.outside = bonus, profile.Streak, outside
			if profile.CleanNights >= Config.CRACK_SELF_HEAL_NIGHTS and next(profile.Cracked) then
				table.clear(profile.Cracked)
				summary.crackHealed = true
			end
			if profile.Grietas > 0 and profile.CleanNights % Config.GRIETA_HEAL_NIGHTS == 0 then
				profile.Grietas -= 1
				summary.grietaHealed = true
			end
			if NIGHT_ACHIEVEMENTS[n] then
				Collection.award(player, NIGHT_ACHIEVEMENTS[n])
			end
			if wasRed and outside then
				Collection.award(player, "roja_afuera")
			end
			Collection.rollCollectible(player, 0.1)
		end
		-- Récord: noches sobrevividas (aunque hoy muriera, llegó hasta aquí)
		local survivedTo = if died then n - 1 else n
		local before = Collection.records(player).best
		if survivedTo > 0 then
			Collection.record(player, survivedTo, math.floor(survivedTo * Run.modsMultiplier() * 100) / 100)
			Records.submitDaily(player, survivedTo)
		end
		summary.record = math.max(before, survivedTo)
		summary.newBest = survivedTo > before
		summary.grietas = profile.Grietas
		profile.OutsideNight = 0
		PlayerData.sync(player)
		Remotes.Dawn:FireClient(player, summary)
	end
	Run.dawnPity(spiralAny)
	Nights.Survived:Fire(n)
end

local function onDay()
	workspace:SetAttribute("RedMoon", false)
	if pillar then
		pillar:Destroy()
		pillar = nil
	end
	TweenService:Create(effect, TweenInfo.new(5), NEUTRAL):Play()
	local prev = DayNight.getDay() - 1
	if prev >= 1 then
		-- El hijo madruga (dawnMult) y la Vigilia completa (vigilMult) multiplican el bono
		dawn(prev, (Run.nightFlag("dawnMult") or 1) * (Run.nightFlag("vigilMult") or 1))
	end
	table.clear(conds)
	condsNight = -1
	publish()
end

-- Seguimiento de la noche: segundos afuera (bono ×1.5).
local function nightTick(dt: number)
	if DayNight.getPhase() ~= "Night" then
		return
	end
	for _, player in Players:GetPlayers() do
		local profile = PlayerData.get(player)
		local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
		local humanoid = player.Character and player.Character:FindFirstChildOfClass("Humanoid")
		if profile and root and humanoid and humanoid.Health > 0 and not Config.isInRefuge(root.Position) then
			profile.OutsideNight += dt
		end
	end
end

function Nights.start()
	effect = Instance.new("ColorCorrectionEffect")
	effect.Name = "NightMod"
	effect.Parent = Lighting
	publish()
	workspace:SetAttribute("RedMoon", false)
	DayNight.DuskStarted.Event:Connect(onDusk)
	DayNight.NightStarted.Event:Connect(onNight)
	DayNight.DayStarted.Event:Connect(onDay)
	-- El día que no termina cuenta como noche sobrevivida (con su ×1.5)
	DayNight.EndlessDayEnded.Event:Connect(function()
		dawn(DayNight.getDay(), Run.dayFlag("dawnMult") or 1)
	end)
	Run.Restarted.Event:Connect(function()
		redSeen, lastDawn = false, 0
	end)
	task.spawn(function()
		while true do
			nightTick(task.wait(1))
		end
	end)
end

return Nights
