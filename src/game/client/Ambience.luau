-- Ambiente sonoro en capas: zumbido del refugio, dron grave, nana diurna desafinada y pasos detrás de ti.
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local SoundService = game:GetService("SoundService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)

local player = Players.LocalPlayer
local Ambience = {}

local group, eq

local function effect(className: string, props: { [string]: any }, parent: Instance)
	local inst = Instance.new(className)
	for key, value in props do
		inst[key] = value
	end
	inst.Parent = parent
	return inst
end

-- Respaldo: los sonidos de Roblox son cortos y alegres; se alargan, bajan y ensucian.
local function sound(name: string, props: { [string]: any }, fallback: { [string]: any }?)
	local id, isCustom = Config.sound(name)
	local s = effect("Sound", { SoundId = id, Looped = true, SoundGroup = group, Volume = 0 }, SoundService)
	for key, value in props do
		s[key] = value
	end
	if not isCustom and fallback then
		s.PlaybackSpeed = fallback.speed
		effect("ReverbSoundEffect", { DecayTime = 6, WetLevel = 0, DryLevel = -6, Density = 1 }, s)
		if fallback.pitch then
			effect("PitchShiftSoundEffect", { Octave = fallback.pitch }, s)
		end
		if fallback.distort then
			effect("DistortionSoundEffect", { Level = fallback.distort }, s)
		end
		if fallback.echo then
			effect("EchoSoundEffect", { Delay = fallback.echo, Feedback = 0.6, WetLevel = -4 }, s)
		end
	end
	s:Play()
	return s
end

local function isNight(): boolean
	return workspace:GetAttribute("Phase") ~= "Day"
end

local function footstepsBehind()
	local camera = workspace.CurrentCamera
	local part = effect("Part", {
		Anchored = true,
		CanCollide = false,
		CanQuery = false,
		CanTouch = false,
		Transparency = 1,
		Size = Vector3.one,
		CFrame = camera.CFrame * CFrame.new(0, -2, 6),
	}, camera)
	local step = effect("Sound", {
		SoundId = "rbxasset://sounds/action_footsteps_plastic.mp3",
		Volume = 0.6,
		PlaybackSpeed = 0.8,
		RollOffMaxDistance = 40,
		SoundGroup = group,
	}, part)
	effect("ReverbSoundEffect", { DecayTime = 2, WetLevel = -4 }, step)
	for _ = 1, math.random(3, 4) do
		part.CFrame = camera.CFrame * CFrame.new(math.random(-10, 10) / 10, -2, 6)
		step.PlaybackSpeed = 0.75 + math.random() * 0.1
		step:Play()
		task.wait(0.55 + math.random() * 0.15)
	end
	task.wait(1)
	part:Destroy()
end

function Ambience.start()
	group = effect("SoundGroup", { Name = "Ambiente", Volume = 1 }, SoundService)
	eq = effect("EqualizerSoundEffect", { HighGain = -25, MidGain = -8, LowGain = 2, Enabled = false }, group)

	local hum = sound("Hum", {}, { speed = 0.2, pitch = 0.5, distort = 0.4 })
	local drone = sound("Drone", {}, { speed = 0.12, pitch = 0.5, distort = 0.6, echo = 0.8 })
	local lullaby = sound("Lullaby", {}, { speed = 0.45, echo = 0.45 })
	local wind = sound("Wind", {}, { speed = 0.55, pitch = 0.7, echo = 0.3 })
	local gust = 0

	-- Voces nocturnas: parte invisible que orbita al jugador; a veces salta detrás y una voz se acerca.
	local voices = sound("Voices", { RollOffMaxDistance = 90, RollOffMinDistance = 8 }, { speed = 0.5, pitch = 0.7, distort = 0.3, echo = 0.5 })
	local voicePart = effect("Part", { Anchored = true, CanCollide = false, CanQuery = false, CanTouch = false, Transparency = 1, Size = Vector3.one }, workspace)
	voices.Parent = voicePart
	local vAngle, vRadius, vBoost, vSilentUntil = math.random() * 6.28, 32, 0, 0

	-- Ráfagas de viento aleatorias y eventos de voz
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
	local baseDrone, baseLull = drone.PlaybackSpeed, lullaby.PlaybackSpeed
	local lullabyMuted = false

	-- La nana se desafina y a veces se corta en seco.
	task.spawn(function()
		while true do
			task.wait(math.random(15, 40))
			if math.random() < 0.4 then
				lullabyMuted = true
				lullaby.Volume = 0
				task.wait(math.random(2, 5))
				lullabyMuted = false
			else
				for i = 1, 30 do
					lullaby.PlaybackSpeed = baseLull * (1 + math.sin(i / 3) * 0.08)
					task.wait(0.1)
				end
				lullaby.PlaybackSpeed = baseLull
			end
		end
	end)

	-- Llanto lejano de noche (la Luna llora por su hijo): más seguido y más cerca con la Luna roja.
	task.spawn(function()
		while true do
			local red = workspace:GetAttribute("RedMoon") == true
			task.wait(if red then math.random(15, 35) else math.random(40, 90))
			local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
			red = workspace:GetAttribute("RedMoon") == true
			if root and isNight() and math.max(math.abs(root.Position.X), math.abs(root.Position.Z)) <= Config.MAP_SIZE / 2 + 50 then
				local a, r = math.random() * math.pi * 2, if red then math.random(25, 60) else math.random(50, 120)
				local part = effect("Part", { Anchored = true, CanCollide = false, CanQuery = false, CanTouch = false, Transparency = 1, Size = Vector3.one, Position = root.Position + Vector3.new(math.cos(a) * r, 2, math.sin(a) * r) }, workspace)
				local cry = sound("Cry", { RollOffMinDistance = 20, RollOffMaxDistance = 220 }, { speed = 0.7, pitch = 1.4, echo = 0.4 })
				cry.Parent = part
				for i = 1, 100 do -- sube, se sostiene y se apaga
					local k = i / 100
					cry.Volume = (if red then 1 else 0.7) * math.min(1, k * 4, (1 - k) * 2.5)
					task.wait(0.1)
				end
				part:Destroy()
			end
		end
	end)

	local still, stepsDone, t = 0, false, 0
	RunService.Heartbeat:Connect(function(dt)
		t += dt
		local night = isNight()
		eq.Enabled = night
		local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
		local pos = if root then root.Position else workspace.CurrentCamera.CFrame.Position
		local dist = Vector3.new(pos.X, 0, pos.Z).Magnitude

		local outsideMap = math.max(math.abs(pos.X), math.abs(pos.Z)) > Config.MAP_SIZE / 2 + 50
		-- Fuera del mapa (sala secreta / alcantarilla) se silencia todo el ambiente
		group.Volume += ((if outsideMap then 0 else 1) - group.Volume) * math.min(1, dt * 3)

		-- Viento: al aire libre, más fuerte en altura, con ondas lentas y ráfagas; apagado en el refugio
		gust = math.max(0, gust - dt * 0.4)
		local high = math.clamp(pos.Y / 60, 0, 1)
		local inRefuge = Config.isInRefuge(pos)
		wind.Volume = (0.1 + 0.25 * high) * (0.75 + 0.25 * math.sin(t * 0.3) + 0.15 * math.sin(t * 0.83)) * (1 + gust) * (if inRefuge then 0.25 else 1)
		wind.PlaybackSpeed = 0.55 * (1 + gust * 0.1)

		-- Voces: solo de noche, orbitan lentamente; una voz cercana y luego silencio
		vAngle += dt * 0.06
		local r = if vBoost > 0 then vRadius else 25 + 15 * (0.5 + 0.5 * math.sin(t * 0.05))
		voicePart.Position = pos + Vector3.new(math.cos(vAngle) * r, 0, math.sin(vAngle) * r)
		local want = if not night or os.clock() < vSilentUntil then 0 elseif vBoost > 0 then 0.5 else 0.12
		voices.Volume += (want - voices.Volume) * math.min(1, dt * 2)

		-- Zumbido: más fuerte cerca de las lámparas del refugio.
		hum.Volume = math.clamp(1 - dist / (Config.REFUGE_RADIUS * 2.5), 0, 1) * 0.3
		-- Dron: siempre, con el tono vagando; más grave de noche.
		-- Atardecer: la música cambia (la nana sube y se desafina, el dron se adelanta a la noche).
		local dusk = workspace:GetAttribute("Dusk") == true
		drone.Volume = if night then 0.5 elseif dusk then 0.45 else 0.3
		drone.PlaybackSpeed = baseDrone * ((if night or dusk then 0.8 else 1) + math.sin(t * 0.07) * 0.06 + math.sin(t * 0.23) * 0.03)
		if not lullabyMuted then
			lullaby.Volume = if night then 0 elseif dusk then 0.22 else 0.07
			if dusk then
				lullaby.PlaybackSpeed = baseLull * (0.88 + math.sin(t * 1.3) * 0.04)
			end
		end

		-- Quieto más de 6 s afuera: unos pasos detrás. Luego nada.
		if root and root.AssemblyLinearVelocity.Magnitude < 0.5 and not Config.isInRefuge(pos) then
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
