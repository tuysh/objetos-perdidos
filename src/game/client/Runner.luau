-- Criatura deformada que cruza corriendo de día (solo cliente).
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local CollectionRemotes = require(ReplicatedStorage.Common.CollectionRemotes)

local player = Players.LocalPlayer
local Runner = {}

local shakeUntil = 0
local reported = false
local rayParams = RaycastParams.new()
rayParams.FilterType = Enum.RaycastFilterType.Include
rayParams.FilterDescendantsInstances = { workspace.Terrain }

local function groundY(pos: Vector3, fallback: number): number
	local hit = workspace:Raycast(Vector3.new(pos.X, 500, pos.Z), Vector3.new(0, -1000, 0), rayParams)
	return if hit then hit.Position.Y else fallback
end

local function mk(size: Vector3, color: Color3, parent: Instance, neon: boolean?): Part
	local p = Instance.new("Part")
	p.Size, p.Color, p.Anchored, p.CanCollide, p.CanQuery, p.CanTouch = size, color, true, false, false, false
	p.Material = if neon then Enum.Material.Neon else Enum.Material.SmoothPlastic
	p.Parent = parent
	return p
end

local function run()
	local char = player.Character
	local hrp = char and char:FindFirstChild("HumanoidRootPart")
	if not hrp then
		return
	end
	local origin = hrp.Position
	if math.max(math.abs(origin.X), math.abs(origin.Z)) > Config.MAP_SIZE / 2 + 50 then
		return
	end
	local angle = math.random() * math.pi * 2
	local dir = Vector3.new(math.cos(angle), 0, math.sin(angle))
	local side = Vector3.new(-dir.Z, 0, dir.X) * (if math.random() < 0.5 then 1 else -1) * (12 + math.random() * 8)
	local startDist = 35 + math.random() * 8
	local from = origin + side - dir * startDist
	local total = startDist + 120
	local duration = 3.5

	local model = Instance.new("Model")
	model.Name = "Runner"
	local black = Color3.new(0.02, 0.02, 0.02)
	local torso = mk(Vector3.new(1.2, 5.5, 0.9), black, model)
	local head = mk(Vector3.new(0.9, 2.6, 0.7), Color3.fromRGB(235, 228, 215), model)
	local eyes = { mk(Vector3.new(0.25, 0.25, 0.1), Color3.new(1, 1, 1), model, true), mk(Vector3.new(0.18, 0.18, 0.1), Color3.new(1, 1, 1), model, true) }
	-- { ox, oy, longitud, giro base }
	local limbDefs = { { 0.8, 2, 7, 0.5 }, { -0.8, 2.4, 6.5, -0.5 }, { 0.4, -2.4, 6, 0.2 }, { -0.4, -2.4, 7, -0.2 }, { 0, 1, 5, 2.6 } }
	local limbs = {}
	for _, d in limbDefs do
		table.insert(limbs, mk(Vector3.new(0.3, d[3], 0.3), black, model))
	end
	model.Parent = workspace

	local sound = Instance.new("Sound")
	local id, custom = Config.sound("Alarm")
	sound.SoundId, sound.Looped, sound.Volume = id, true, 1.2
	sound.RollOffMinDistance, sound.RollOffMaxDistance = 10, 150
	if not custom then
		sound.PlaybackSpeed = 0.6
		Instance.new("PitchShiftSoundEffect", sound).Octave = 0.8
	end
	-- Satura al pasar cerca: más volumen, distorsión y graves
	local dist = Instance.new("DistortionSoundEffect")
	dist.Level = 0.4
	dist.Parent = sound
	local eq = Instance.new("EqualizerSoundEffect")
	eq.LowGain, eq.MidGain, eq.HighGain = 0, 0, 0
	eq.Parent = sound
	local prox = 0
	sound.Parent = torso
	sound:Play()

	local t, shook, y = 0, false, groundY(from, origin.Y - 3)
	local conn
	conn = RunService.RenderStepped:Connect(function(dt)
		t += dt
		local frac = t / duration
		if frac >= 1 then
			conn:Disconnect()
			sound:Stop()
			model:Destroy()
			return
		end
		local pos = from + dir * (total * frac)
		local me = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
		local d = if me then (me.Position - pos).Magnitude else 999
		prox += (math.clamp(1 - d / 30, 0, 1) - prox) * math.min(1, dt * 8)
		sound.Volume = 1.2 + prox * 3
		dist.Level = 0.4 + prox * 0.5
		eq.LowGain = prox * 10
		eq.HighGain = -prox * 8
		if not reported and d < 25 then
			reported = true
			CollectionRemotes.ClientEvent:FireServer("corredor")
		end
		y = groundY(pos, y)
		local cf = CFrame.lookAt(Vector3.new(pos.X, y + 5.5, pos.Z), Vector3.new(pos.X, y + 5.5, pos.Z) + dir) * CFrame.Angles(-0.4, 0, 0)
		torso.CFrame = cf
		head.CFrame = cf * CFrame.new(0, 4, -0.3) * CFrame.Angles(math.random() * 0.4 - 0.2, 0, math.random() * 0.6 - 0.3)
		eyes[1].CFrame = head.CFrame * CFrame.new(-0.2, 0.5, -0.38)
		eyes[2].CFrame = head.CFrame * CFrame.new(0.25, 0.1, -0.38)
		for i, d in limbDefs do
			local j = d[4] + (math.random() - 0.5) * 1.6
			limbs[i].CFrame = cf * CFrame.new(d[1], d[2], 0) * CFrame.Angles(j, 0, (math.random() - 0.5) * 1.2) * CFrame.new(0, -d[3] / 2, 0)
		end
		if not shook and frac >= startDist / total then
			shook = true
			shakeUntil = os.clock() + 0.3
		end
	end)
	task.wait(duration + 0.2)
end

function Runner.start()
	RunService:BindToRenderStep("RunnerShake", Enum.RenderPriority.Camera.Value + 1, function()
		if os.clock() < shakeUntil then
			local cam = workspace.CurrentCamera
			cam.CFrame *= CFrame.new((math.random() - 0.5) * 0.5, (math.random() - 0.5) * 0.5, 0)
				* CFrame.Angles(0, 0, (math.random() - 0.5) * 0.04)
		end
	end)
	task.spawn(function()
		while true do
			task.wait(Config.RUNNER_INTERVAL)
			if workspace:GetAttribute("Phase") == "Day" and math.random() < Config.RUNNER_CHANCE then
				run()
			end
		end
	end)
end

return Runner
