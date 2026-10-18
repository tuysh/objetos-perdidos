-- Perfiles de jugador: carga/guarda en DataStore y replica el estado como atributos.
local Players = game:GetService("Players")
local DataStoreService = game:GetService("DataStoreService")
local HttpService = game:GetService("HttpService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)

local PlayerData = {}
PlayerData.ProfileLoaded = Instance.new("BindableEvent")

local AUTOSAVE_INTERVAL = 60
local RETRIES = 3

local profiles = {}
local canSave = {} -- [player] = true solo si la carga desde DataStore funcionó
local store = nil
local warned = false

local function warnOnce(msg)
	if not warned then
		warned = true
		warn("[PlayerData] DataStore no disponible, se usan perfiles por defecto: " .. tostring(msg))
	end
end

local function retry(fn)
	local ok, result
	for attempt = 1, RETRIES do
		ok, result = pcall(fn)
		if ok then
			return true, result
		end
		if attempt < RETRIES then
			task.wait(1)
		end
	end
	return false, result
end

local function isNum(v)
	return type(v) == "number" and v == v and v ~= math.huge and v ~= -math.huge
end

-- Construye un perfil válido a partir de datos guardados (o nil)
local function buildProfile(data)
	data = type(data) == "table" and data or {}
	local profile = {
		Money = isNum(data.Money) and math.max(0, math.floor(data.Money)) or 0,
		Upgrades = {},
		Found = {},
		Markers = {},
		Bag = {},
	}
	local ups = type(data.Upgrades) == "table" and data.Upgrades or {}
	for id, def in Config.UPGRADES do
		local lvl = isNum(ups[id]) and math.floor(ups[id]) or 0
		profile.Upgrades[id] = math.clamp(lvl, 0, #def.costs)
	end
	if type(data.Found) == "table" then
		for _, id in data.Found do
			if type(id) == "string" and Config.getLostItem(id) then
				profile.Found[id] = true
			end
		end
	end
	if type(data.Markers) == "table" then
		for _, m in data.Markers do
			if #profile.Markers >= Config.MAX_MARKERS then
				break
			end
			if type(m) == "table" and isNum(m.x) and isNum(m.z) then
				table.insert(profile.Markers, { x = m.x, z = m.z })
			end
		end
	end
	return profile
end

local function serialize(profile)
	local found = {}
	for _, item in Config.LOST_ITEMS do
		if profile.Found[item.id] then
			table.insert(found, item.id)
		end
	end
	return {
		Money = profile.Money,
		Upgrades = table.clone(profile.Upgrades),
		Found = found,
		Markers = profile.Markers,
	}
end

local function key(player)
	return "u_" .. player.UserId
end

function PlayerData.get(player)
	return profiles[player]
end

local function applyCharacter(player, character)
	local profile = profiles[player]
	if not profile or not character then
		return
	end
	local humanoid = character:FindFirstChildOfClass("Humanoid")
	if humanoid then
		humanoid.WalkSpeed = Config.BASE_WALKSPEED + Config.WALKSPEED_PER_LEVEL * profile.Upgrades.Speed
	end
	local root = character:FindFirstChild("HumanoidRootPart")
	if root then
		local lamp = root:FindFirstChild("Lamp")
		if profile.Upgrades.Lamp >= 1 then
			if not lamp then
				lamp = Instance.new("PointLight")
				lamp.Name = "Lamp"
				lamp.Range = 40
				lamp.Brightness = 2
				lamp.Shadows = true
				lamp.Parent = root
			end
		elseif lamp then
			lamp:Destroy()
		end
	end
end

function PlayerData.sync(player)
	local profile = profiles[player]
	if not profile then
		return
	end
	local count, ids = 0, {}
	for _, item in Config.LOST_ITEMS do
		if profile.Found[item.id] then
			count += 1
			table.insert(ids, item.id)
		end
	end
	local bagValue = 0
	for _, item in profile.Bag do
		bagValue += item.value
	end
	player:SetAttribute("Money", profile.Money)
	player:SetAttribute("Found", count)
	player:SetAttribute("FoundIds", HttpService:JSONEncode(ids))
	player:SetAttribute("BagCount", #profile.Bag)
	player:SetAttribute("BagCap", Config.BASE_BAG + Config.BAG_PER_LEVEL * profile.Upgrades.Bag)
	player:SetAttribute("BagValue", bagValue)
	for id, lvl in profile.Upgrades do
		player:SetAttribute("Up_" .. id, lvl)
	end
	applyCharacter(player, player.Character)
end

function PlayerData.save(player)
	local profile = profiles[player]
	if not profile or not canSave[player] or not store then
		return
	end
	local data = serialize(profile)
	local ok, err = retry(function()
		store:SetAsync(key(player), data, { player.UserId })
	end)
	if not ok then
		warn("[PlayerData] No se pudo guardar a " .. player.Name .. ": " .. tostring(err))
	end
end

local function onPlayerAdded(player)
	local data, loadedOk = nil, false
	if store then
		local ok, result = retry(function()
			return store:GetAsync(key(player))
		end)
		if ok then
			data, loadedOk = result, true
		else
			warnOnce(result)
		end
	end
	if not player.Parent then
		return -- se fue mientras cargaba
	end
	profiles[player] = buildProfile(data)
	canSave[player] = loadedOk
	PlayerData.sync(player)
	PlayerData.ProfileLoaded:Fire(player)
end

local function hookCharacter(player)
	player.CharacterAdded:Connect(function(character)
		character:WaitForChild("Humanoid", 5)
		character:WaitForChild("HumanoidRootPart", 5)
		applyCharacter(player, character)
	end)
end

function PlayerData.start()
	local ok, result = pcall(function()
		return DataStoreService:GetDataStore(Config.DATASTORE_NAME)
	end)
	if ok then
		store = result
	else
		warnOnce(result)
	end

	Players.PlayerAdded:Connect(function(player)
		hookCharacter(player)
		onPlayerAdded(player)
	end)
	for _, player in Players:GetPlayers() do
		hookCharacter(player)
		task.spawn(onPlayerAdded, player)
	end

	Players.PlayerRemoving:Connect(function(player)
		PlayerData.save(player)
		profiles[player] = nil
		canSave[player] = nil
	end)

	game:BindToClose(function()
		local pending = 0
		for _, player in Players:GetPlayers() do
			pending += 1
			task.spawn(function()
				PlayerData.save(player)
				pending -= 1
			end)
		end
		local t = os.clock()
		while pending > 0 and os.clock() - t < 25 do
			task.wait(0.1)
		end
	end)

	task.spawn(function()
		while true do
			task.wait(AUTOSAVE_INTERVAL)
			for _, player in Players:GetPlayers() do
				task.spawn(PlayerData.save, player)
			end
		end
	end)
end

return PlayerData
