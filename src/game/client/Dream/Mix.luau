-- Controles locales del álbum. Los fundidos de la historia actúan en grupos
-- distintos para conservar la elección del jugador al cruzar o ver los créditos.
local SoundService = game:GetService("SoundService")
local Tween = game:GetService("TweenService")
local Sfx = require(game:GetService("ReplicatedStorage").Common.Sfx)
local Mix = {}

local function group(name,parent)
	local channel = Instance.new("SoundGroup")
	channel.Name = name
	channel.Volume = 1
	channel.Parent = parent or SoundService
	return channel
end

Mix.bed = group("DreamAmbience")
Mix.music = group("Music",Mix.bed)
Mix.air = group("Air",Mix.bed)
Mix.effects = group("DreamEffects")
local world = group("World",Mix.effects)
Sfx.setDefaultGroup(world)

local levels = { music=100, air=100, effects=100 }
local function set(key,percent)
	levels[key] = percent
	Tween:Create(Mix[key],TweenInfo.new(0.1),{Volume=percent/100}):Play()
end

function Mix.level(key)
	return levels[key]
end

function Mix.adjust(key,delta)
	set(key,math.clamp(levels[key]+delta,0,100))
end

function Mix.reset()
	for key in levels do set(key,100) end
end

-- En el último plano solo queda el giro de la puerta, aún sujeto a Efectos.
function Mix.isolate(on)
	Tween:Create(world,TweenInfo.new(0.14),{Volume=if on then 0 else 1}):Play()
end

return Mix
