-- Sonidos (docs/direccion-arte.md, sección 7). Cada sonido es un tramo de un atlas: el archivo
-- (su ID en Sounds.luau) y dónde empieza y termina (SoundAtlas.luau, lo escribe tools/gen_audio.py).
-- Un nombre sin número elige al azar entre sus variantes: "step.grass" toca step.grass.1, .2…
--
--   Sfx.play(name, opts)          2D, para la interfaz (solo cliente)
--   Sfx.at(where, name, opts)     3D en una BasePart, un Attachment o un Vector3; se borra solo
--   Sfx.loop(name, parent, opts)  en bucle y ya sonando; devuelve el Sound (cámbiale Volume/PlaybackSpeed)
--   Sfx.make(name, parent, opts)  el Sound sin tocar, para quien lo controla
--   Sfx.piece(name, volume, keep, group, cap)  una pieza de música entera, con fundidos (espera)
-- opts: volume, speed (× la velocidad base), vary (± fracción al azar de la velocidad),
--       min / max (distancias del RollOff), group (SoundGroup), looped
-- make y loop siempre devuelven un Sound (mudo si el atlas no tiene ID): nunca hay que revisar nil.
-- Funciona en el servidor (Sounds dentro de partes) y en el cliente.
local Debris = game:GetService("Debris")
local SoundService = game:GetService("SoundService")
local TweenService = game:GetService("TweenService")

local Atlas = require(script.Parent.SoundAtlas)
local Ids = require(script.Parent.Sounds)

local Sfx = {}
local defaultGroup: SoundGroup? = nil

-- El cliente puede regular pasos e interfaz juntos. Un grupo explícito tiene prioridad.
function Sfx.setDefaultGroup(group: SoundGroup?)
	defaultGroup = group
end

export type Options = {
	volume: number?,
	speed: number?,
	vary: number?,
	min: number?,
	max: number?,
	group: SoundGroup?,
	looped: boolean?,
}

-- Respaldo de Roblox solo para los ambientes de siempre, mientras no se suba su atlas: estirados,
-- graves y sucios para que no suenen a juguete. Lo demás, sin ID, no suena.
local FALLBACK = {
	["amb.hum"] = { id = "rbxasset://sounds/electronicpingshort.wav", speed = 0.2, pitch = 0.5, distort = 0.4 },
	["amb.drone"] = { id = "rbxasset://sounds/action_footsteps_plastic.mp3", speed = 0.12, pitch = 0.5, distort = 0.6, echo = 0.8 },
	["son.growl"] = { id = "rbxasset://sounds/action_footsteps_plastic.mp3", speed = 0.18, pitch = 0.5, distort = 0.9 },
	["drowned.growl"] = { id = "rbxasset://sounds/action_footsteps_plastic.mp3", speed = 0.15, pitch = 0.5, distort = 0.9 },
	["heartbeat"] = { id = "rbxasset://sounds/action_footsteps_plastic.mp3", speed = 0.8 },
	["whisper"] = { id = "rbxasset://sounds/swoosh.wav", speed = 0.6, echo = 0.4 },
	["alarm"] = { id = "rbxasset://sounds/electronicpingshort.wav", speed = 0.5 },
	["phone.ring"] = { id = "rbxasset://sounds/electronicpingshort.wav", speed = 1.6 },
	["ui.fragment"] = { id = "rbxasset://sounds/electronicpingshort.wav", speed = 0.22, reverb = 9 },
}

-- Efectos de la biblioteca de Roblox (Pro Sound Effects y Roblox): tienen licencia para cualquier
-- experiencia y no se suben. Son para el ruido largo: el viento, la lluvia y el fuego hechos con
-- ruido los tumbaba el filtro de copyright (hay "brown noise" y "rain sounds" registrados).
-- gain = dB para igualarlos a nuestros atlas (vienen mucho más bajos); speed < 1 = más grave.
local LIBRARY = {
	["amb.wind"] = { id = 9114228774, gain = 11, speed = 0.85, length = 36 }, -- Eerie Wind Constant 1
	["amb.rain"] = { id = 1516791621, gain = 13, speed = 0.9, length = 59.4 }, -- Rain Effect
	["amb.fire"] = { id = 9112780193, gain = 15, speed = 0.95, length = 36 }, -- Fireplace Constant Burning Flame 1
}

-- Variantes: "step.grass" → { "step.grass.1", "step.grass.2", … }
local groups: { [string]: { string } } = {}
for name in Atlas do
	local base = string.match(name, "^(.+)%.%d+$")
	if base then
		groups[base] = groups[base] or {}
		table.insert(groups[base], name)
	end
end

local function resolve(name: string): string?
	if Atlas[name] then
		return name
	end
	local list = groups[name]
	return if list then list[math.random(#list)] else nil
end

local function effect(className: string, props: { [string]: any }, parent: Instance)
	local fx = Instance.new(className)
	for k, v in props do
		fx[k] = v
	end
	fx.Parent = parent
end

-- true si el sonido tiene con qué sonar (su atlas tiene ID, o hay respaldo).
function Sfx.has(name: string): boolean
	local key = resolve(name)
	local entry = key and Atlas[key]
	return (entry ~= nil and (Ids[entry[1]] or "") ~= "") or LIBRARY[name] ~= nil or FALLBACK[name] ~= nil
end

-- Configura `sound` para tocar `name`. Devuelve su duración (s), o nil si no hay con qué sonar.
function Sfx.apply(sound: Sound, name: string): number?
	local lib = LIBRARY[name]
	if lib then
		sound.SoundId = "rbxassetid://" .. lib.id
		sound.PlaybackSpeed = lib.speed
		sound.Looped = true
		-- un compresor que no comprime (Ratio 1) sirve de ganancia: Volume solo llega a ×10
		effect("CompressorSoundEffect", { Ratio = 1, Threshold = 0, GainMakeup = lib.gain }, sound)
		return lib.length
	end
	local key = resolve(name)
	local entry = key and Atlas[key]
	local id = entry and Ids[entry[1]]
	if id and string.match(id, "^%d+$") then
		id = "rbxassetid://" .. id -- en Sounds.luau basta con el número
	end
	if entry and id and id ~= "" then
		sound.SoundId = id
		sound.PlaybackRegionsEnabled = true
		sound.PlaybackRegion = NumberRange.new(entry[2], entry[3])
		sound.LoopRegion = NumberRange.new(entry[2], entry[3]) -- Looped = true repite solo su tramo
		sound.Looped = entry[4] == true
		return entry[3] - entry[2]
	end
	local fb = FALLBACK[name]
	if not fb then
		return nil
	end
	sound.SoundId = fb.id
	sound.PlaybackSpeed = fb.speed or 1
	effect("ReverbSoundEffect", { DecayTime = fb.reverb or 6, WetLevel = 0, DryLevel = -6 }, sound)
	if fb.pitch then
		effect("PitchShiftSoundEffect", { Octave = fb.pitch }, sound)
	end
	if fb.distort then
		effect("DistortionSoundEffect", { Level = fb.distort }, sound)
	end
	if fb.echo then
		effect("EchoSoundEffect", { Delay = fb.echo, Feedback = 0.6, WetLevel = -4 }, sound)
	end
	return 4
end

-- El Sound listo (sin reproducir) y su duración (nil = mudo).
function Sfx.make(name: string, parent: Instance?, opts: Options?): (Sound, number?)
	local o = opts or {}
	local sound = Instance.new("Sound")
	sound.Name = name
	local length = Sfx.apply(sound, name)
	sound.Volume = o.volume or 0.5
	local speed = (o.speed or 1) * (1 + (if o.vary then (math.random() * 2 - 1) * o.vary else 0))
	sound.PlaybackSpeed *= speed
	if o.looped ~= nil then
		sound.Looped = o.looped
	end
	if o.min or o.max then
		sound.RollOffMode = Enum.RollOffMode.InverseTapered
		sound.RollOffMinDistance = o.min or 8
		sound.RollOffMaxDistance = o.max or 120
	end
	local group = o.group or defaultGroup
	if group then
		sound.SoundGroup = group
	end
	sound.Parent = parent
	return sound, if length then length / math.max(speed, 0.05) else nil
end

-- En bucle, ya sonando. Siempre devuelve un Sound (mudo si no hay con qué).
function Sfx.loop(name: string, parent: Instance?, opts: Options?): Sound
	local o = table.clone(opts or {})
	o.looped = true
	local sound = Sfx.make(name, parent or SoundService, o)
	sound:Play()
	return sound
end

-- Una pieza de música en 2D: entra y sale con fundido de 3 s y suena una vez (un bucle, `cap`
-- segundos). Se corta antes si `keep()` deja de dar true. Espera a que termine; false = no
-- había con qué sonar.
function Sfx.piece(name: string, volume: number, keep: () -> boolean, group: SoundGroup?, cap: number?): boolean
	local sound, length = Sfx.make(name, SoundService, { volume = 0, group = group })
	if not length then
		sound:Destroy()
		return false
	end
	local fade = TweenInfo.new(3)
	sound:Play()
	TweenService:Create(sound, fade, { Volume = volume }):Play()
	local stop = os.clock() + (if sound.Looped then cap or length else math.min(length, cap or length)) - 3
	while os.clock() < stop and keep() do
		task.wait(0.25)
	end
	TweenService:Create(sound, fade, { Volume = 0 }):Play()
	task.wait(3)
	sound:Destroy()
	return true
end

local function oneShot(sound: Sound, length: number?)
	if not length then
		sound:Destroy()
		return
	end
	sound:Play()
	Debris:AddItem(sound, length + 0.5)
end

-- 2D (interfaz). Solo en el cliente.
function Sfx.play(name: string, opts: Options?)
	local sound, length = Sfx.make(name, SoundService, opts)
	oneShot(sound, length)
end

-- 3D en una parte, un attachment o un punto del mundo.
function Sfx.at(where: Instance | Vector3, name: string, opts: Options?)
	local o = table.clone(opts or {})
	o.min, o.max = o.min or 8, o.max or 120
	local parent: Instance = where :: Instance
	if typeof(where) == "Vector3" then
		local att = Instance.new("Attachment")
		att.WorldPosition = where
		att.Parent = workspace.Terrain
		parent = att
	end
	local sound, length = Sfx.make(name, parent, o)
	oneShot(sound, length)
	if typeof(where) == "Vector3" then
		Debris:AddItem(parent, (length or 0) + 0.6)
	end
end

return Sfx
