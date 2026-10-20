-- Pegamento de la Luna: muestra LunaConOjos de noche (día >= MOON_FROM_DAY),
-- sincroniza FaseLuna con RedMoon, y al mirarla fijamente dispara MoonStare (rompe Eco).
local RunService = game:GetService("RunService")
local SoundService = game:GetService("SoundService")
local TweenService = game:GetService("TweenService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local Ui = require(ReplicatedStorage.Common.Ui)
local LunaConOjos = require(script.Parent.LunaConOjos)

local Moon = {}

local function weird(sound: Sound, custom: boolean, speed: number)
	if not custom then
		sound.PlaybackSpeed = speed
		Instance.new("ReverbSoundEffect", sound)
		Instance.new("PitchShiftSoundEffect", sound).Octave = 0.7
		Instance.new("DistortionSoundEffect", sound).Level = 0.5
	end
end

local function inPlayableSky(camPos: Vector3): boolean
	-- Fuera del mapa (alcantarilla / habitación) no hay cielo jugable.
	return math.max(math.abs(camPos.X), math.abs(camPos.Z)) <= Config.MAP_SIZE / 2 + 50
end

local function moonActive(camPos: Vector3): boolean
	return workspace:GetAttribute("Phase") == "Night"
		and (workspace:GetAttribute("DayNumber") or 0) >= Config.MOON_FROM_DAY
		and inPlayableSky(camPos)
end

local function syncPhase(active: boolean)
	if not active then
		return
	end
	-- Luna roja de Nights; el resto de noches la luna llora (fase "llena").
	local fase = if workspace:GetAttribute("RedMoon") == true then "roja" else "llena"
	if workspace:GetAttribute("FaseLuna") ~= fase then
		workspace:SetAttribute("FaseLuna", fase)
	end
end

function Moon.start()
	local dir = Config.MOON_DIRECTION
	local worldPos = dir * Config.MOON_DISTANCE

	-- Generar la malla (puede tardar unos segundos y hace task.wait internos).
	-- Si EditableMesh no está permitido, luna queda nil y el stare sigue funcionando.
	local luna = LunaConOjos.start({
		Semilla = Config.MOON_SEED,
		Posicion = worldPos,
		Radio = Config.MOON_RADIUS,
		TintarCielo = false,
		Fase = "llena",
		SeguirConLaCara = true,
	})
	if luna then
		luna.setVisible(false)
	end

	-- FX de stare (vignette + flash + texto): independientes del mesh.
	local gui = Ui.screen("MoonFx", true)
	gui.DisplayOrder = 45
	local vignette = {}
	for _, v in { { 0, 0, 0.3, 1, 0 }, { 0.7, 0, 0.3, 1, 180 }, { 0, 0, 1, 0.3, 90 }, { 0, 0.7, 1, 0.3, 270 } } do
		local f = Ui.new("Frame", {
			Position = UDim2.fromScale(v[1], v[2]),
			Size = UDim2.fromScale(v[3], v[4]),
			BackgroundColor3 = Color3.new(0, 0, 0),
			BackgroundTransparency = 1,
			Active = false,
		}, gui)
		Ui.new("UIGradient", { Rotation = v[5], Transparency = NumberSequence.new(0, 1) }, f)
		table.insert(vignette, f)
	end
	local flash = Ui.new("Frame", {
		Size = UDim2.fromScale(1, 1),
		BackgroundColor3 = Color3.new(1, 1, 1),
		BackgroundTransparency = 1,
		Active = false,
	}, gui)
	local text = Ui.label({
		Text = Lines.moonStare,
		Size = UDim2.fromScale(0.6, 0.15),
		Position = UDim2.fromScale(0.5, 0.45),
		AnchorPoint = Vector2.new(0.5, 0.5),
		Font = Enum.Font.Code,
		TextColor3 = Color3.fromRGB(255, 60, 60),
		Visible = false,
	}, gui)

	local whisper = Instance.new("Sound")
	local wid, wcustom = Config.sound("Whisper")
	whisper.SoundId, whisper.Looped, whisper.Volume = wid, true, 0
	weird(whisper, wcustom, 0.5)
	whisper.Parent = SoundService
	whisper:Play()

	local stare, fired = 0, false
	local wasVisible = false

	RunService.RenderStepped:Connect(function(dt)
		local cam = workspace.CurrentCamera
		if not cam then
			return
		end
		local camPos = cam.CFrame.Position
		local active = moonActive(camPos)

		if luna then
			if active ~= wasVisible then
				wasVisible = active
				luna.setVisible(active)
			end
			syncPhase(active)
		end

		if not active then
			stare = 0
			whisper.Volume = 0
			for _, f in vignette do
				f.BackgroundTransparency = 1
			end
			return
		end

		-- Mirar hacia la luna en el mundo (mesh o dirección de Config).
		local moonPos = if luna then luna.getPosition() else (camPos + dir * Config.MOON_DISTANCE)
		local toMoon = moonPos - camPos
		if toMoon.Magnitude < 1 then
			return
		end
		toMoon = toMoon.Unit
		if cam.CFrame.LookVector:Dot(toMoon) > 0.985 then
			stare += dt
		else
			stare = math.max(0, stare - dt * 2)
		end

		local k = math.clamp(stare / Config.MOON_STARE_TIME, 0, 1)
		for _, f in vignette do
			f.BackgroundTransparency = 1 - k * 0.8
		end
		whisper.Volume = k * 0.8

		if not fired and stare >= Config.MOON_STARE_TIME then
			fired = true
			stare = 0
			Remotes.MoonStare:FireServer()
			flash.BackgroundTransparency = 0
			TweenService:Create(flash, TweenInfo.new(1.2), { BackgroundTransparency = 1 }):Play()
			local lull = Instance.new("Sound")
			local id, custom = Config.sound("Lullaby")
			lull.SoundId, lull.Volume = id, 1
			weird(lull, custom, 0.45)
			lull.Parent = SoundService
			lull:Play()
			text.Visible = true
			task.delay(2, function()
				text.Visible = false
				lull:Destroy()
			end)
		end
	end)
end

return Moon
