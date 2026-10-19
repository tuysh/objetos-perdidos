-- Luna dibujada en el cliente: de noche desde el día 2. Mirarla fijamente acaba con Eco.
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local SoundService = game:GetService("SoundService")
local TweenService = game:GetService("TweenService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local Ui = require(script.Parent.Ui)

local Moon = {}

local function weird(sound: Sound, custom: boolean, speed: number)
	if not custom then
		sound.PlaybackSpeed = speed
		Instance.new("ReverbSoundEffect", sound)
		Instance.new("PitchShiftSoundEffect", sound).Octave = 0.7
		Instance.new("DistortionSoundEffect", sound).Level = 0.5
	end
end

function Moon.start()
	local dir = Config.MOON_DIRECTION
	local anchor = Ui.new("Part", {
		Name = "Moon",
		Size = Vector3.one,
		Transparency = 1,
		Anchored = true,
		CanCollide = false,
		CanQuery = false,
		CanTouch = false,
	}, workspace)
	local bb = Ui.new("BillboardGui", {
		Size = UDim2.fromOffset(420, 420),
		AlwaysOnTop = false,
		LightInfluence = 0,
		Enabled = false,
		Adornee = anchor,
	}, anchor)
	local disc = Ui.new("Frame", {
		Size = UDim2.fromScale(1, 1),
		BackgroundColor3 = Color3.fromRGB(248, 244, 214),
	}, bb)
	Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, disc)
	local blotches = {}
	local function blotch(x: number, y: number, w: number, h: number, a: number)
		local f = Ui.new("Frame", {
			Position = UDim2.fromScale(x, y),
			Size = UDim2.fromScale(w, h),
			BackgroundColor3 = Color3.fromRGB(150, 146, 120),
			BackgroundTransparency = a,
		}, disc)
		Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, f)
		table.insert(blotches, f)
	end
	blotch(0.27, 0.32, 0.14, 0.2, 0.35) -- ojos
	blotch(0.58, 0.3, 0.12, 0.24, 0.35)
	blotch(0.4, 0.65, 0.22, 0.09, 0.5) -- boca
	blotch(0.15, 0.6, 0.12, 0.12, 0.75)
	blotch(0.7, 0.62, 0.1, 0.1, 0.75)

	-- Luna roja: más grande, color sangre y gotea.
	local drips = {}
	for i = 1, 5 do
		local d = Ui.new("Frame", {
			Size = UDim2.fromScale(0.025, 0.07),
			BackgroundColor3 = Color3.fromRGB(120, 0, 0),
			BorderSizePixel = 0,
			Visible = false,
		}, bb)
		Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, d)
		table.insert(drips, { frame = d, x = 0.3 + 0.1 * i + (math.random() - 0.5) * 0.05, t = math.random(), speed = 0.15 + math.random() * 0.15 })
	end
	local wasRed = nil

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
	RunService.RenderStepped:Connect(function(dt)
		local cam = workspace.CurrentCamera
		local cp = cam.CFrame.Position
		-- Fuera del mapa (alcantarilla / habitación) no hay cielo: mirar al techo no cuenta
		local active = workspace:GetAttribute("Phase") == "Night"
			and (workspace:GetAttribute("DayNumber") or 0) >= Config.MOON_FROM_DAY
			and math.max(math.abs(cp.X), math.abs(cp.Z)) <= Config.MAP_SIZE / 2 + 50
		bb.Enabled = active
		local red = workspace:GetAttribute("RedMoon") == true
		if red ~= wasRed then
			wasRed = red
			bb.Size = UDim2.fromOffset(if red then 620 else 420, if red then 620 else 420)
			disc.BackgroundColor3 = if red then Color3.fromRGB(165, 12, 10) else Color3.fromRGB(248, 244, 214)
			for _, f in blotches do
				f.BackgroundColor3 = if red then Color3.fromRGB(70, 0, 0) else Color3.fromRGB(150, 146, 120)
			end
		end
		for _, d in drips do
			d.frame.Visible = red and active
			if red and active then
				d.t = (d.t + dt * d.speed) % 1
				-- nace en el borde inferior del disco y cae hasta desaparecer
				local edge = 0.5 + math.sqrt(math.max(0, 0.25 - (d.x - 0.5) ^ 2))
				d.frame.Position = UDim2.fromScale(d.x, edge - 0.04 + d.t * 0.35)
				d.frame.BackgroundTransparency = d.t
			end
		end
		if not active then
			stare = 0
		else
			anchor.CFrame = CFrame.new(cam.CFrame.Position + dir * 900)
			if cam.CFrame.LookVector:Dot(dir) > 0.985 then
				stare += dt
			else
				stare = math.max(0, stare - dt * 2)
			end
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
