-- Tienda (server/Shop.luau): tres pestañas (LB / RB con mando).
--   Mejoras  las tuyas, con su nivel; una agrietada (por morir) se repara aquí
--   Refugio  las partes compartidas (Puerta, Cerca, Luces, Paredes, Alarma, Refuerzo): comprar o
--            reparar. El bote de la mesa paga primero.
--   Cosas    consumibles baratos (Vela, Venda)
-- La bolsa se vende en el contenedor del refugio, no aquí. Al comprar se rehace la lista sin
-- perder el botón elegido con el mando (Ui.keepSelection).
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local Theme = require(ReplicatedStorage.Common.Theme)
local Ui = require(ReplicatedStorage.Common.Ui)

local player = Players.LocalPlayer
local ShopUi = {}

local C = Theme.color
local T = Lines.shopUi
local TABS = { { id = "upgrades", label = T.tabs.upgrades }, { id = "refuge", label = T.tabs.refuge }, { id = "items", label = T.tabs.items } }

local panel, list
local tab = "upgrades"
local order = 0

local function attr(name: string): number
	local v = player:GetAttribute(name)
	return if typeof(v) == "number" then v else 0
end

local function nextOrder(): number
	order += 1
	return order
end

local function header(text: string)
	Ui.label({
		Text = text,
		Size = UDim2.new(1, 0, 0, 22),
		LayoutOrder = nextOrder(),
		TextXAlignment = Enum.TextXAlignment.Left,
		FontFace = Theme.font.bodyBold,
		TextColor3 = C.inkSoft,
	}, list)
end

local function row(id: string, title: string, desc: string, button: string?, color: Color3?, onClick: (() -> ())?)
	Ui.row(list, {
		title = title,
		desc = desc,
		rich = true,
		order = nextOrder(),
		dim = button == nil or onClick == nil,
		button = if button then { text = button, color = color, name = "buy_" .. id, onClick = onClick or function() end } else nil,
	})
end

-- Multiplicador de venta de hoy (como lo calcula el servidor, sin la espiral personal).
local function sellMult(): number
	local n = workspace:GetAttribute("DayNumber") or 1
	local m = Config.sellMult(n)
	local event = workspace:GetAttribute("DayEvent")
	if event == "Pago" then
		m *= 1 + Config.EVENT.Pago.sellBonus
	elseif event == "DiaSinFin" then
		m *= Config.EVENT.DiaSinFin.sellMult
	end
	return m
end

local function upgrades()
	for _, id in Config.UPGRADE_ORDER do
		local def = Config.UPGRADES[id]
		local level = attr("Up_" .. id)
		local cracked = player:GetAttribute("Cracked_" .. id) == true
		local name = string.format(T.level, def.name, level, #def.costs)
		if cracked then
			name ..= '  <font color="#dc465a">' .. T.cracked .. "</font>"
			local cost = math.ceil(def.costs[level] * Config.CRACK_REPAIR_COST)
			row(id, name, def.desc, string.format(T.repair, Ui.money(cost)), C.peach, function()
				Remotes.Buy:FireServer("crack", id)
			end)
		else
			local cost = def.costs[level + 1]
			row(id, name, def.desc, if cost then string.format(T.buy, Ui.money(cost)) else T.max, if cost then C.mint else C.paperDim, if cost
				then function()
					Remotes.Buy:FireServer("upgrade", id)
				end
				else nil)
		end
	end
end

local function refuge()
	local pot = workspace:GetAttribute("Pot") or 0
	if pot > 0 then
		header(string.format(T.pot, Ui.money(pot)))
	end
	local night = workspace:GetAttribute("DayNumber") or 1
	for _, id in Config.REFUGE_PART_ORDER do
		local def = Config.REFUGE_PARTS[id]
		local state = workspace:GetAttribute("Part_" .. id)
		if state == "owned" then
			row(id, def.name, def.desc, T.owned, C.paperDim, nil)
		elseif state == "broken" or state == "stolen" then
			local cost = math.ceil(def.cost * Config.REPAIR_COST)
			row(id, def.name .. '  <font color="#dc465a">' .. (if state == "broken" then T.broken else T.stolen) .. "</font>", def.desc, string.format(T.repair, Ui.money(cost)), C.peach, function()
				Remotes.Buy:FireServer("repair", id)
			end)
		elseif def.fromNight and night < def.fromNight then
			row(id, def.name, def.desc, string.format(T.fromNight, def.fromNight), C.paperDim, nil)
		else
			row(id, def.name, def.desc, string.format(T.buy, Ui.money(def.cost)), C.mint, function()
				Remotes.Buy:FireServer("part", id)
			end)
		end
	end
end

local function items()
	for _, id in Config.CONSUMABLE_ORDER do
		local def = Config.CONSUMABLES[id]
		row(id, def.name .. "  ·  " .. string.format(T.count, attr("Item_" .. id)), def.desc, string.format(T.buy, Ui.money(def.cost)), C.mint, function()
			Remotes.Buy:FireServer("item", id)
		end)
	end
end

function ShopUi.refresh()
	if not list then
		return
	end
	Ui.keepSelection(panel, function()
		for _, child in list:GetChildren() do
			if child:IsA("GuiObject") then
				child:Destroy()
			end
		end
		order = 0
		Ui.tabs(list, panel, TABS, tab, function(id)
			tab = id
			list.CanvasPosition = Vector2.zero
			ShopUi.refresh()
		end, nextOrder())
		header(string.format(T.sellMult, sellMult()) .. "    ·    " .. Ui.money(attr("Money")))
		if tab == "upgrades" then
			upgrades()
		elseif tab == "refuge" then
			refuge()
		else
			items()
		end
	end)
end

function ShopUi.start()
	local gui = Ui.screen("ShopUi")
	panel, list = Ui.panel(gui, T.title, Vector2.new(540, 560))
	Ui.new("UIListLayout", { Padding = UDim.new(0, 6), SortOrder = Enum.SortOrder.LayoutOrder }, list)

	Remotes.OpenShop.OnClientEvent:Connect(function()
		ShopUi.refresh()
		list.CanvasPosition = Vector2.zero
		panel.Visible = true
	end)
	player.AttributeChanged:Connect(function(name)
		if panel.Visible and (string.sub(name, 1, 3) == "Up_" or string.sub(name, 1, 8) == "Cracked_" or string.sub(name, 1, 5) == "Item_" or name == "Money") then
			ShopUi.refresh()
		end
	end)
	workspace.AttributeChanged:Connect(function(name)
		if panel.Visible and (string.sub(name, 1, 5) == "Part_" or name == "Pot") then
			ShopUi.refresh()
		end
	end)
end

return ShopUi
