-- Ciclo día/noche: anima Lighting y publica la fase en atributos de workspace.
local Lighting = game:GetService("Lighting")
local TweenService = game:GetService("TweenService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)

local DayNight = {}
DayNight.DayStarted = Instance.new("BindableEvent")
DayNight.NightStarted = Instance.new("BindableEvent")

local phase = "Day"
local day = 0

-- Día dreamcore: pastel, sobresaturado, demasiado brillante. Noche: azul casi negro.
local LOOKS = {
	Day = {
		Brightness = 2.5, Ambient = Color3.fromRGB(150, 135, 150), OutdoorAmbient = Color3.fromRGB(200, 185, 205),
		ColorShift_Top = Color3.fromRGB(255, 225, 235), EnvironmentDiffuseScale = 0.6, EnvironmentSpecularScale = 0.4,
	},
	Night = {
		Brightness = 0, Ambient = Color3.fromRGB(4, 6, 18), OutdoorAmbient = Color3.fromRGB(8, 12, 34),
		ColorShift_Top = Color3.fromRGB(0, 0, 0), EnvironmentDiffuseScale = 0.1, EnvironmentSpecularScale = 0.1,
	},
}
local ATMOS = {
	Day = { Density = 0.32, Haze = 1.6, Glare = 0.4, Color = Color3.fromRGB(255, 220, 235), Decay = Color3.fromRGB(190, 220, 255) },
	Night = { Density = 0.42, Haze = 2.2, Glare = 0, Color = Color3.fromRGB(14, 20, 48), Decay = Color3.fromRGB(4, 6, 20) },
}
local GRADE = {
	Day = { Saturation = 0.3, Contrast = 0.05, Brightness = 0.03, TintColor = Color3.fromRGB(255, 245, 250) },
	Night = { Saturation = -0.35, Contrast = 0.12, Brightness = -0.02, TintColor = Color3.fromRGB(190, 205, 255) },
}

local atmosphere, grade
-- ClockTime: día 8 -> 17, noche 20 -> 28 (= 4, se envuelve)
local CLOCK = {
	Day = { 8, 17 },
	Night = { 20, 28 },
}

function DayNight.getPhase()
	return phase
end

-- Número de día (1 = primer día). También en el atributo workspace "DayNumber".
function DayNight.getDay()
	return day
end

local function runPhase(name, length)
	phase = name
	if name == "Day" then
		day += 1
		workspace:SetAttribute("DayNumber", day)
	end
	local ends = workspace:GetServerTimeNow() + length
	workspace:SetAttribute("Phase", name)
	workspace:SetAttribute("PhaseEnds", ends)
	TweenService:Create(Lighting, TweenInfo.new(4), LOOKS[name]):Play()
	TweenService:Create(atmosphere, TweenInfo.new(4), ATMOS[name]):Play()
	TweenService:Create(grade, TweenInfo.new(4), GRADE[name]):Play()
	if name == "Day" then
		DayNight.DayStarted:Fire()
	else
		DayNight.NightStarted:Fire()
	end
	local from, to = CLOCK[name][1], CLOCK[name][2]
	local start = os.clock()
	-- Algunas noches (desde el día 3) el tiempo tartamudea: el reloj salta hacia atrás una vez.
	local stutterAt = if name == "Night" and day >= 3 and math.random() < 0.5 then length * (0.3 + math.random() * 0.4) else nil
	local offset = 0
	while os.clock() - start < length do
		local elapsed = os.clock() - start
		if stutterAt and elapsed >= stutterAt then
			stutterAt = nil
			offset = -1.5
			Remotes.Notify:FireAllClients("¿Ya era de noche?")
		end
		local t = elapsed / length
		Lighting.ClockTime = (from + (to - from) * t + offset) % 24
		task.wait(0.1)
	end
end

function DayNight.start()
	-- Cielo: muchas estrellas; la luna nativa se oculta y la dibuja el cliente (Moon) en Config.MOON_DIRECTION.
	local sky = Lighting:FindFirstChildOfClass("Sky") or Instance.new("Sky")
	sky.StarCount = 5000
	sky.MoonTextureId = ""
	sky.MoonAngularSize = 0
	sky.SunAngularSize = 30 -- sol enorme y blando
	sky.CelestialBodiesShown = true
	sky.Parent = Lighting
	atmosphere = Lighting:FindFirstChildOfClass("Atmosphere") or Instance.new("Atmosphere")
	atmosphere.Offset = 0.15
	for k, v in ATMOS.Day do
		atmosphere[k] = v
	end
	atmosphere.Parent = Lighting
	grade = Instance.new("ColorCorrectionEffect")
	grade.Name = "DreamGrade"
	for k, v in GRADE.Day do
		grade[k] = v
	end
	grade.Parent = Lighting
	local bloom = Instance.new("BloomEffect")
	bloom.Name = "DreamBloom"
	bloom.Intensity, bloom.Size, bloom.Threshold = 0.6, 40, 1.6
	bloom.Parent = Lighting
	for k, v in LOOKS.Day do
		Lighting[k] = v
	end
	workspace:SetAttribute("Phase", "Day")
	workspace:SetAttribute("PhaseEnds", workspace:GetServerTimeNow() + Config.DAY_LENGTH)
	Lighting.ClockTime = CLOCK.Day[1]
	-- Diferido: el primer DayStarted debe llegar después de que los demás módulos conecten
	task.defer(function()
		task.wait()
		while true do
			runPhase("Day", Config.DAY_LENGTH)
			runPhase("Night", Config.NIGHT_LENGTH)
		end
	end)
end

return DayNight
