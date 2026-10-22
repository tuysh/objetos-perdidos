-- Pánico por cercanía del hijo de Sol y la Luna: gruñido saturado, latido, respiración, viñeta,
-- parpadeo rojo, cámara que se cierra y tiembla, estática (atributo StaticCreature) y la carita
-- que aparece una vez por noche. Con la Luna roja, sus ojos brillan rojos.
-- Cómo se mueve (cojea, corre a cuatro patas, se queda mirando) lo hace Common.Animator.
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local SoundService = game:GetService("SoundService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Input = require(ReplicatedStorage.Common.Input)
local Ui = require(ReplicatedStorage.Common.Ui)
local Sfx = require(ReplicatedStorage.Common.Sfx)

local player = Players.LocalPlayer
local CreatureFx = {}

local FAR, NEAR = 70, 10
local EYE_WHITE = Color3.new(1, 1, 1)
local EYE_RED = Color3.fromRGB(255, 40, 50)

local function isCreature(inst: Instance): boolean
	return inst:IsA("Model") and inst.PrimaryPart ~= nil and (inst.Name == "Criatura" or string.sub(inst.Name, 1, 4) == "Hijo")
end

function CreatureFx.start()
	local gui = Ui.screen("CreatureFx", true)
	gui.DisplayOrder = 40
	gui.Interactable = false
	local edges = {}
	for _, v in { { 0, 0, 0.35, 1, 0 }, { 0.65, 0, 0.35, 1, 180 }, { 0, 0, 1, 0.35, 90 }, { 0, 0.65, 1, 0.35, 270 } } do
		local f = Ui.new("Frame", {
			Position = UDim2.fromScale(v[1], v[2]),
			Size = UDim2.fromScale(v[3], v[4]),
			BackgroundColor3 = Color3.new(0, 0, 0),
			BackgroundTransparency = 1,
			BorderSizePixel = 0,
			Active = false,
		}, gui)
		Ui.new("UIGradient", { Rotation = v[5], Transparency = NumberSequence.new(0, 1) }, f)
		table.insert(edges, f)
	end
	local red = Ui.new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.fromRGB(150, 0, 0), BackgroundTransparency = 1, BorderSizePixel = 0, Active = false }, gui)

	-- La carita que Sol le dio, en blanco, 0.2 s: la máscara de porcelana con sus rayos.
	local face = Ui.new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.new(1, 1, 1), BorderSizePixel = 0, Visible = false, ZIndex = 5 }, gui)
	local function blob(x, y, w, h, color: Color3, parent: Instance)
		local f = Ui.new("Frame", { AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(x, y), Size = UDim2.fromScale(w, h), BackgroundColor3 = color, BorderSizePixel = 0, ZIndex = 6 }, parent)
		Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, f)
		return f
	end
	for i = 0, 9 do -- rayos
		local ray = Ui.new("Frame", {
			AnchorPoint = Vector2.new(0.5, 1),
			Position = UDim2.fromScale(0.5, 0.5),
			Size = UDim2.fromScale(0.05, 0.42),
			Rotation = i * 36,
			BackgroundColor3 = Color3.fromRGB(232, 206, 128),
			BorderSizePixel = 0,
			ZIndex = 5,
		}, face)
		Ui.new("UIAspectRatioConstraint", { AspectRatio = 0.12 }, ray)
	end
	local mask = blob(0.5, 0.5, 0.42, 0.8, Color3.fromRGB(240, 234, 222), face)
	Ui.new("UIAspectRatioConstraint", { AspectRatio = 0.85 }, mask)
	blob(0.32, 0.4, 0.2, 0.18, Color3.new(0, 0, 0), mask)
	blob(0.68, 0.42, 0.17, 0.16, Color3.new(0, 0, 0), mask)
	blob(0.5, 0.76, 0.14, 0.05, Color3.fromRGB(70, 5, 5), mask)

	local growl = Sfx.loop("son.growl", SoundService, { volume = 0 })
	local dist = Ui.new("DistortionSoundEffect", { Level = 0 }, growl)
	Ui.new("EqualizerSoundEffect", { LowGain = 10, MidGain = 6, HighGain = 2 }, growl)
	local heart = Sfx.loop("heartbeat", SoundService, { volume = 0 })
	local breath = Sfx.loop("son.breath", SoundService, { volume = 0 })

	local list, nextScan = {}, 0
	local baseFov, shown, flashedNight, lastStatic, nextBeat = nil, 0, -1, 0, 0

	RunService:BindToRenderStep("CreatureFx", Enum.RenderPriority.Camera.Value + 1, function(dt)
		local now = os.clock()
		if now >= nextScan then
			nextScan = now + 0.5
			table.clear(list)
			local eyeColor = if workspace:GetAttribute("RedMoon") == true then EYE_RED else EYE_WHITE
			for _, c in workspace:GetChildren() do
				if isCreature(c) then
					table.insert(list, c)
					for _, d in c:GetDescendants() do
						if d.Name == "Eye" and d:IsA("BasePart") and d.Color ~= Color3.new(0, 0, 0) then
							d.Color = eyeColor
						end
					end
				end
			end
		end
		local cam = workspace.CurrentCamera
		local pos = cam.CFrame.Position
		local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
		if root then
			pos = root.Position
		end

		local d = math.huge
		for _, m in list do
			local p = m.PrimaryPart
			if p and m.Parent then
				d = math.min(d, (p.Position - pos).Magnitude)
			end
		end

		local k = math.clamp((FAR - d) / (FAR - NEAR), 0, 1)
		shown += (k - shown) * math.min(1, dt * 4)
		local s = shown
		growl.Volume = s * 1.6
		dist.Level = s
		heart.Volume = math.min(1, s * 2)
		heart.PlaybackSpeed = 0.8 + s
		breath.Volume = math.clamp((25 - d) / 15, 0, 1) * 0.9
		for _, f in edges do
			f.BackgroundTransparency = 1 - s * 0.9
		end
		red.BackgroundTransparency = 1 - s * (0.08 + math.random() * 0.2)

		if s > 0.01 then
			baseFov = baseFov or cam.FieldOfView
			cam.FieldOfView = baseFov - 14 * s + math.sin(now * (4 + 6 * s)) * 2 * s
			if d < 20 then
				local a = 0.012 * (1 - d / 20)
				cam.CFrame *= CFrame.Angles((math.random() - 0.5) * a, (math.random() - 0.5) * a, 0)
			end
		elseif baseFov then
			cam.FieldOfView = baseFov
			baseFov = nil
		end

		local st = math.floor(s * 50 + 0.5) / 50
		if st ~= lastStatic then
			lastStatic = st
			player:SetAttribute("StaticCreature", st)
		end

		if s > 0.18 and now >= nextBeat then
			nextBeat = now + math.clamp(0.85 - 0.52 * s, 0.28, 0.85)
			Input.rumble(math.clamp(s * 0.55, 0.12, 0.6), 0.08, s > 0.5)
		end

		local nightId = if workspace:GetAttribute("Phase") == "Night" then (workspace:GetAttribute("DayNumber") or 0) else -1
		if d < 45 and nightId ~= -1 and flashedNight ~= nightId then
			flashedNight = nightId
			face.Visible = true
			Sfx.play("static", { volume = 0.6 })
			Input.rumble(0.75, 0.22, true)
			task.delay(0.2, function()
				face.Visible = false
			end)
		end
	end)
end

return CreatureFx
