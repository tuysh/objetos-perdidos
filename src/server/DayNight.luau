-- Ciclo día/noche: anima Lighting y publica la fase en atributos de workspace.
local Lighting = game:GetService("Lighting")
local TweenService = game:GetService("TweenService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)

local DayNight = {}
DayNight.DayStarted = Instance.new("BindableEvent")
DayNight.NightStarted = Instance.new("BindableEvent")

local phase = "Day"
local day = 0

local LOOKS = {
	Day = { Brightness = 2, Ambient = Color3.fromRGB(110, 110, 110), OutdoorAmbient = Color3.fromRGB(128, 128, 128) },
	Night = { Brightness = 0, Ambient = Color3.fromRGB(8, 8, 14), OutdoorAmbient = Color3.fromRGB(12, 12, 20) },
}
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
	if name == "Day" then
		DayNight.DayStarted:Fire()
	else
		DayNight.NightStarted:Fire()
	end
	local from, to = CLOCK[name][1], CLOCK[name][2]
	local start = os.clock()
	while os.clock() - start < length do
		local t = (os.clock() - start) / length
		Lighting.ClockTime = (from + (to - from) * t) % 24
		task.wait(0.1)
	end
end

function DayNight.start()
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
