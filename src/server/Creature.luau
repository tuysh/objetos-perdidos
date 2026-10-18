-- Criatura nocturna y penalización por muerte.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local PlayerData = require(script.Parent.PlayerData)
local DayNight = require(script.Parent.DayNight)

local Creature = {}

local HIT_DISTANCE = 4
local EDGE = Config.REFUGE_RADIUS + 3 -- la criatura nunca pasa de aquí hacia el centro
local HIP_HEIGHT = 2

local model: Model? = nil
local lastHit = {} -- [Player] = os.clock()

local function build(position: Vector3): Model
	local m = Instance.new("Model")
	m.Name = "Criatura"

	local root = Instance.new("Part")
	root.Name = "HumanoidRootPart"
	root.Size = Vector3.new(2, 2, 1)
	root.Transparency = 1
	root.CanCollide = true
	root.Position = position + Vector3.new(0, HIP_HEIGHT + 1, 0)
	root.Parent = m

	local body = Instance.new("Part")
	body.Name = "Body"
	body.Size = Vector3.new(4, 6, 2)
	body.Color = Color3.fromRGB(10, 10, 12)
	body.Material = Enum.Material.SmoothPlastic
	body.CanCollide = false
	body.Massless = true
	body.CFrame = root.CFrame
	body.Parent = m

	local weld = Instance.new("WeldConstraint")
	weld.Part0 = root
	weld.Part1 = body
	weld.Parent = root

	local smoke = Instance.new("ParticleEmitter")
	smoke.Color = ColorSequence.new(Color3.fromRGB(0, 0, 0))
	smoke.LightEmission = 0
	smoke.Size = NumberSequence.new(2, 4)
	smoke.Transparency = NumberSequence.new(0.3, 1)
	smoke.Lifetime = NumberRange.new(1, 2)
	smoke.Rate = 20
	smoke.Speed = NumberRange.new(1, 3)
	smoke.SpreadAngle = Vector2.new(180, 180)
	smoke.Parent = body

	local eyes = Instance.new("PointLight")
	eyes.Color = Color3.fromRGB(255, 0, 0)
	eyes.Range = 8
	eyes.Brightness = 1
	eyes.Parent = body

	local humanoid = Instance.new("Humanoid")
	humanoid.RigType = Enum.HumanoidRigType.R15 -- sin piernas: R15 usa HipHeight para flotar
	humanoid.HipHeight = HIP_HEIGHT
	humanoid.RequiresNeck = false
	humanoid.WalkSpeed = Config.CREATURE_SPEED
	humanoid.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
	humanoid.HealthDisplayType = Enum.HumanoidHealthDisplayType.AlwaysOff
	humanoid.Parent = m

	m.PrimaryPart = root
	m.Parent = workspace
	root:SetNetworkOwner(nil)
	return m
end

local function edgePosition(): Vector3
	local half = Config.MAP_SIZE / 2 - 5
	local t = math.random(-half, half)
	local side = math.random(4)
	if side == 1 then
		return Vector3.new(half, 0, t)
	elseif side == 2 then
		return Vector3.new(-half, 0, t)
	elseif side == 3 then
		return Vector3.new(t, 0, half)
	end
	return Vector3.new(t, 0, -half)
end

local function flat(v: Vector3): Vector3
	return Vector3.new(v.X, 0, v.Z)
end

local function findTarget(from: Vector3)
	local best, bestDist = nil, math.huge
	for _, player in Players:GetPlayers() do
		local character = player.Character
		local humanoid = character and character:FindFirstChildOfClass("Humanoid")
		local root = character and character:FindFirstChild("HumanoidRootPart")
		if humanoid and root and humanoid.Health > 0 and not Config.isInRefuge(root.Position) then
			local d = (flat(root.Position) - flat(from)).Magnitude
			if d < bestDist then
				best, bestDist = { player = player, humanoid = humanoid, root = root }, d
			end
		end
	end
	return best, bestDist
end

-- Devuelve un objetivo de movimiento que nunca entra en el refugio.
local function safeGoal(from: Vector3, goal: Vector3): Vector3
	local center = flat(Config.REFUGE_CENTER)
	local toGoal = flat(goal) - flat(from)
	if toGoal.Magnitude < 0.1 then
		return goal
	end
	local fromC = flat(from) - center
	local dir = toGoal.Unit
	-- Cerca del borde y avanzando hacia dentro: rodear por la tangente.
	if fromC.Magnitude < EDGE + 4 and dir:Dot(-fromC.Unit) > 0 then
		local tangent = Vector3.new(-fromC.Z, 0, fromC.X).Unit
		if tangent:Dot(dir) < 0 then
			tangent = -tangent
		end
		return center + (fromC.Unit * (EDGE + 1)) + tangent * 6
	end
	if (flat(goal) - center).Magnitude < EDGE then
		return center + (flat(goal) - center).Unit * EDGE
	end
	return goal
end

local function damageFraction(player: Player): number
	local profile = PlayerData.get(player)
	local level = profile and profile.Upgrades.Health or 0
	return math.max(0.10, Config.BASE_DAMAGE_FRACTION - Config.DAMAGE_REDUCTION_PER_LEVEL * level)
end

local function despawn()
	if model then
		model:Destroy()
		model = nil
	end
end

local function spawnCreature()
	despawn()
	local pos = edgePosition()
	local m = build(pos + Vector3.new(0, require(script.Parent.TerrainGen).heightAt(pos.X, pos.Z), 0))
	model = m
	local humanoid = m:FindFirstChildOfClass("Humanoid") :: Humanoid
	local root = m.PrimaryPart :: BasePart
	task.spawn(function()
		while model == m and m.Parent do
			-- Seguro: si de algún modo entró al refugio, sacarla al borde.
			local fromC = flat(root.Position) - flat(Config.REFUGE_CENTER)
			if fromC.Magnitude < EDGE - 1 then
				local out = fromC.Magnitude > 0.1 and fromC.Unit or Vector3.new(1, 0, 0)
				m:PivotTo(CFrame.new(flat(Config.REFUGE_CENTER) + out * EDGE + Vector3.new(0, HIP_HEIGHT + 1, 0)))
			end

			local target, dist = findTarget(root.Position)
			if target then
				humanoid:MoveTo(safeGoal(root.Position, target.root.Position))
				local now = os.clock()
				local player = target.player
				if dist <= HIT_DISTANCE and (not lastHit[player] or now - lastHit[player] >= Config.CREATURE_HIT_COOLDOWN) then
					lastHit[player] = now
					target.humanoid:TakeDamage(target.humanoid.MaxHealth * damageFraction(player))
				end
			else
				humanoid:MoveTo(root.Position) -- quieta
			end
			task.wait(0.25)
		end
	end)
end

-- Muerte: pierdes la bolsa y una mejora u objeto perdido al azar.
local function onDied(player: Player)
	local profile = PlayerData.get(player)
	if not profile then
		return
	end
	local messages = {}
	if #profile.Bag > 0 then
		table.clear(profile.Bag)
		table.insert(messages, "Perdiste todo lo que cargabas en la bolsa.")
	end

	local options = {}
	for id, level in profile.Upgrades do
		if level > 0 then
			table.insert(options, { kind = "up", id = id })
		end
	end
	for id in profile.Found do
		table.insert(options, { kind = "lost", id = id })
	end
	if #options > 0 then
		local pick = options[math.random(#options)]
		if pick.kind == "up" then
			profile.Upgrades[pick.id] -= 1
			local up = Config.UPGRADES[pick.id]
			table.insert(messages, "Perdiste un nivel de " .. (up and up.name or pick.id) .. ".")
		else
			profile.Found[pick.id] = nil
			require(script.Parent.Digging).forget(player, pick.id)
			local item = Config.getLostItem(pick.id)
			table.insert(messages, "Perdiste " .. (item and item.name or pick.id) .. ". Volvió a su escondite...")
		end
	end

	PlayerData.sync(player)
	for _, text in messages do
		Remotes.Notify:FireClient(player, text)
	end
end

local function hookPlayer(player: Player)
	local function onCharacter(character: Model)
		local humanoid = character:WaitForChild("Humanoid", 10)
		if humanoid then
			(humanoid :: Humanoid).Died:Connect(function()
				onDied(player)
			end)
		end
	end
	player.CharacterAdded:Connect(onCharacter)
	if player.Character then
		task.spawn(onCharacter, player.Character)
	end
end

function Creature.start()
	DayNight.NightStarted.Event:Connect(spawnCreature)
	DayNight.DayStarted.Event:Connect(despawn)
	if DayNight.getPhase() == "Night" then
		task.defer(spawnCreature)
	end

	Players.PlayerAdded:Connect(hookPlayer)
	for _, player in Players:GetPlayers() do
		hookPlayer(player)
	end
	Players.PlayerRemoving:Connect(function(player)
		lastHit[player] = nil
	end)
end

return Creature
