-- Perfiles de jugador de ESTA partida: solo en memoria (no se guarda nada, a propósito).
-- Lo compartido por el servidor (objetos entregados, piedad, refugio) está en Run y World.
-- Replica lo que la interfaz necesita como atributos del jugador.
--
-- Perfil:
--   Money, Bag { {id, name, value, tier, night?} }, Carried { lostId }  lo que llevas encima
--   Upgrades { [id] = nivel } · Cracked { [id] = true } (−1 nivel efectivo hasta repararla)
--   Consumables { Vela, Venda } · Markers
--   Streak (noches seguidas sin morir) · Grietas · CleanNights (desde la última muerte)
--   DiedNight (número de la última noche en que murió) · Out (3 grietas: espectador)
--   OutsideNight (s fuera del refugio esta noche) · SoldToday · Stats (métricas)
local Players = game:GetService("Players")
local HttpService = game:GetService("HttpService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerScriptService = game:GetService("ServerScriptService")
local Config = require(ReplicatedStorage.Shared.Config)
local Catalog = require(ReplicatedStorage.Common.Catalog)
local Collection = require(ServerScriptService.Common.Collection)
local LowPoly = require(ReplicatedStorage.Common.LowPoly)

local PlayerData = {}
PlayerData.ProfileLoaded = Instance.new("BindableEvent")

local profiles = {}

local function defaultProfile()
	local profile = {
		Money = 0,
		Upgrades = {},
		Cracked = {},
		Bag = {},
		Carried = {},
		Markers = {},
		Consumables = { Vela = 0, Venda = 0 },
		Streak = 0,
		Grietas = 0,
		CleanNights = 0,
		DiedNight = -10,
		Out = false,
		OutsideNight = 0,
		SoldToday = 0,
		Stats = { joinedAt = os.clock() },
	}
	for id in Config.UPGRADES do
		profile.Upgrades[id] = 0
	end
	return profile
end

function PlayerData.get(player)
	return profiles[player]
end

-- Nivel que cuenta (una mejora agrietada vale un nivel menos).
function PlayerData.level(player, id: string): number
	local profile = profiles[player]
	if not profile then
		return 0
	end
	local lvl = profile.Upgrades[id] or 0
	if profile.Cracked[id] then
		lvl -= 1
	end
	return math.max(0, lvl)
end

function PlayerData.bagCap(player): number
	return Config.BAG_BY_LEVEL[PlayerData.level(player, "Bag") + 1] or Config.BAG_BY_LEVEL[#Config.BAG_BY_LEVEL]
end

function PlayerData.maxGrietas(): number
	local Run = require(script.Parent.Run)
	return if Run.hasMod("UnaGrieta") then 1 else Config.GRIETAS_MAX
end

local function lampColor(player): Color3
	local id = Collection.equipped(player).lamp
	local skin = id and Catalog.skinById[id]
	return skin and skin.color or Color3.fromRGB(255, 236, 200)
end

-- Gorro cosmético (sin ventaja): un cono low-poly soldado a la cabeza.
local function applyHat(player, character)
	local head = character:FindFirstChild("Head")
	if not head or not head:IsA("BasePart") then
		return
	end
	local old = character:FindFirstChild("Gorro")
	local id = Collection.equipped(player).hat
	if old and old:GetAttribute("Skin") == id then
		return
	end
	if old then
		old:Destroy()
	end
	local skin = id and Catalog.skinById[id]
	if not skin then
		return
	end
	local hat = Instance.new("Model")
	hat.Name = "Gorro"
	hat:SetAttribute("Skin", id)
	local base = LowPoly.part({ Transparency = 1, Parent = hat }, { Size = Vector3.one * 0.2, CFrame = head.CFrame * CFrame.new(0, head.Size.Y / 2 + 0.3, 0) })
	if id == "manta" then
		LowPoly.blob(base.CFrame * CFrame.new(0, -0.15, 0.1), Vector3.new(1.6, 1.1, 1.6), { Color = skin.color, Material = Enum.Material.Fabric, Parent = hat }, { jitter = 0.1, seed = 4 })
	else
		LowPoly.frustum(base.CFrame * CFrame.new(0, 0.25, 0), 6, 0.6, 0.12, 0.9, { Color = skin.color, Material = Enum.Material.Fabric, Parent = hat }, true)
		LowPoly.blob(base.CFrame * CFrame.new(0, 0.75, 0), Vector3.one * 0.3, { Color = Color3.fromRGB(252, 246, 236), Material = Enum.Material.Fabric, Parent = hat }, { detail = "octa" })
	end
	hat.Parent = character
	LowPoly.attach(hat, base)
	base.Anchored = false
	base.Massless = true
	base.CanCollide = false
	local weld = Instance.new("WeldConstraint")
	weld.Part0, weld.Part1 = head, base
	weld.Parent = base
end

local function applyCharacter(player, character)
	local profile = profiles[player]
	if not profile or not character then
		return
	end
	local humanoid = character:FindFirstChildOfClass("Humanoid")
	if humanoid then
		humanoid.WalkSpeed = Config.BASE_WALKSPEED + Config.SPEED_PER_LEVEL * PlayerData.level(player, "Speed")
		local maxHealth = Config.HEALTH_BY_LEVEL[PlayerData.level(player, "Health") + 1]
		if humanoid.MaxHealth ~= maxHealth then
			local ratio = if humanoid.MaxHealth > 0 then humanoid.Health / humanoid.MaxHealth else 1
			humanoid.MaxHealth = maxHealth
			if humanoid.Health > 0 then
				humanoid.Health = math.max(1, maxHealth * ratio)
			end
		end
	end
	applyHat(player, character)
	local root = character:FindFirstChild("HumanoidRootPart")
	if root then
		local lamp = root:FindFirstChild("Lamp")
		local range = Config.LAMP_RANGE[PlayerData.level(player, "Lamp") + 1] or 0
		if range > 0 then
			if not lamp then
				lamp = Instance.new("PointLight")
				lamp.Name = "Lamp"
				lamp.Brightness = 2
				lamp.Shadows = true
				lamp.Parent = root
			end
			lamp.Range = range
			lamp.Color = lampColor(player)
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
	local bagValue = 0
	for _, item in profile.Bag do
		bagValue += item.value
	end
	player:SetAttribute("Money", profile.Money)
	player:SetAttribute("BagCount", #profile.Bag)
	player:SetAttribute("BagCap", PlayerData.bagCap(player))
	player:SetAttribute("BagValue", bagValue)
	player:SetAttribute("Carried", HttpService:JSONEncode(profile.Carried))
	player:SetAttribute("Grietas", profile.Grietas)
	player:SetAttribute("GrietasMax", PlayerData.maxGrietas())
	player:SetAttribute("Streak", profile.Streak)
	player:SetAttribute("Out", profile.Out)
	for id, count in profile.Consumables do
		player:SetAttribute("Item_" .. id, count)
	end
	for id, lvl in profile.Upgrades do
		player:SetAttribute("Up_" .. id, lvl) -- comprado
		player:SetAttribute("Lv_" .. id, PlayerData.level(player, id)) -- el que cuenta
		player:SetAttribute("Cracked_" .. id, profile.Cracked[id] == true)
	end
	applyCharacter(player, player.Character)
end

-- Mete un objeto vendible en la bolsa; false si está llena.
function PlayerData.addToBag(player, item): boolean
	local profile = profiles[player]
	if not profile or #profile.Bag >= PlayerData.bagCap(player) then
		return false
	end
	table.insert(profile.Bag, { id = item.id, name = item.name, value = item.value, tier = item.tier })
	PlayerData.sync(player)
	return true
end

function PlayerData.addMoney(player, delta: number)
	local profile = profiles[player]
	if profile then
		profile.Money = math.max(0, profile.Money + math.floor(delta))
		PlayerData.sync(player)
	end
end

-- Objeto perdido que el jugador encontró y todavía no entrega a Sol.
function PlayerData.carry(player, lostId: string)
	local profile = profiles[player]
	if profile and not table.find(profile.Carried, lostId) then
		table.insert(profile.Carried, lostId)
		PlayerData.sync(player)
	end
end

function PlayerData.drop(player, lostId: string)
	local profile = profiles[player]
	local i = profile and table.find(profile.Carried, lostId)
	if i then
		table.remove(profile.Carried, i)
		PlayerData.sync(player)
	end
end

-- Partida nueva en el mismo servidor: todos empiezan de cero.
function PlayerData.resetAll()
	for player in profiles do
		profiles[player] = defaultProfile()
		PlayerData.sync(player)
	end
end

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
	-- El color de la lámpara y el gorro dependen de lo equipado (al cargar y al cambiarlo).
	Collection.Loaded.Event:Connect(function(player)
		if profiles[player] then
			PlayerData.sync(player)
		end
	end)
	require(ReplicatedStorage.Common.CollectionRemotes).Equip.OnServerEvent:Connect(function(player)
		task.defer(function()
			if profiles[player] then
				PlayerData.sync(player)
			end
		end)
	end)
end

return PlayerData
