-- Excavación: spots perdidos (persistentes), comunes (por día), detector y brillos nocturnos.
local Players = game:GetService("Players")
local Debris = game:GetService("Debris")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local PlayerData = require(script.Parent.PlayerData)
local DayNight = require(script.Parent.DayNight)

local Digging = {}

-- spot = { pos = Vector3, lostId = string?, consumed = bool, progress = {[Player] = hits} }
-- Las posiciones nunca se replican al cliente.
local lostSpots = {}
local commonSpots = {}
local lastDig = {} -- [Player] = os.clock()
local lastIntensity = {} -- [Player] = number

local function randomPos(): Vector3
	local half = Config.MAP_SIZE / 2 - Config.MAP_MARGIN
	while true do
		local pos = Vector3.new(math.random(-half, half), 0, math.random(-half, half))
		if not Config.isInRefuge(pos) and (pos - Config.REFUGE_CENTER).Magnitude > Config.REFUGE_RADIUS + 5 then
			return pos
		end
	end
end

local function flatDist(a: Vector3, b: Vector3): number
	return Vector2.new(a.X - b.X, a.Z - b.Z).Magnitude
end

local function countFound(profile): number
	local n = 0
	for _ in profile.Found do
		n += 1
	end
	return n
end

local function isDiggable(spot, profile): boolean
	if spot.lostId then
		return not profile.Found[spot.lostId]
	end
	return not spot.consumed
end

local function getRoot(player: Player): BasePart?
	local character = player.Character
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	local root = character and character:FindFirstChild("HumanoidRootPart")
	if humanoid and root and humanoid.Health > 0 then
		return root :: BasePart
	end
	return nil
end

-- Busca el spot excavable más cercano; si `within` se da, prioriza perdidos dentro de ese radio.
local function nearestSpot(profile, pos: Vector3, within: number?)
	local best, bestDist = nil, math.huge
	for _, list in { lostSpots, commonSpots } do
		for _, spot in list do
			if isDiggable(spot, profile) then
				local d = flatDist(spot.pos, pos)
				if d < bestDist and (not within or d <= within) then
					best, bestDist = spot, d
				end
			end
		end
		if within and best then
			return best, bestDist -- hay un perdido cerca: se prefiere
		end
	end
	return best, bestDist
end

local function pickCommon()
	local total = 0
	for _, item in Config.COMMON_ITEMS do
		total += item.weight
	end
	local roll = math.random() * total
	for _, item in Config.COMMON_ITEMS do
		roll -= item.weight
		if roll <= 0 then
			return item
		end
	end
	return Config.COMMON_ITEMS[1]
end

local function dirtEffect(pos: Vector3)
	local dirt = Instance.new("Part")
	dirt.Name = "Dirt"
	dirt.Anchored = true
	dirt.CanCollide = false
	dirt.CanQuery = false
	dirt.Size = Vector3.new(1.5, 0.6, 1.5)
	dirt.Color = Color3.fromRGB(110, 75, 40)
	dirt.Position = Vector3.new(pos.X, 0.3, pos.Z)
	dirt.Parent = workspace
	Debris:AddItem(dirt, 1)
end

local function victory(player: Player, profile)
	profile.Money += Config.VICTORY_BONUS
	profile.Found = {}
	PlayerData.sync(player)
	Remotes.Victory:FireClient(player, Config.VICTORY_BONUS)
	Remotes.Notify:FireAllClients(player.DisplayName .. " encontró los 8 objetos perdidos!")
end

local function resolve(player: Player, profile, spot)
	if spot.lostId then
		profile.Found[spot.lostId] = true
		spot.progress[player] = nil
		local item = Config.getLostItem(spot.lostId)
		local count = countFound(profile)
		PlayerData.sync(player)
		Remotes.DigResult:FireClient(player, "lost", { id = item.id, name = item.name, desc = item.desc, found = count })
		if count >= #Config.LOST_ITEMS then
			victory(player, profile)
		end
		return
	end
	if math.random() < Config.EMPTY_CHANCE then
		spot.consumed = true
		Remotes.DigResult:FireClient(player, "empty")
		return
	end
	local cap = Config.BASE_BAG + Config.BAG_PER_LEVEL * profile.Upgrades.Bag
	if #profile.Bag >= cap then
		spot.progress[player] = Config.DIG_HITS - 1 -- el spot sigue ahí para volver luego
		Remotes.DigResult:FireClient(player, "bagfull")
		return
	end
	spot.consumed = true
	local item = pickCommon()
	table.insert(profile.Bag, { id = item.id, name = item.name, value = item.value })
	PlayerData.sync(player)
	Remotes.DigResult:FireClient(player, "common", { id = item.id, name = item.name, value = item.value })
end

local function onDig(player: Player)
	local profile = PlayerData.get(player)
	local root = getRoot(player)
	if not profile or not root or Config.isInRefuge(root.Position) then
		return
	end
	local now = os.clock()
	local cooldown = Config.DIG_COOLDOWN / (1 + 0.3 * profile.Upgrades.Shovel)
	if lastDig[player] and now - lastDig[player] < cooldown then
		return
	end
	lastDig[player] = now
	dirtEffect(root.Position)

	local spot, dist = nearestSpot(profile, root.Position, Config.DIG_RADIUS)
	if not spot or dist > Config.DIG_RADIUS then
		Remotes.DigResult:FireClient(player, "none")
		return
	end
	local hits = (spot.progress[player] or 0) + 1
	spot.progress[player] = hits
	if hits < Config.DIG_HITS then
		Remotes.DigResult:FireClient(player, "progress", { hits = hits, need = Config.DIG_HITS })
	else
		resolve(player, profile, spot)
	end
end

local function regenerateCommon()
	table.clear(commonSpots)
	for _ = 1, Config.COMMON_SPOTS_PER_DAY do
		table.insert(commonSpots, { pos = randomPos(), consumed = false, progress = {} })
	end
end

local function detectorTick()
	for _, player in Players:GetPlayers() do
		local profile = PlayerData.get(player)
		local root = getRoot(player)
		local level = profile and profile.Upgrades.Detector or 0
		local intensity = 0
		if level >= 1 and root and not Config.isInRefuge(root.Position) then
			local range = Config.DETECTOR_RANGE[math.min(level, #Config.DETECTOR_RANGE)]
			local _, d = nearestSpot(profile, root.Position)
			intensity = math.clamp(1 - d / range, 0, 1)
		end
		if intensity > 0 or (lastIntensity[player] or 0) > 0 then
			Remotes.Detector:FireClient(player, intensity)
		end
		lastIntensity[player] = intensity
	end
end

local function glimmerTick()
	for _, player in Players:GetPlayers() do
		local profile = PlayerData.get(player)
		local root = getRoot(player)
		if profile and root and Config.isInRefuge(root.Position) then
			local options = {}
			for _, spot in lostSpots do
				if not profile.Found[spot.lostId] then
					table.insert(options, spot)
				end
			end
			if #options > 0 then
				local spot = options[math.random(#options)]
				local delta = spot.pos - Config.REFUGE_CENTER
				local angle = math.atan2(delta.Z, delta.X) + (math.random() * 0.3 - 0.15)
				Remotes.Glimmer:FireClient(player, angle)
				Remotes.Notify:FireClient(player, "Un brillo apareció en el mapa...")
			end
		end
	end
end

-- Llamado al morir y perder un objeto: el jugador debe volver a excavarlo desde cero.
function Digging.forget(player: Player, lostId: string)
	for _, spot in lostSpots do
		if spot.lostId == lostId then
			spot.progress[player] = nil
		end
	end
end

function Digging.start()
	for _, item in Config.LOST_ITEMS do
		table.insert(lostSpots, { pos = randomPos(), lostId = item.id, progress = {} })
	end
	regenerateCommon()
	DayNight.DayStarted.Event:Connect(regenerateCommon)

	Remotes.Dig.OnServerEvent:Connect(onDig) -- sin argumentos: se ignoran los extras

	Players.PlayerRemoving:Connect(function(player)
		lastDig[player] = nil
		lastIntensity[player] = nil
		for _, list in { lostSpots, commonSpots } do
			for _, spot in list do
				spot.progress[player] = nil
			end
		end
	end)

	task.spawn(function()
		while true do
			task.wait(0.5)
			detectorTick()
		end
	end)
	task.spawn(function()
		while true do
			task.wait(Config.GLIMMER_INTERVAL)
			if DayNight.getPhase() == "Night" then
				glimmerTick()
			end
		end
	end)
end

return Digging
