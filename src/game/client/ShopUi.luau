-- Tienda (server/Shop.luau): tres pestañas.
--   Mejoras  las tuyas, con su nivel; una agrietada (por morir) se repara aquí
--   Refugio  las partes compartidas (Puerta, Cerca, Luces, Paredes, Alarma, Refuerzo): comprar o
--            reparar. El bote de la mesa paga primero.
--   Cosas    consumibles baratos (Vela, Venda)
-- La bolsa se vende en el contenedor del refugio, no aquí.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local Ui = require(ReplicatedStorage.Common.Ui)

local player = Players.LocalPlayer
local ShopUi = {}

local T = Lines.shopUi
local GREEN = Color3.fromRGB(86, 168, 140)
local GREY = Color3.fromRGB(110, 96, 120)
local AMBER = Color3.fromRGB(214, 150, 70)

local panel, list
local tab = "upgrades"
local order = 0

local function attr(name: string): number
	local v = player:GetAttribute(name)
	return if typeof(v) == "number" then v else 0
end

local function clear()
	for _, child in list:GetChildren() do
		if child:IsA("GuiObject") then
			child:Destroy()
		end
	end
	order = 0
end

local function row(titleText: string, desc: string, buttonText: string?, color: Color3?, onClick: (() -> ())?)
	order += 1
	local f = Ui.new("Frame", { Size = UDim2.new(1, -8, 0, 56), BackgroundColor3 = Ui.ROW, LayoutOrder = order }, list)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 10) }, f)
	Ui.label({ Text = titleText, Size = UDim2.new(0.66, 0, 0, 26), Position = UDim2.fromOffset(10, 3), TextXAlignment = Enum.TextXAlignment.Left, RichText = true }, f)
	Ui.label({
		Text = desc,
		Size = UDim2.new(0.66, 0, 0, 22),
		Position = UDim2.fromOffset(10, 29),
		TextXAlignment = Enum.TextXAlignment.Left,
		TextColor3 = Color3.fromRGB(214, 196, 222),
		Font = Enum.Font.Gotham,
	}, f)
	if buttonText then
		local b = Ui.button(buttonText, {
			Size = UDim2.new(0.3, 0, 0, 42),
			Position = UDim2.new(0.69, 0, 0, 7),
			BackgroundColor3 = color or GREEN,
		}, f, function()
			if onClick then
				onClick()
			end
		end)
		b.Font = Enum.Font.FredokaOne
	end
end

local function header(text: string)
	order += 1
	Ui.label({ Text = text, Size = UDim2.new(1, -8, 0, 24), LayoutOrder = order, Font = Enum.Font.FredokaOne, TextColor3 = Ui.ACCENT }, list)
end

local function tabs()
	order += 1
	local bar = Ui.new("Frame", { Size = UDim2.new(1, -8, 0, 40), BackgroundTransparency = 1, LayoutOrder = order }, list)
	Ui.new("UIListLayout", { FillDirection = Enum.FillDirection.Horizontal, Padding = UDim.new(0, 6) }, bar)
	for _, id in { "upgrades", "refuge", "items" } do
		local b = Ui.button(T.tabs[id], {
			Size = UDim2.new(1 / 3, -4, 1, 0),
			BackgroundColor3 = if tab == id then Color3.fromRGB(214, 96, 140) else GREY,
		}, bar, function()
			tab = id
			ShopUi.refresh()
		end)
		b.Font = Enum.Font.FredokaOne
	end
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
			name ..= '  <font color="#ff8a8a">' .. T.cracked .. "</font>"
			local cost = math.ceil(def.costs[level] * Config.CRACK_REPAIR_COST)
			row(name, def.desc, string.format(T.repair, Ui.money(cost)), AMBER, function()
				Remotes.Buy:FireServer("crack", id)
			end)
		else
			local cost = def.costs[level + 1]
			row(name, def.desc, if cost then string.format(T.buy, Ui.money(cost)) else T.max, if cost then GREEN else GREY, function()
				if cost then
					Remotes.Buy:FireServer("upgrade", id)
				end
			end)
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
			row(def.name, def.desc, T.owned, GREY)
		elseif state == "broken" or state == "stolen" then
			local cost = math.ceil(def.cost * Config.REPAIR_COST)
			row(def.name .. '  <font color="#ff8a8a">' .. (if state == "broken" then T.broken else T.stolen) .. "</font>", def.desc, string.format(T.repair, Ui.money(cost)), AMBER, function()
				Remotes.Buy:FireServer("repair", id)
			end)
		elseif def.fromNight and night < def.fromNight then
			row(def.name, def.desc, string.format(T.fromNight, def.fromNight), GREY)
		else
			row(def.name, def.desc, string.format(T.buy, Ui.money(def.cost)), GREEN, function()
				Remotes.Buy:FireServer("part", id)
			end)
		end
	end
end

local function items()
	for _, id in Config.CONSUMABLE_ORDER do
		local def = Config.CONSUMABLES[id]
		row(def.name .. "  ·  " .. string.format(T.count, attr("Item_" .. id)), def.desc, string.format(T.buy, Ui.money(def.cost)), GREEN, function()
			Remotes.Buy:FireServer("item", id)
		end)
	end
end

function ShopUi.refresh()
	if not list then
		return
	end
	clear()
	tabs()
	header(string.format(T.sellMult, sellMult()))
	if tab == "upgrades" then
		upgrades()
	elseif tab == "refuge" then
		refuge()
	else
		items()
	end
end

function ShopUi.start()
	local gui = Ui.screen("ShopUi")
	panel, list = Ui.panel(gui, T.title, Vector2.new(500, 520))
	Ui.new("UIListLayout", { Padding = UDim.new(0, 4), SortOrder = Enum.SortOrder.LayoutOrder }, list)

	Remotes.OpenShop.OnClientEvent:Connect(function()
		ShopUi.refresh()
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
