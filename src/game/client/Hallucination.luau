-- Siluetas falsas de la criatura, solo de día y solo en este cliente.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Players = game:GetService("Players")
local Config = require(ReplicatedStorage.Shared.Config)
local CreatureLook = require(ReplicatedStorage.Shared.Appearances.Creature)
local Ground = require(ReplicatedStorage.Shared.Ground)

local Hallucination = {}

-- La silueta es el hijo de verdad (Appearances/Creature, todo negro) con la raíz anclada:
-- no camina, pero Common.Animator le da sus tirones.
local function build(cf: CFrame): Model
	local m = CreatureLook.create(cf.Position, true)
	m.Name = "Alucinacion"
	local root = m.PrimaryPart :: BasePart
	root.Anchored = true
	root.CanCollide = false
	m:PivotTo(CFrame.lookAt(root.Position, root.Position + cf.LookVector))
	return m
end

local function spawnOne(): Model?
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
	local hit = workspace:Raycast(Vector3.new(pos.X, 500, pos.Z), Vector3.new(0, -1000, 0), Ground.params())
	if not hit then
		return nil
	end
	local at = Vector3.new(pos.X, hit.Position.Y, pos.Z)
	local face = Vector3.new(root.Position.X, at.Y, root.Position.Z)
	local ghost = build(CFrame.lookAt(at, face))
	ghost.Parent = workspace
	return ghost
end

local function watch(ghost: Model)
	local camera = workspace.CurrentCamera
	local char = Players.LocalPlayer.Character
	local root = char and char:FindFirstChild("HumanoidRootPart")
	local life = math.random(40, 60) / 10
	local seenAt = nil
	local t = 0
	while t < life and ghost.Parent and root and root.Parent do
		local to = ghost:GetPivot().Position - camera.CFrame.Position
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
