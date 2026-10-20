-- Alcantarilla (cliente): oscuridad roja, voces, pasos y goteo, y los estados de Remotes.SewerState.
local Lighting = game:GetService("Lighting")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local SoundService = game:GetService("SoundService")
local TweenService = game:GetService("TweenService")
local Debris = game:GetService("Debris")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local Ui = require(ReplicatedStorage.Common.Ui)

local SewerFx = {}

local player = Players.LocalPlayer
-- ponytail: no sabemos si SEWER_ORIGIN es esquina o centro; la caja cubre ambos casos (está lejos de todo)
local HALF = Config.SEWER_CELLS * Config.SEWER_CELL_SIZE + 30
local FOOTSTEP = "rbxasset://sounds/action_footsteps_plastic.mp3"
local DRIP = "rbxasset://sounds/electronicpingshort.wav"

local function isInside(pos: Vector3): boolean
	local d = pos - Config.SEWER_ORIGIN
	return math.abs(d.X) <= HALF and math.abs(d.Z) <= HALF and math.abs(d.Y) <= 80
end

local function sound(name: string, props: { [string]: any }, parent: Instance)
	local id, custom = Config.sound(name)
	props.SoundId = id
	if not custom then
		props.PlaybackSpeed = props.PlaybackSpeed or 0.6
	end
	return Ui.new("Sound", props, parent)
end

-- Sonido 3D de un solo uso en una posición del mundo
local function oneShot(id: string, pos: Vector3, props: { [string]: any })
	local att = Ui.new("Attachment", { WorldPosition = pos }, workspace.Terrain)
	props.SoundId = id
	props.RollOffMaxDistance = 60
	local s = Ui.new("Sound", props, att)
	s:Play()
	Debris:AddItem(att, 6)
end

function SewerFx.start()
	local gui = Ui.screen("SewerFx")
	gui.DisplayOrder = 90 -- debajo del VHS: las líneas y el ruido quedan encima
	gui.IgnoreGuiInset = true
	gui.ScreenInsets = Enum.ScreenInsets.None

	local function full(color: Color3)
		return Ui.new("Frame", {
			Size = UDim2.fromScale(1, 1),
			BackgroundColor3 = color,
			BackgroundTransparency = 1,
			BorderSizePixel = 0,
			Active = false,
			Interactable = false,
		}, gui)
	end
	local black = full(Color3.new(0, 0, 0))
	local white = full(Color3.new(1, 1, 1))
	local function text(props: { [string]: any })
		props.Active = false
		props.Interactable = false
		props.Font = Enum.Font.SpecialElite
		props.TextTransparency = 1
		props.TextStrokeTransparency = 1
		props.ZIndex = 2
		return Ui.label(props, gui)
	end
	local msg = text({
		Size = UDim2.fromScale(0.8, 0.07),
		Position = UDim2.fromScale(0.1, 0.72),
		TextColor3 = Color3.fromRGB(220, 200, 200),
	})
	local run = text({
		Text = Lines.sewer.run,
		Size = UDim2.fromScale(0.7, 0.3),
		Position = UDim2.fromScale(0.5, 0.5),
		AnchorPoint = Vector2.new(0.5, 0.5),
		TextColor3 = Color3.fromRGB(255, 20, 20),
		Font = Enum.Font.Creepster,
		Visible = false,
	})
	local caughtText = text({
		Size = UDim2.fromScale(0.8, 0.5),
		Position = UDim2.fromScale(0.1, 0.25),
		TextScaled = false,
		TextSize = 28,
		TextWrapped = true,
		TextYAlignment = Enum.TextYAlignment.Center,
		Font = Enum.Font.Code,
	})

	local token = 0 -- cancela textos/secuencias anteriores
	local function show(label: TextLabel, str: string, hold: number)
		token += 1
		local my = token
		label.Text = str
		label.TextTransparency = 0
		label.TextStrokeTransparency = 0.5
		task.delay(hold, function()
			if token == my then
				TweenService:Create(label, TweenInfo.new(1.5), { TextTransparency = 1, TextStrokeTransparency = 1 }):Play()
			end
		end)
	end
	local function flash(frame: Frame, from: number, time: number)
		frame.BackgroundTransparency = from
		TweenService:Create(frame, TweenInfo.new(time), { BackgroundTransparency = 1 }):Play()
	end

	-- Efectos mientras estás dentro
	local fx = {}
	local inside = false
	local chasing = false
	local nextStep, nextWhisper = 0, 0

	local function setStatic(x: number)
		player:SetAttribute("Static", x)
	end

	local function enterFx()
		inside = true
		fx.cc = Ui.new("ColorCorrectionEffect", {
			Name = "SewerDark",
			Brightness = -0.35,
			Contrast = 0.25,
			Saturation = -0.5,
			TintColor = Color3.fromRGB(200, 120, 115),
		}, Lighting)
		fx.voices = sound("Voices", { Looped = true, Volume = 0.5 }, SoundService)
		Ui.new("EqualizerSoundEffect", { HighGain = -25, MidGain = -6, LowGain = 3 }, fx.voices)
		Ui.new("ReverbSoundEffect", { DecayTime = 6, WetLevel = 0, DryLevel = -4, Density = 1 }, fx.voices)
		fx.voices:Play()
		fx.growl = sound("Growl", { Looped = true, Volume = 0, PlaybackSpeed = 0.45 }, SoundService)
		fx.dist = Ui.new("DistortionSoundEffect", { Level = 0.3 }, fx.growl)
		local now = os.clock()
		nextStep, nextWhisper = now + math.random(3, 7), now + math.random(15, 30)
	end

	local function stopChase()
		chasing = false
		run.Visible = false
		run.TextTransparency = 1
		RunService:UnbindFromRenderStep("SewerShake")
		if fx.growl then
			fx.growl:Stop()
		end
		setStatic(0)
	end

	local function leaveFx()
		inside = false
		stopChase()
		for _, inst in fx do
			inst:Destroy()
		end
		fx = {}
	end

	local function chaserPos(): Vector3?
		local m = workspace:FindFirstChild("Ahogado_" .. player.UserId)
		if m and m:IsA("PVInstance") then
			return m:GetPivot().Position
		end
		return nil
	end

	local closeness = 0
	local function startChase()
		chasing = true
		run.Visible = true
		run.TextTransparency = 0
		if fx.growl then
			fx.growl:Play()
		end
		local camera = workspace.CurrentCamera
		RunService:BindToRenderStep("SewerShake", Enum.RenderPriority.Camera.Value + 1, function()
			if closeness < 0.3 then
				return
			end
			-- Latido: dos golpes rápidos, más seguidos cuanto más cerca
			local t = os.clock() * (1 + closeness * 1.5) % 1
			local beat = math.max(0, 1 - t * 8) + 0.6 * math.max(0, 1 - math.abs(t - 0.22) * 8)
			local a = beat * closeness * 0.03
			camera = workspace.CurrentCamera
			camera.CFrame *= CFrame.Angles((math.random() - 0.5) * a, (math.random() - 0.5) * a, 0)
		end)
	end

	local lastCheck = 0
	RunService.Heartbeat:Connect(function()
		local now = os.clock()
		local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
		if now - lastCheck > 0.25 then
			lastCheck = now
			local nowInside = root ~= nil and isInside(root.Position)
			if nowInside and not inside then
				enterFx()
			elseif not nowInside and inside then
				leaveFx()
			end
			-- Luz tenue en el personaje (se rehace si reaparece)
			if inside and root and not root:FindFirstChild("SewerLight") then
				if fx.light then
					fx.light:Destroy()
				end
				fx.light = Ui.new("PointLight", { Name = "SewerLight", Range = 9, Brightness = 0.5, Color = Color3.fromRGB(255, 190, 170), Shadows = true }, root)
			end
		end
		if not inside or not root then
			return
		end

		if now >= nextStep then
			nextStep = now + math.random(4, 11)
			local dir = CFrame.Angles(0, math.random() * math.pi * 2, 0).LookVector
			local pos = root.Position + dir * math.random(10, 25)
			if math.random() < 0.6 then
				oneShot(FOOTSTEP, pos, { Volume = 0.8, PlaybackSpeed = 0.7 + math.random() * 0.2 })
			else
				oneShot(DRIP, pos + Vector3.new(0, 4, 0), { Volume = 0.25, PlaybackSpeed = 2.2 + math.random() * 0.6 })
			end
		end
		if now >= nextWhisper then
			nextWhisper = now + math.random(20, 45)
			local camera = workspace.CurrentCamera
			local id = Config.sound("Whisper")
			oneShot(id, (camera.CFrame * CFrame.new(0, 0, 1.5)).Position, { Volume = 0.7, PlaybackSpeed = 0.5, RollOffMaxDistance = 10 })
		end

		if chasing then
			local cp = chaserPos()
			closeness = if cp then math.clamp(1 - ((cp - root.Position).Magnitude - 4) / 40, 0, 1) else 0
			setStatic(closeness)
			fx.growl.Volume = 0.2 + 1.8 * closeness
			fx.dist.Level = 0.3 + 0.7 * closeness
			local pulse = 1 + 0.12 * math.sin(now * 10) + 0.1 * closeness
			local j = 6 + 20 * closeness
			run.Size = UDim2.fromScale(0.7 * pulse, 0.3 * pulse)
			run.Position = UDim2.new(0.5, (math.random() - 0.5) * j, 0.5, (math.random() - 0.5) * j)
			run.TextTransparency = 0.15 * (1 + math.sin(now * 14)) / 2
		end
	end)

	Remotes.SewerState.OnClientEvent:Connect(function(state, data)
		data = if typeof(data) == "table" then data else {}
		if state == "enter" then
			if not inside then
				enterFx()
			end
			flash(black, 0, 2)
			show(msg, Lines.sewer.enter, 3)
		elseif state == "reward" then
			local name = if typeof(data.name) == "string" then data.name:sub(1, 60) else "algo"
			show(msg, Lines.sewer.rewardPrefix .. name, 4)
		elseif state == "chase" then
			startChase()
		elseif state == "escaped" then
			stopChase()
			flash(white, 0, 1.5)
			show(msg, Lines.sewer.escaped, 3)
		elseif state == "caught" then
			stopChase()
			token += 1
			local my = token
			local lines = {}
			if typeof(data.lines) == "table" then
				for _, l in data.lines do
					if typeof(l) == "string" and #lines < 8 then
						table.insert(lines, l:sub(1, 120))
					end
				end
			end
			black.BackgroundTransparency = 0
			setStatic(1)
			caughtText.Text = ""
			caughtText.TextTransparency = 0
			task.spawn(function()
				local shown = ""
				for _, l in lines do
					for i = 1, utf8.len(l) or #l do
						if token ~= my then
							return
						end
						caughtText.Text = shown .. (utf8.offset(l, i + 1) and l:sub(1, utf8.offset(l, i + 1) - 1) or l)
						task.wait(0.045)
					end
					shown ..= l .. "\n"
					task.wait(0.6)
				end
				if token ~= my then
					return
				end
				-- Silencio de golpe
				setStatic(0)
				for _, inst in fx do
					if inst:IsA("Sound") then
						inst:Stop()
					end
				end
				task.wait(2.5)
				if token == my then
					caughtText.TextTransparency = 1
					flash(black, 0, 1.5)
				end
			end)
		end
		-- "exit": nada especial; la detección por posición limpia al salir
	end)
end

return SewerFx
