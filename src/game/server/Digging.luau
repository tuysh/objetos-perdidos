-- Excavación: spots perdidos (persistentes), comunes (por día), detector y brillos nocturnos.
local Players = game:GetService("Players")
local Debris = game:GetService("Debris")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerScriptService = game:GetService("ServerScriptService")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Collection = require(ServerScriptService.Common.Collection)
local PlayerData = require(script.Parent.PlayerData)
local DayNight = require(script.Parent.DayNight)
local TerrainGen = require(script.Parent.TerrainGen)

local Digging = {}

local SHOVEL_NAME = "Pala"

-- spot = { pos = Vector3, lostId = string?, consumed = bool, glint = Part? }
-- Las posiciones nunca se replican al cliente.
local lostSpots = {}
local commonSpots = {}
local digState = {} -- [Player] = { pos = Vector3, hits = number }: hoyo que está cavando
local lastDig = {} -- [Player] = os.clock()
local lastIntensity = {} -- [Player] = number
local glintFolder = Instance.new("Folder")
glintFolder.Name = "Glints"
glintFolder.Parent = workspace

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

local function pickCommon(maxValue: number?)
	local total = 0
	for _, item in Config.COMMON_ITEMS do
		if not maxValue or item.value <= maxValue then
			total += item.weight
		end
	end
	local roll = math.random() * total
	for _, item in Config.COMMON_ITEMS do
		if not maxValue or item.value <= maxValue then
			roll -= item.weight
			if roll <= 0 then
				return item
			end
		end
	end
	return Config.COMMON_ITEMS[1]
end

-- Mete un objeto común en la bolsa; false si está llena.
local function addToBag(player: Player, profile, item): boolean
	local cap = Config.BASE_BAG + Config.BAG_PER_LEVEL * profile.Upgrades.Bag
	if #profile.Bag >= cap then
		Remotes.DigResult:FireClient(player, "bagfull")
		return false
	end
	table.insert(profile.Bag, { id = item.id, name = item.name, value = item.value })
	PlayerData.sync(player)
	Remotes.DigResult:FireClient(player, "common", { id = item.id, name = item.name, value = item.value })
	return true
end

-- Abre un poco más el hoyo en el terreno y suelta un terrón de tierra.
local function dirtEffect(pos: Vector3, hits: number)
	workspace.Terrain:FillBall(pos - Vector3.new(0, hits * 0.6, 0), 2.5, Enum.Material.Air) -- voxel de 4: radio < 2 casi no se nota
	local dirt = Instance.new("Part")
	dirt.Name = "Dirt"
	dirt.Anchored = true
	dirt.CanCollide = false
	dirt.CanQuery = false
	dirt.Size = Vector3.new(1.5, 0.6, 1.5)
	dirt.Color = Color3.fromRGB(110, 75, 40)
	dirt.Position = pos + Vector3.new(0, 0.5, 0)
	dirt.Parent = workspace
	Debris:AddItem(dirt, 1)
end

-- Punto del suelo justo frente al jugador (raycast hacia el terreno).
local function groundInFront(root: BasePart): Vector3?
	local origin = root.Position + root.CFrame.LookVector * 3
	local params = RaycastParams.new()
	params.FilterType = Enum.RaycastFilterType.Include
	params.FilterDescendantsInstances = { workspace.Terrain }
	local hit = workspace:Raycast(origin, Vector3.new(0, -12, 0), params)
	return hit and hit.Position
end

local function victory(player: Player, profile)
	profile.Money += Config.VICTORY_BONUS
	profile.Found = {}
	PlayerData.sync(player)
	Remotes.Victory:FireClient(player, Config.VICTORY_BONUS)
	Remotes.Notify:FireAllClients("¡" .. player.DisplayName .. " devolvió las 8 cosas de Sol!")
	Collection.award(player, "ocho")
end

local function resolve(player: Player, profile, spot)
	if spot.lostId then
		profile.Found[spot.lostId] = true
		local item = Config.getLostItem(spot.lostId)
		local count = countFound(profile)
		PlayerData.sync(player)
		Remotes.DigResult:FireClient(player, "lost", { id = item.id, name = item.name, desc = item.desc, found = count })
		if count >= #Config.LOST_ITEMS then
			victory(player, profile)
		end
		return
	end
	if not spot.glint and math.random() < Config.EMPTY_CHANCE then
		spot.consumed = true
		Remotes.DigResult:FireClient(player, "empty")
		return
	end
	if not addToBag(player, profile, pickCommon()) then
		digState[player].hits = Config.DIG_HITS - 1 -- el spot sigue ahí: un golpe más al vaciar la bolsa
		return
	end
	spot.consumed = true
	if spot.glint then
		spot.glint:Destroy()
		spot.glint = nil
	end
	Collection.rollCollectible(player, 0.03)
end

local function onDig(player: Player)
	local profile = PlayerData.get(player)
	local root = getRoot(player)
	if not profile or not root or Config.isInRefuge(root.Position) then
		return
	end
	if not player.Character:FindFirstChild(SHOVEL_NAME) then
		Remotes.Notify:FireClient(player, "Equipa tu pala para excavar.")
		return
	end
	local now = os.clock()
	local cooldown = Config.DIG_COOLDOWN / (1 + 0.3 * profile.Upgrades.Shovel)
	if lastDig[player] and now - lastDig[player] < cooldown then
		return
	end
	lastDig[player] = now
	local pos = groundInFront(root)
	if not pos or Config.isInRefuge(pos) then
		return
	end

	-- Se cava donde estás: moverse a otro sitio empieza un hoyo nuevo.
	local state = digState[player]
	if not state or flatDist(state.pos, pos) > 3 then
		state = { pos = pos, hits = 0 }
		digState[player] = state
	end
	state.hits += 1
	dirtEffect(state.pos, state.hits)
	if state.hits < Config.DIG_HITS then
		Remotes.DigResult:FireClient(player, "progress", { hits = state.hits, need = Config.DIG_HITS })
		return
	end

	local spot, dist = nearestSpot(profile, state.pos, Config.DIG_RADIUS)
	if spot and dist <= Config.DIG_RADIUS then
		resolve(player, profile, spot)
	else
		Remotes.DigResult:FireClient(player, "empty")
	end
	if state.hits >= Config.DIG_HITS then
		digState[player] = nil -- hoyo terminado
	end
end

-- Pala inicial: Tool simple en StarterPack (se copia a la mochila en cada aparición).
local function makeShovel()
	local tool = Instance.new("Tool")
	tool.Name = SHOVEL_NAME
	tool.CanBeDropped = false
	tool.GripPos = Vector3.new(0, 1.5, 0) -- se sujeta por arriba: la hoja queda abajo
	local handle = Instance.new("Part")
	handle.Name = "Handle"
	handle.Size = Vector3.new(0.3, 4, 0.3)
	handle.Color = Color3.fromRGB(120, 80, 40)
	handle.CanCollide = false
	handle.Parent = tool
	local blade = Instance.new("Part")
	blade.Name = "Blade"
	blade.Size = Vector3.new(1, 1.2, 0.15)
	blade.Color = Color3.fromRGB(160, 160, 165)
	blade.Material = Enum.Material.Metal
	blade.CanCollide = false
	blade.Massless = true
	blade.CFrame = handle.CFrame * CFrame.new(0, -2.4, 0)
	local weld = Instance.new("WeldConstraint")
	weld.Part0 = handle
	weld.Part1 = blade
	weld.Parent = blade
	blade.Parent = tool
	tool.Parent = game:GetService("StarterPack")
	for _, player in Players:GetPlayers() do
		local backpack = player:FindFirstChildOfClass("Backpack")
		if backpack and not backpack:FindFirstChild(SHOVEL_NAME) then
			tool:Clone().Parent = backpack
		end
	end
end

-- Brillo tenue en el suelo: delata un spot común (los perdidos nunca brillan).
local function makeGlint(pos: Vector3): Part
	local glint = Instance.new("Part")
	glint.Name = "Glint"
	glint.Anchored = true
	glint.CanCollide = false
	glint.CanQuery = false
	glint.Transparency = 1
	glint.Size = Vector3.new(2, 0.2, 2)
	glint.Position = Vector3.new(pos.X, TerrainGen.groundAt(pos.X, pos.Z) + 0.5, pos.Z)
	local sparkle = Instance.new("ParticleEmitter")
	sparkle.Color = ColorSequence.new(Color3.fromRGB(255, 240, 160))
	sparkle.LightEmission = 1
	sparkle.Size = NumberSequence.new(0.6, 0)
	sparkle.Lifetime = NumberRange.new(0.8, 1.4)
	sparkle.Rate = 8
	sparkle.Speed = NumberRange.new(1, 3)
	sparkle.SpreadAngle = Vector2.new(25, 25)
	sparkle.Parent = glint
	glint.Parent = glintFolder
	return glint
end

-- Objeto tirado en la superficie: cubo con nombre, se recoge con un ProximityPrompt.
local function makeLoose()
	local pos = randomPos()
	local item = pickCommon(Config.LOOSE_MAX_VALUE)
	local cube = Instance.new("Part")
	cube.Name = "Loose"
	cube.Anchored = true
	cube.CanCollide = false
	cube.Size = Vector3.new(1, 1, 1)
	cube.Color = Color3.fromRGB(200, 170, 90)
	cube.Material = Enum.Material.Metal
	cube.Position = Vector3.new(pos.X, TerrainGen.groundAt(pos.X, pos.Z) + 0.5, pos.Z)
	local prompt = Instance.new("ProximityPrompt")
	prompt.ActionText = "Recoger"
	prompt.ObjectText = item.name
	prompt.HoldDuration = 0.3
	prompt.MaxActivationDistance = 8
	prompt.RequiresLineOfSight = false
	prompt.Parent = cube
	prompt.Triggered:Connect(function(player)
		local profile = PlayerData.get(player)
		if profile and cube.Parent and addToBag(player, profile, item) then
			cube:Destroy()
			Collection.rollCollectible(player, 0.05)
		end
	end)
	cube.Parent = glintFolder
end

local function regenerateCommon()
	glintFolder:ClearAllChildren()
	for _ = 1, Config.LOOSE_ITEMS_PER_DAY do
		makeLoose()
	end
	table.clear(commonSpots)
	for _ = 1, Config.COMMON_SPOTS_PER_DAY do
		local pos = randomPos()
		local glint = if math.random() < Config.GLINT_CHANCE then makeGlint(pos) else nil
		table.insert(commonSpots, { pos = pos, consumed = false, glint = glint })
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

-- Punto (con ruido) cerca de un objeto perdido que al perfil le falta; nil si ya tiene todos.
function Digging.randomMissingSpot(profile): Vector3?
	local options = {}
	for _, spot in lostSpots do
		if not profile.Found[spot.lostId] then
			table.insert(options, spot)
		end
	end
	if #options == 0 then
		return nil
	end
	local spot = options[math.random(#options)]
	local n = Config.BEACON_NOISE
	local x = spot.pos.X + (math.random() * 2 - 1) * n
	local z = spot.pos.Z + (math.random() * 2 - 1) * n
	return Vector3.new(x, TerrainGen.groundAt(x, z), z)
end

-- De noche, cada jugador ve a lo lejos un faro cerca de un objeto perdido que le falta.
-- `half`: segundo tick del intervalo, solo para quien tiene el Ojo de la Luna (doble de faros).
local function beaconTick(half: boolean?)
	for _, player in Players:GetPlayers() do
		local profile = PlayerData.get(player)
		local pos = profile and (not half or player:GetAttribute("OjoLuna") == true) and Digging.randomMissingSpot(profile)
		if pos then
			Remotes.Beacon:FireClient(player, pos)
			Remotes.Notify:FireClient(player, "Una luz se encendió a lo lejos...")
		end
	end
end

-- Llamado al morir y perder un objeto: el jugador debe volver a excavarlo desde cero.
function Digging.forget(player: Player, _lostId: string)
	digState[player] = nil
end

-- Posición del spot común sin excavar más cercano dentro de `range` (para el olfato del acompañante).
function Digging.nearestCommon(pos: Vector3, range: number): Vector3?
	local best, bestDist = nil, range
	for _, spot in commonSpots do
		local d = flatDist(spot.pos, pos)
		if not spot.consumed and d <= bestDist then
			best, bestDist = spot.pos, d
		end
	end
	return best
end

function Digging.start()
	for _, item in Config.LOST_ITEMS do
		table.insert(lostSpots, { pos = randomPos(), lostId = item.id })
	end
	makeShovel()
	regenerateCommon()
	DayNight.DayStarted.Event:Connect(regenerateCommon)

	Remotes.Dig.OnServerEvent:Connect(onDig) -- sin argumentos: se ignoran los extras

	Players.PlayerRemoving:Connect(function(player)
		lastDig[player] = nil
		lastIntensity[player] = nil
		digState[player] = nil
	end)

	task.spawn(function()
		while true do
			task.wait(0.5)
			detectorTick()
		end
	end)
	DayNight.NightStarted.Event:Connect(function()
		while DayNight.getPhase() == "Night" do
			beaconTick()
			task.wait(Config.BEACON_INTERVAL / 2)
			if DayNight.getPhase() ~= "Night" then
				break
			end
			beaconTick(true)
			task.wait(Config.BEACON_INTERVAL / 2)
		end
	end)
end

return Digging
