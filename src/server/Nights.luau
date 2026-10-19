-- Noches que escalan: cada noche es más dura y puede traer una "condición" distinta.
local Players = game:GetService("Players")
local Lighting = game:GetService("Lighting")
local TweenService = game:GetService("TweenService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local DayNight = require(script.Parent.DayNight)
local PlayerData = require(script.Parent.PlayerData)

local Nights = {}

local MODS = { "Roja", "Ciega", "Muchos", "Silenciosa", "Ecos" }
local TEXT = {
	Roja = "NOCHE ROJA — no te detengas",
	Ciega = "NOCHE CIEGA — la luz es tuya",
	Muchos = "NOCHE DE MUCHOS — no estás solo",
	Silenciosa = "NOCHE SILENCIOSA — escucha",
	Ecos = "NOCHE DE ECOS — no todo brillo es verdad",
}
local LOOK = {
	Roja = { TintColor = Color3.fromRGB(255, 120, 110), Brightness = -0.05, Contrast = 0.15, Saturation = 0.2 },
	Ciega = { TintColor = Color3.fromRGB(200, 200, 215), Brightness = -0.2, Contrast = 0.2, Saturation = -0.3 },
}
local NEUTRAL = { TintColor = Color3.new(1, 1, 1), Brightness = 0, Contrast = 0, Saturation = 0 }

local mods = {} -- [nightNumber] = modId | false
local lastMod = nil
local died = {} -- [Player] = número de la noche en que murió
local survived = {} -- [Player] = noches sobrevividas en esta sesión
local effect: ColorCorrectionEffect
local redNight = nil -- noche (número) de la Luna roja; solo una por sesión
local pillar: Model? = nil

function Nights.number(): number
	return DayNight.getDay()
end

-- Elige (una sola vez por noche) la condición; idempotente para que el orden de listeners no importe.
function Nights.mod(): string?
	if DayNight.getPhase() ~= "Night" then
		return nil
	end
	local n = Nights.number()
	if mods[n] == nil then
		local pick = false
		if not redNight and n >= Config.RED_MOON_FROM_NIGHT and math.random() < Config.RED_MOON_CHANCE then
			redNight = n -- la Luna roja reemplaza la condición de esa noche
		elseif n >= Config.NIGHT_MODS_FROM_NIGHT then
			repeat
				pick = MODS[math.random(#MODS)]
			until pick ~= lastMod
			lastMod = pick
		end
		mods[n] = pick
	end
	return mods[n] or nil
end

function Nights.isRedMoon(): boolean
	Nights.mod() -- decide la noche si aún no se decidió
	return DayNight.getPhase() == "Night" and redNight == Nights.number()
end

function Nights.creatureSpeed(): number
	local n = Nights.number()
	local base = math.min(Config.CREATURE_SPEED_MAX, Config.CREATURE_SPEED + (n - 1) * Config.CREATURE_SPEED_PER_NIGHT)
	-- Luna roja: más rápida, pero con tope (a x1.2 sin tope superaba al jugador base desde la noche 3)
	return math.min(Config.CREATURE_SPEED_MAX, (base + (Nights.mod() == "Roja" and 2 or 0)) * (Nights.isRedMoon() and 1.1 or 1))
end

function Nights.damageBonus(): number
	return (Nights.number() - 1) * Config.DAMAGE_PER_NIGHT
end

function Nights.creatureCount(): number
	return 1 + (Nights.number() >= Config.EXTRA_CREATURE_FROM_NIGHT and 1 or 0) + (Nights.mod() == "Muchos" and 1 or 0)
end

function Nights.breachBonus(): number
	return (Nights.number() - 1) * Config.BREACH_BONUS_PER_NIGHT
end

function Nights.markDied(player: Player)
	if DayNight.getPhase() == "Night" then
		died[player] = Nights.number()
	end
end

local function falseEchoes(n: number)
	while DayNight.getPhase() == "Night" and Nights.number() == n do
		task.wait(8 + math.random() * 4)
		if DayNight.getPhase() ~= "Night" or Nights.number() ~= n then
			return
		end
		local half = Config.MAP_SIZE / 2 - Config.MAP_MARGIN
		local x, z = math.random(-half, half), math.random(-half, half)
		local pos = Vector3.new(x, require(script.Parent.TerrainGen).groundAt(x, z), z)
		for _, player in Players:GetPlayers() do
			Remotes.Beacon:FireClient(player, pos)
		end
	end
end

-- Luna roja: columna de luz cálida dentro del mapa, hacia la casa lejana. Entrar muestra la visión.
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
					-- ~20 s de visión a pantalla completa: la criatura no lo persigue mientras tanto (Creature.findTarget)
					player:SetAttribute("InVision", true)
					task.delay(24, function()
						player:SetAttribute("InVision", nil)
					end)
					Remotes.Vision:FireClient(player)
					require(script.Parent.Collection).award(player, "vision")
				end
			end
			task.wait(0.25)
		end
	end)
end

local function onNight()
	local n = Nights.number()
	local mod = Nights.mod()
	local red = Nights.isRedMoon()
	workspace:SetAttribute("RedMoon", red)
	if red and not pillar then
		Remotes.Notify:FireAllClients("La Luna está roja. Algo encendió una luz en la casa.")
		buildPillar(n)
	end
	workspace:SetAttribute("NightMod", mod or "")
	workspace:SetAttribute("NightModText", mod and TEXT[mod] or "")
	TweenService:Create(effect, TweenInfo.new(5), LOOK[mod] or NEUTRAL):Play()
	if mod then
		Remotes.Notify:FireAllClients(TEXT[mod])
	end
	if mod == "Ecos" then
		task.spawn(falseEchoes, n)
	end
end

local function onDay()
	workspace:SetAttribute("RedMoon", false)
	if pillar then
		pillar:Destroy()
		pillar = nil
	end
	workspace:SetAttribute("NightMod", "")
	workspace:SetAttribute("NightModText", "")
	TweenService:Create(effect, TweenInfo.new(5), NEUTRAL):Play()
	local prev = DayNight.getDay() - 1
	if prev < 1 then
		return
	end
	local Collection = require(script.Parent.Collection)
	for _, player in Players:GetPlayers() do
		local profile = PlayerData.get(player)
		if profile and died[player] ~= prev then
			local bonus = Config.SURVIVAL_BONUS_PER_NIGHT * prev
			profile.Money += bonus
			PlayerData.sync(player)
			Remotes.Notify:FireClient(player, "Sobreviviste la noche " .. prev .. " (+$" .. bonus .. ")")
			survived[player] = (survived[player] or 0) + 1
			Collection.award(player, "primera_noche")
			if survived[player] >= 5 then
				Collection.award(player, "cinco_noches")
			end
			Collection.rollCollectible(player, 0.15)
		end
	end
end

function Nights.start()
	effect = Instance.new("ColorCorrectionEffect")
	effect.Name = "NightMod"
	effect.Parent = Lighting
	workspace:SetAttribute("NightMod", "")
	workspace:SetAttribute("NightModText", "")
	workspace:SetAttribute("RedMoon", false)
	DayNight.NightStarted.Event:Connect(onNight)
	DayNight.DayStarted.Event:Connect(onDay)
	if DayNight.getPhase() == "Night" then
		task.defer(onNight)
	end
	Players.PlayerRemoving:Connect(function(player)
		died[player] = nil
		survived[player] = nil
	end)
end

return Nights
