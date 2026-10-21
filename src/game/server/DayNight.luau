-- Ciclo día/noche (docs/diseno-loop.md, sección 4): anima Lighting y publica la fase.
--   Día 1 de DAY1_LENGTH, los demás de DAY_LENGTH; los últimos DUSK_WARNING s son el atardecer.
--   Noche N de Config.nightLength(N) (× 1.5 con el modificador Noches largas).
--   Reloj: el día va de 7:00 a 21:00 y la noche de 21:00 a 6:00. CallTime se dispara a las 3:17.
-- Los eventos pueden: acelerar el tiempo (setTimeScale), adelantar la noche (shortenDay) o
-- quitarla (endlessDay: el día dura el doble y cuenta como noche sobrevivida).
--
-- Atributos de workspace: Phase ("Day"|"Night") · DayNumber · PhaseEnds (tiempo del servidor) ·
-- Dusk (bool) · EndlessDay (bool). El reloj se lee de Lighting.ClockTime.
local Lighting = game:GetService("Lighting")
local TweenService = game:GetService("TweenService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local Run = require(script.Parent.Run)

local DayNight = {}
DayNight.DayStarted = Instance.new("BindableEvent")
DayNight.NightStarted = Instance.new("BindableEvent")
DayNight.DuskStarted = Instance.new("BindableEvent") -- aviso de atardecer (las condiciones se anuncian aquí)
DayNight.CallTime = Instance.new("BindableEvent") -- las 3:17 de la noche
-- El día que no termina acabó: cuenta como noche sobrevivida (Nights da el bono del amanecer).
DayNight.EndlessDayEnded = Instance.new("BindableEvent")

local phase = "Day"
local day = 0
local scales = {} -- [clave] = multiplicador del tiempo (Habitación amarilla)
local length, elapsed = 0, 0
local duskAt = math.huge
local dusk = false
local endless = false -- el día de hoy no tiene noche
local restartRequested = false

-- Día dreamcore: pastel, sobresaturado, demasiado brillante. Atardecer: rosa y naranja. Noche: azul casi negro.
local LOOKS = {
	Day = {
		Brightness = 2.5, Ambient = Color3.fromRGB(150, 135, 150), OutdoorAmbient = Color3.fromRGB(200, 185, 205),
		ColorShift_Top = Color3.fromRGB(255, 225, 235), EnvironmentDiffuseScale = 0.6, EnvironmentSpecularScale = 0.4,
	},
	Dusk = {
		Brightness = 1.4, Ambient = Color3.fromRGB(120, 90, 110), OutdoorAmbient = Color3.fromRGB(190, 130, 150),
		ColorShift_Top = Color3.fromRGB(255, 160, 140), EnvironmentDiffuseScale = 0.4, EnvironmentSpecularScale = 0.3,
	},
	Night = {
		Brightness = 0, Ambient = Color3.fromRGB(4, 6, 18), OutdoorAmbient = Color3.fromRGB(8, 12, 34),
		ColorShift_Top = Color3.fromRGB(0, 0, 0), EnvironmentDiffuseScale = 0.1, EnvironmentSpecularScale = 0.1,
	},
}
local ATMOS = {
	Day = { Density = 0.32, Haze = 1.6, Glare = 0.4, Color = Color3.fromRGB(255, 220, 235), Decay = Color3.fromRGB(190, 220, 255) },
	Dusk = { Density = 0.38, Haze = 2.4, Glare = 0.8, Color = Color3.fromRGB(255, 170, 160), Decay = Color3.fromRGB(150, 110, 170) },
	Night = { Density = 0.42, Haze = 2.2, Glare = 0, Color = Color3.fromRGB(14, 20, 48), Decay = Color3.fromRGB(4, 6, 20) },
}
local GRADE = {
	Day = { Saturation = 0.3, Contrast = 0.05, Brightness = 0.03, TintColor = Color3.fromRGB(255, 245, 250) },
	Dusk = { Saturation = 0.15, Contrast = 0.1, Brightness = 0, TintColor = Color3.fromRGB(255, 215, 205) },
	Night = { Saturation = -0.35, Contrast = 0.12, Brightness = -0.02, TintColor = Color3.fromRGB(190, 205, 255) },
}
-- Sueño: lo lejano se desenfoca (más de noche) y el sol de día echa rayos suaves
local FOCUS = {
	Day = { FarIntensity = 0.14, FocusDistance = 55, InFocusRadius = 60, NearIntensity = 0 },
	Dusk = { FarIntensity = 0.2, FocusDistance = 45, InFocusRadius = 50, NearIntensity = 0 },
	Night = { FarIntensity = 0.32, FocusDistance = 30, InFocusRadius = 35, NearIntensity = 0 },
}
local RAYS = {
	Day = { Intensity = 0.07, Spread = 0.7 },
	Dusk = { Intensity = 0.12, Spread = 0.9 },
	Night = { Intensity = 0, Spread = 0.5 },
}

local atmosphere, grade, focus, sunRays

function DayNight.getPhase()
	return phase
end

-- Número de día (1 = primer día). La noche N sigue al día N. También en workspace "DayNumber".
function DayNight.getDay()
	return day
end

function DayNight.isDusk(): boolean
	return dusk
end

function DayNight.isEndlessDay(): boolean
	return endless
end

local function scale(): number
	local s = 1
	for _, k in scales do
		s *= k
	end
	return s
end

-- Segundos (reales) que le quedan a la fase.
function DayNight.timeLeft(): number
	return math.max(0, (length - elapsed) / scale())
end

-- Fracción recorrida de la fase (0..1).
function DayNight.progress(): number
	return if length > 0 then math.clamp(elapsed / length, 0, 1) else 0
end

local function publishEnds()
	workspace:SetAttribute("PhaseEnds", workspace:GetServerTimeNow() + DayNight.timeLeft())
end

-- El tiempo corre `k` veces más rápido mientras la clave esté puesta (nil = quitar).
function DayNight.setTimeScale(key: string, k: number?)
	scales[key] = k
	publishEnds()
end

-- El hijo madruga: la noche empieza `seconds` antes y el atardecer dura solo `duskLen`.
function DayNight.shortenDay(seconds: number, duskLen: number)
	if phase ~= "Day" then
		return
	end
	length = math.max(elapsed + duskLen + 5, length - seconds)
	duskAt = length - duskLen
	publishEnds()
end

-- El día que no termina: el día dura el doble y no hay noche.
function DayNight.endlessDay(mult: number)
	if phase ~= "Day" then
		return
	end
	endless = true
	workspace:SetAttribute("EndlessDay", true)
	length *= mult
	duskAt = math.huge
	publishEnds()
end

-- Partida nueva: vuelve al Día 1 al terminar la fase actual.
function DayNight.restart()
	restartRequested = true
	elapsed = length
end

local function look(name: string, time: number)
	TweenService:Create(Lighting, TweenInfo.new(time), LOOKS[name]):Play()
	TweenService:Create(atmosphere, TweenInfo.new(time), ATMOS[name]):Play()
	TweenService:Create(grade, TweenInfo.new(time), GRADE[name]):Play()
	TweenService:Create(focus, TweenInfo.new(time), FOCUS[name]):Play()
	TweenService:Create(sunRays, TweenInfo.new(time), RAYS[name]):Play()
end

local function runPhase(name: string, len: number)
	phase = name
	length, elapsed = len, 0
	dusk = false
	if name == "Day" then
		day += 1
		workspace:SetAttribute("DayNumber", day)
		duskAt = len - Config.DUSK_WARNING
	else
		duskAt = math.huge
	end
	workspace:SetAttribute("Phase", name)
	workspace:SetAttribute("Dusk", false)
	publishEnds()
	look(name, 4)
	if name == "Day" and Run.isTruth() then
		-- Con Verdad alta el cielo amanece más blanco (señal indirecta: nunca un número)
		grade.TintColor = Color3.new(1, 1, 1)
		grade.Saturation = -0.15
		TweenService:Create(grade, TweenInfo.new(20), GRADE.Day):Play()
	end
	if name == "Day" then
		DayNight.DayStarted:Fire()
	else
		DayNight.NightStarted:Fire()
	end

	local clock = if name == "Day" then Config.DAY_CLOCK else Config.NIGHT_CLOCK
	local called = false
	-- Algunas noches (desde la 3) el tiempo tartamudea: el reloj salta hacia atrás una vez.
	local stutterAt = if name == "Night" and day >= 3 and math.random() < 0.5 then len * (0.3 + math.random() * 0.4) else nil
	local offset = 0
	local last = os.clock()
	local lastEnds = 0
	while elapsed < length do
		task.wait(0.1)
		local now = os.clock()
		elapsed += (now - last) * scale()
		last = now
		if not dusk and elapsed >= duskAt then
			dusk = true
			workspace:SetAttribute("Dusk", true)
			look("Dusk", 6)
			DayNight.DuskStarted:Fire()
		end
		if stutterAt and elapsed >= stutterAt then
			stutterAt = nil
			offset = -1.5
			Remotes.Notify:FireAllClients(Lines.clockStutter)
		end
		local t = math.clamp(elapsed / length, 0, 1)
		local clockNow = clock[1] + (clock[2] - clock[1]) * t + offset
		Lighting.ClockTime = clockNow % 24
		if name == "Night" and not called and clockNow >= Config.CALL_TIME + 24 then
			called = true
			DayNight.CallTime:Fire()
		end
		if now - lastEnds > 1 then
			lastEnds = now
			publishEnds()
		end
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
	focus = Instance.new("DepthOfFieldEffect")
	focus.Name = "DreamFocus"
	for k, v in FOCUS.Day do
		focus[k] = v
	end
	focus.Parent = Lighting
	sunRays = Instance.new("SunRaysEffect")
	sunRays.Name = "DreamRays"
	for k, v in RAYS.Day do
		sunRays[k] = v
	end
	sunRays.Parent = Lighting
	for k, v in LOOKS.Day do
		Lighting[k] = v
	end
	workspace:SetAttribute("Phase", "Day")
	workspace:SetAttribute("Dusk", false)
	workspace:SetAttribute("EndlessDay", false)
	workspace:SetAttribute("PhaseEnds", workspace:GetServerTimeNow() + Config.DAY1_LENGTH)
	Lighting.ClockTime = Config.DAY_CLOCK[1]
	-- Diferido: el primer DayStarted debe llegar después de que los demás módulos conecten
	task.defer(function()
		task.wait()
		while true do
			if restartRequested then
				restartRequested = false
				day = 0
			end
			runPhase("Day", if day == 0 then Config.DAY1_LENGTH else Config.DAY_LENGTH)
			if restartRequested then
				continue
			end
			if endless then
				endless = false
				workspace:SetAttribute("EndlessDay", false)
				DayNight.EndlessDayEnded:Fire()
				continue -- no hay noche: el siguiente día empieza ya
			end
			local nightLen = Config.nightLength(day) * (if Run.hasMod("NochesLargas") then 1.5 else 1)
			runPhase("Night", nightLen)
		end
	end)
end

return DayNight
