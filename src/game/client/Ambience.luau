-- Ambiente sonoro en capas (docs/direccion-arte.md, sección 7):
--   música     de día, piezas sueltas (la Gymnopédie en caja de música, Chopin, la caja de música
--              del día) con silencio entre una
--              y otra; al atardecer la Gnossienne; de noche, nada
--   ambientes  viento (más fuerte en altura), dron (más grave de noche), zumbido de los
--              fluorescentes del refugio, campanitas de día, grillos raros de noche, la fogata
--              cerca del fuego, la lluvia con el evento Lluvia
--   sucesos    de noche, voces que orbitan y la Luna que llora (más cerca con la Luna roja) y,
--              muy de vez en cuando, un gramófono lejano (una nana de 1915 o un vals de 1913);
--              de día, risas de niño a lo lejos; quieto más de 6 s afuera, unos pasos detrás
-- Fuera del campo (alcantarilla, habitación) se apaga todo.
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local SoundService = game:GetService("SoundService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Sfx = require(ReplicatedStorage.Common.Sfx)

local player = Players.LocalPlayer
local Ambience = {}

local MUSIC_VOLUME = 0.3
local DAY_PIECES = { "mus.campo", "mus.day", "mus.nocturne" }
local GRAMOPHONE = { "mus.cradle", "mus.waltz" }

local group, music, eq

local function isNight(): boolean
	return workspace:GetAttribute("Phase") ~= "Day"
end

local function loop(name: string, parent: Instance?, opts: Sfx.Options?): Sound
	local o = table.clone(opts or {})
	o.volume = 0
	o.group = o.group or group
	return Sfx.loop(name, parent or SoundService, o)
end

local function invisible(pos: Vector3): Part
	local part = Instance.new("Part")
	part.Anchored, part.CanCollide, part.CanQuery, part.CanTouch = true, false, false, false
	part.Transparency = 1
	part.Size = Vector3.one
	part.Position = pos
	part.Parent = workspace
	return part
end

local function footstepsBehind()
	local camera = workspace.CurrentCamera
	local part = invisible((camera.CFrame * CFrame.new(0, -2, 6)).Position)
	for _ = 1, math.random(3, 4) do
		part.CFrame = camera.CFrame * CFrame.new(math.random(-10, 10) / 10, -2, 6)
		Sfx.at(part, "step.grass", { volume = 0.7, speed = 0.8, vary = 0.05, min = 2, max = 40 })
		task.wait(0.55 + math.random() * 0.15)
	end
	task.wait(1)
	part:Destroy()
end

-- Un sonido de un solo uso a `r` studs del jugador, en una dirección al azar.
local function far(name: string, r: number, opts: Sfx.Options?)
	local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
	if not root then
		return
	end
	local a = math.random() * math.pi * 2
	Sfx.at((root :: BasePart).Position + Vector3.new(math.cos(a) * r, 3, math.sin(a) * r), name, opts)
end

local function inField(pos: Vector3): boolean
	return math.max(math.abs(pos.X), math.abs(pos.Z)) <= Config.MAP_SIZE / 2 + 50
end

function Ambience.start()
	group = Instance.new("SoundGroup")
	group.Name = "Ambiente"
	group.Parent = SoundService
	music = Instance.new("SoundGroup")
	music.Name = "Musica"
	music.Parent = SoundService
	eq = Instance.new("EqualizerSoundEffect")
	eq.HighGain, eq.MidGain, eq.LowGain, eq.Enabled = -25, -8, 2, false
	eq.Parent = group

	local hum = loop("amb.hum")
	local drone = loop("amb.drone")
	local wind = loop("amb.wind")
	local chimes = loop("amb.day")
	local crickets = loop("amb.night")
	local rain = loop("amb.rain")
	local windSpeed = wind.PlaybackSpeed -- la del sonido (el de la biblioteca va más grave)
	local gust = 0

	-- Música de día: una pieza, un silencio largo, otra (sin repetir hasta que suenen todas)
	local function calmDay(): boolean
		return not isNight() and workspace:GetAttribute("Dusk") ~= true
	end
	task.spawn(function()
		local bag = {}
		task.wait(12)
		while true do
			if calmDay() then
				if #bag == 0 then
					bag = table.clone(DAY_PIECES)
					for i = #bag, 2, -1 do
						local j = math.random(i)
						bag[i], bag[j] = bag[j], bag[i]
					end
				end
				local played = Sfx.piece(table.remove(bag) :: string, MUSIC_VOLUME, calmDay, music, 90)
				task.wait(if played then math.random(40, 100) else 15)
			else
				task.wait(2)
			end
		end
	end)
	-- Al atardecer, la Gnossienne; se apaga cuando llega la noche
	workspace:GetAttributeChangedSignal("Dusk"):Connect(function()
		if workspace:GetAttribute("Dusk") == true then
			task.spawn(Sfx.piece, "mus.gnossienne", MUSIC_VOLUME + 0.05, function()
				return workspace:GetAttribute("Dusk") == true
			end, music)
		end
	end)

	-- La fogata suena cerca del fuego (la luz del fuego la pone server/World)
	local fire = nil
	task.spawn(function()
		local refuge = workspace:WaitForChild("Refuge", 20)
		local light = refuge and refuge:FindFirstChild("FireLight", true)
		if light then
			fire = loop("amb.fire", light, { min = 6, max = 40 })
		end
	end)

	-- Voces nocturnas: parte invisible que orbita al jugador; a veces salta detrás y una voz se acerca.
	local voicePart = invisible(Vector3.zero)
	local voices = loop("amb.voices", voicePart, { min = 8, max = 90 })
	local vAngle, vRadius, vBoost, vSilentUntil = math.random() * 6.28, 32, 0, 0

	task.spawn(function()
		while true do
			task.wait(math.random(6, 18))
			gust = 0.8 + math.random()
		end
	end)
	task.spawn(function()
		while true do
			task.wait(math.random(20, 50))
			if isNight() then
				if math.random() < 0.5 then
					local cam = workspace.CurrentCamera.CFrame.LookVector
					vAngle = math.atan2(-cam.Z, -cam.X) -- justo detrás
				else
					vBoost, vRadius = 1, 6
					task.wait(2)
					vBoost, vRadius = 0, 32
					vSilentUntil = os.clock() + math.random(5, 9)
				end
			end
		end
	end)

	-- De noche la Luna llora por su hijo (más seguido y más cerca con la Luna roja);
	-- de día, a veces, un niño se ríe muy lejos.
	task.spawn(function()
		while true do
			local red = workspace:GetAttribute("RedMoon") == true
			task.wait(if red then math.random(15, 35) elseif isNight() then math.random(40, 90) else math.random(70, 150))
			local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
			if root and inField((root :: BasePart).Position) then
				red = workspace:GetAttribute("RedMoon") == true
				if isNight() and not red and math.random() < 0.2 then
					-- un gramófono que nadie ve; si caminas hacia él, se oye más
					far(GRAMOPHONE[math.random(#GRAMOPHONE)], math.random(70, 120), { volume = 1.2, min = 25, max = 240, looped = false, group = group })
				elseif isNight() then
					far("cry.moon", if red then math.random(25, 60) else math.random(50, 120), { volume = if red then 1.4 else 1, min = 20, max = 260 })
				elseif math.random() < 0.6 then
					far("laugh.child", math.random(60, 120), { volume = 0.9, min = 25, max = 220 })
				end
			end
		end
	end)

	local still, stepsDone, t = 0, false, 0
	RunService.Heartbeat:Connect(function(dt)
		t += dt
		local night = isNight()
		local dusk_ = workspace:GetAttribute("Dusk") == true
		eq.Enabled = night
		local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
		local pos = if root then root.Position else workspace.CurrentCamera.CFrame.Position
		local dist = Vector3.new(pos.X, 0, pos.Z).Magnitude
		local away = not inField(pos)
		-- Fuera del campo (alcantarilla / habitación) se silencia todo
		local k = math.min(1, dt * 3)
		group.Volume += ((if away then 0 else 1) - group.Volume) * k
		music.Volume += ((if away then 0 else 1) - music.Volume) * k

		-- Viento: al aire libre, más fuerte en altura, con ondas lentas y ráfagas; poco en el refugio
		gust = math.max(0, gust - dt * 0.4)
		local high = math.clamp(pos.Y / 60, 0, 1)
		local inRefuge = Config.isInRefuge(pos)
		wind.Volume = (0.12 + 0.25 * high) * (0.75 + 0.25 * math.sin(t * 0.3) + 0.15 * math.sin(t * 0.83)) * (1 + gust) * (if inRefuge then 0.3 else 1)
		wind.PlaybackSpeed = windSpeed * (1 + gust * 0.08)

		-- Voces: solo de noche, orbitan; una voz cercana y luego silencio
		vAngle += dt * 0.06
		local r = if vBoost > 0 then vRadius else 25 + 15 * (0.5 + 0.5 * math.sin(t * 0.05))
		voicePart.Position = pos + Vector3.new(math.cos(vAngle) * r, 0, math.sin(vAngle) * r)
		local want = if not night or os.clock() < vSilentUntil then 0 elseif vBoost > 0 then 0.5 else 0.12
		voices.Volume += (want - voices.Volume) * math.min(1, dt * 2)

		-- Zumbido de los fluorescentes, más fuerte cerca del refugio (solo con las luces prendidas)
		local lights = workspace:GetAttribute("Lights") == true
		hum.Volume = math.clamp(1 - dist / (Config.REFUGE_RADIUS * 2.5), 0, 1) * (if lights then 0.25 else 0.05)
		-- Dron: siempre, más fuerte y grave de noche; vaga de tono
		drone.Volume = if night then 0.45 elseif dusk_ then 0.35 else 0.15
		drone.PlaybackSpeed = (if night or dusk_ then 0.85 else 1) + math.sin(t * 0.07) * 0.05 + math.sin(t * 0.23) * 0.02
		-- Campanitas de día, grillos raros de noche, lluvia con el evento
		chimes.Volume += ((if night then 0 else 0.22) - chimes.Volume) * k
		crickets.Volume += ((if night then 0.3 else 0) - crickets.Volume) * k
		rain.Volume += ((if workspace:GetAttribute("DayEvent") == "Lluvia" and not night then 0.5 else 0) - rain.Volume) * k
		if fire then
			fire.Volume = 0.6
		end
		-- Quieto más de 6 s afuera: unos pasos detrás. Luego nada.
		if root and root.AssemblyLinearVelocity.Magnitude < 0.5 and not inRefuge then
			still += dt
			if still > 6 and not stepsDone then
				stepsDone = true
				task.spawn(footstepsBehind)
			end
		else
			still, stepsDone = 0, false
		end
	end)
end

return Ambience
