-- Perfiles de jugador: solo en memoria (no se guarda nada, cada sesión empieza de cero) y
-- replica el estado como atributos.
local Players = game:GetService("Players")
local HttpService = game:GetService("HttpService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)

local PlayerData = {}
PlayerData.ProfileLoaded = Instance.new("BindableEvent")

local profiles = {}

local function defaultProfile()
	local profile = { Money = 0, Upgrades = {}, Found = {}, Markers = {}, Bag = {} }
	for id in Config.UPGRADES do
		profile.Upgrades[id] = 0
	end
	return profile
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

-- Sin guardado (a propósito). Se mantiene por compatibilidad.
function PlayerData.save(_player) end

local function onPlayerAdded(player)
	profiles[player] = defaultProfile()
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
	Players.PlayerAdded:Connect(function(player)
		hookCharacter(player)
		onPlayerAdded(player)
	end)
	for _, player in Players:GetPlayers() do
		hookCharacter(player)
		task.spawn(onPlayerAdded, player)
	end
	Players.PlayerRemoving:Connect(function(player)
		profiles[player] = nil
	end)
end

return PlayerData
