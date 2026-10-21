-- Tienda (solo dentro del refugio): mejoras personales, partes del refugio (compartidas),
-- consumibles y reparaciones. La bolsa se vende en el contenedor (World llama a Shop.sell).
--
-- Remotes.Buy(kind, id):
--   "upgrade" id  sube un nivel de una mejora tuya
--   "part"    id  compra una parte del refugio para todos (se paga primero con el bote)
--   "item"    id  un consumible (Vela, Venda)
--   "crack"   id  repara tu mejora agrietada (CRACK_REPAIR_COST del precio de su último nivel)
--   "repair"  id  repara una parte rota o robada del refugio (REPAIR_COST de su precio)
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerScriptService = game:GetService("ServerScriptService")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local Collection = require(ServerScriptService.Common.Collection)
local Run = require(script.Parent.Run)
local PlayerData = require(script.Parent.PlayerData)
local World = require(script.Parent.World)
local Sfx = require(ReplicatedStorage.Common.Sfx)

local Shop = {}

-- (player, total) cada vez que alguien vende su bolsa; Eco y las métricas lo escuchan.
Shop.Sold = Instance.new("BindableEvent")
-- (player, kind, id) cada compra (Eco repite "Compraste").
Shop.Bought = Instance.new("BindableEvent")

-- Suena donde está el jugador (en el refugio: el puesto o el contenedor).
local function ding(player, name: string)
	local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
	if root then
		Sfx.at(root, name, { volume = 0.9, max = 60 })
	end
end

local function notify(player, text)
	Remotes.Notify:FireClient(player, text)
end

local function inRefuge(player)
	local character = player.Character
	local root = character and character:FindFirstChild("HumanoidRootPart")
	return root ~= nil and Config.isInRefuge(root.Position)
end

local function DayNight()
	return require(script.Parent.DayNight)
end

-- La red contra espirales: quien murió dos noches seguidas vende +50 % el día siguiente.
local function spiral(profile): boolean
	return profile.SpiralDay == DayNight().getDay()
end

-- Precio de venta de un objeto de la bolsa ahora mismo.
function Shop.price(profile, item): number
	local def = Config.ITEMS[item.id]
	return math.floor(item.value * (def and def.sellMult or 1) * Run.sellMultiplier(spiral(profile)) + 0.5)
end

function Shop.sell(player)
	local profile = PlayerData.get(player)
	if not profile then
		return
	end
	if not inRefuge(player) then
		notify(player, Lines.shop.onlyRefuge)
		return
	end
	if #profile.Bag == 0 then
		notify(player, Lines.shop.bagEmpty)
		return
	end
	local total = 0
	for _, item in profile.Bag do
		total += Shop.price(profile, item)
	end
	local count = #profile.Bag
	profile.Money += total
	profile.SoldToday += total
	profile.Bag = {}
	PlayerData.sync(player)
	notify(player, string.format(Lines.shop.sold, count, total))
	if profile.SoldToday >= 1000 then
		Collection.award(player, "venta_mil")
	end
	ding(player, "ui.coin")
	Shop.Sold:Fire(player, total)
end

-- Cobra `cost`; para las partes del refugio usa primero el bote. Devuelve true si alcanzó.
local function charge(player, profile, cost: number, usePot: boolean): boolean
	local fromPot = if usePot then math.min(Run.pot(), cost) else 0
	if profile.Money + fromPot < cost then
		notify(player, string.format(Lines.shop.poor, cost - profile.Money - fromPot))
		return false
	end
	if fromPot > 0 then
		Run.addPot(-fromPot)
	end
	profile.Money -= cost - fromPot
	return true
end

local function buyUpgrade(player, profile, id: string)
	local def = Config.UPGRADES[id]
	if not def then
		return
	end
	local nextLevel = profile.Upgrades[id] + 1
	local cost = def.costs[nextLevel]
	if not cost then
		notify(player, string.format(Lines.shop.maxed, def.name))
		return
	end
	if charge(player, profile, cost, false) then
		profile.Upgrades[id] = nextLevel
		PlayerData.sync(player)
		notify(player, string.format(Lines.shop.bought, def.name, nextLevel))
		ding(player, "ui.buy")
		Shop.Bought:Fire(player, "upgrade", id)
	end
end

local function buyPart(player, profile, id: string)
	local def = Config.REFUGE_PARTS[id]
	if not def or World.partState(id) ~= nil then
		return
	end
	if def.fromNight and DayNight().getDay() < def.fromNight then
		notify(player, string.format(Lines.shop.notYet, def.name, def.fromNight))
		return
	end
	if charge(player, profile, def.cost, true) then
		World.addPart(id)
		PlayerData.sync(player)
		Remotes.Notify:FireAllClients(string.format(Lines.shop.partBought, player.DisplayName, def.name))
		ding(player, "hammer")
		Shop.Bought:Fire(player, "part", id)
	end
end

local function buyItem(player, profile, id: string)
	local def = Config.CONSUMABLES[id]
	if def and charge(player, profile, def.cost, false) then
		profile.Consumables[id] = (profile.Consumables[id] or 0) + 1
		PlayerData.sync(player)
		require(script.Parent.Consumables).refresh(player)
		notify(player, string.format(Lines.shop.boughtItem, def.name))
		ding(player, "ui.buy")
		Shop.Bought:Fire(player, "item", id)
	end
end

-- Costo de reparar una mejora agrietada (40 % de su último nivel).
function Shop.crackCost(profile, id: string): number
	local def = Config.UPGRADES[id]
	local lvl = profile.Upgrades[id] or 0
	return if def and lvl > 0 then math.ceil(def.costs[lvl] * Config.CRACK_REPAIR_COST) else 0
end

local function repairCrack(player, profile, id: string)
	if not profile.Cracked[id] then
		return
	end
	if charge(player, profile, Shop.crackCost(profile, id), false) then
		profile.Cracked[id] = nil
		PlayerData.sync(player)
		notify(player, string.format(Lines.shop.crackFixed, Config.UPGRADES[id].name))
		ding(player, "hammer")
		Shop.Bought:Fire(player, "crack", id)
	end
end

local function repairPart(player, profile, id: string)
	local st = World.partState(id)
	if st ~= "broken" and st ~= "stolen" then
		return
	end
	if charge(player, profile, World.repairCost(id), true) then
		World.repair(id)
		PlayerData.sync(player)
		Remotes.Notify:FireAllClients(string.format(Lines.shop.partRepaired, player.DisplayName, Config.REFUGE_PARTS[id].name))
		ding(player, "hammer")
		Shop.Bought:Fire(player, "repair", id)
	end
end

local HANDLERS = { upgrade = buyUpgrade, part = buyPart, item = buyItem, crack = repairCrack, repair = repairPart }

local function onBuy(player, kind, id)
	if type(kind) ~= "string" or type(id) ~= "string" or not HANDLERS[kind] then
		return
	end
	local profile = PlayerData.get(player)
	if not profile then
		return
	end
	if not inRefuge(player) then
		notify(player, Lines.shop.onlyRefuge)
		return
	end
	HANDLERS[kind](player, profile, id)
end

function Shop.start()
	Remotes.Buy.OnServerEvent:Connect(onBuy)
	DayNight().DayStarted.Event:Connect(function()
		for _, player in game:GetService("Players"):GetPlayers() do
			local profile = PlayerData.get(player)
			if profile then
				profile.SoldToday = 0
			end
		end
	end)
end

return Shop
