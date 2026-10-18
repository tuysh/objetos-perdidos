-- Siluetas falsas de la criatura, solo de día y solo en este cliente.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Players = game:GetService("Players")
local Config = require(ReplicatedStorage.Shared.Config)

local Hallucination = {}

-- Todo anclado: el cuerpo nunca se mueve después de aparecer.
local function build(cf: CFrame): Part
	local body = Instance.new("Part")
	body.Size = Vector3.new(4, 6, 2)
	body.Color = Color3.new(0, 0, 0)
	body.Material = Enum.Material.SmoothPlastic
	body.Anchored = true
	body.CanCollide = false
	body.CanQuery = false
	body.CanTouch = false
	body.CFrame = cf
	for _, x in { -0.6, 0.6 } do
		local eye = Instance.new("Part")
		eye.Size = Vector3.new(0.3, 0.3, 0.2)
		eye.Color = Color3.new(1, 0, 0)
		eye.Material = Enum.Material.Neon
		eye.Anchored = true
		eye.CanCollide = false
		eye.CanQuery = false
		eye.CanTouch = false
		eye.CFrame = cf * CFrame.new(x, 1.8, -1.05)
		eye.Parent = body
	end
	return body
end

local function spawnOne(): Part?
	local camera = workspace.CurrentCamera
	local char = Players.LocalPlayer.Character
	local root = char and char:FindFirstChild("HumanoidRootPart")
	if not camera or not root then
		return nil
	end
	local look = camera.CFrame.LookVector
	local flat = Vector3.new(look.X, 0, look.Z)
	if flat.Magnitude < 0.01 then
		return nil
	end
	local dir = CFrame.Angles(0, math.rad(math.random(-60, 60)), 0) * flat.Unit
	local pos = root.Position + dir * math.random(140, 200)
	local params = RaycastParams.new()
	params.FilterType = Enum.RaycastFilterType.Include
	params.FilterDescendantsInstances = { workspace.Terrain }
	local hit = workspace:Raycast(Vector3.new(pos.X, 500, pos.Z), Vector3.new(0, -1000, 0), params)
	if not hit then
		return nil
	end
	local at = Vector3.new(pos.X, hit.Position.Y + 3, pos.Z)
	local face = Vector3.new(root.Position.X, at.Y, root.Position.Z)
	local ghost = build(CFrame.lookAt(at, face))
	ghost.Parent = workspace
	return ghost
end

local function watch(ghost: Part)
	local camera = workspace.CurrentCamera
	local char = Players.LocalPlayer.Character
	local root = char and char:FindFirstChild("HumanoidRootPart")
	local life = math.random(40, 60) / 10
	local seenAt = nil
	local t = 0
	while t < life and ghost.Parent and root and root.Parent do
		local to = ghost.Position - camera.CFrame.Position
		local dist = to.Magnitude
		if dist < 70 then
			break
		end
		if not seenAt and camera.CFrame.LookVector:Dot(to.Unit) > 0.97 then
			seenAt = t
			life = math.min(life, t + 0.7)
		end
		t += task.wait(0.1)
	end
	ghost:Destroy()
end

function Hallucination.start()
	task.spawn(function()
		while true do
			task.wait(Config.HALLUCINATION_INTERVAL)
			if workspace:GetAttribute("Phase") == "Day" and math.random() < Config.HALLUCINATION_CHANCE then
				local ghost = spawnOne()
				if ghost then
					watch(ghost) -- bloquea: nunca hay dos a la vez
				end
			end
		end
	end)
end

return Hallucination
