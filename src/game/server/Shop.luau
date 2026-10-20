-- Tienda: comprar mejoras (solo dentro del refugio). La bolsa se vende en el contenedor de
-- venta del refugio (World.luau llama a Shop.sell), no en la tienda.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local PlayerData = require(script.Parent.PlayerData)

local Shop = {}

-- (player) cada vez que alguien vende su bolsa; Eco lo escucha para repetirlo.
Shop.Sold = Instance.new("BindableEvent")

local function notify(player, text)
	Remotes.Notify:FireClient(player, text)
end

local function inRefuge(player)
	local character = player.Character
	local root = character and character:FindFirstChild("HumanoidRootPart")
	return root ~= nil and Config.isInRefuge(root.Position)
end

function Shop.sell(player)
	local profile = PlayerData.get(player)
	if not profile then
		return
	end
	if not inRefuge(player) then
		notify(player, "Solo puedes vender dentro del refugio.")
		return
	end
	if #profile.Bag == 0 then
		notify(player, "Tu bolsa está vacía.")
		return
	end
	local total = 0
	for _, item in profile.Bag do
		total += item.value
	end
	local count = #profile.Bag
	profile.Money += total
	profile.Bag = {}
	PlayerData.sync(player)
	notify(player, string.format("Vendiste %d objeto(s) por $%d.", count, total))
	Shop.Sold:Fire(player)
end

local function buy(player, upgradeId)
	if type(upgradeId) ~= "string" then
		return
	end
	local def = Config.UPGRADES[upgradeId]
	local profile = PlayerData.get(player)
	if not def or not profile or profile.Upgrades[upgradeId] == nil then
		return
	end
	if not inRefuge(player) then
		notify(player, "Solo puedes comprar dentro del refugio.")
		return
	end
	local nextLevel = profile.Upgrades[upgradeId] + 1
	local cost = def.costs[nextLevel]
	if not cost then
		notify(player, def.name .. " ya está al máximo.")
		return
	end
	if profile.Money < cost then
		notify(player, string.format("Te faltan $%d para %s.", cost - profile.Money, def.name))
		return
	end
	profile.Money -= cost
	profile.Upgrades[upgradeId] = nextLevel
	PlayerData.sync(player)
	notify(player, string.format("Compraste %s (nivel %d).", def.name, nextLevel))
end

function Shop.start()
	Remotes.Buy.OnServerEvent:Connect(buy)
end

return Shop
