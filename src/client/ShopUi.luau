-- Tienda: comprar mejoras y vender la bolsa.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Ui = require(script.Parent.Ui)

local player = Players.LocalPlayer
local ShopUi = {}

local panel, list

local function refresh()
	for _, child in list:GetChildren() do
		if child:IsA("Frame") then
			child:Destroy()
		end
	end
	for order, id in Config.UPGRADE_ORDER do
		local upgrade = Config.UPGRADES[id]
		local level = player:GetAttribute("Up_" .. id)
		level = if typeof(level) == "number" then level else 0
		local cost = upgrade.costs[level + 1]
		local row = Ui.new("Frame", {
			Size = UDim2.new(1, 0, 0, 52),
			BackgroundColor3 = Color3.fromRGB(45, 42, 52),
			LayoutOrder = order,
		}, list)
		Ui.label({
			Text = string.format("%s (Nv %d/%d)", upgrade.name, level, #upgrade.costs),
			Size = UDim2.new(0.68, 0, 0.55, 0),
			Position = UDim2.fromOffset(8, 2),
			TextXAlignment = Enum.TextXAlignment.Left,
		}, row)
		Ui.label({
			Text = upgrade.desc,
			Size = UDim2.new(0.68, 0, 0.4, 0),
			Position = UDim2.new(0, 8, 0.55, 0),
			TextXAlignment = Enum.TextXAlignment.Left,
			TextColor3 = Color3.fromRGB(190, 190, 190),
			Font = Enum.Font.Gotham,
		}, row)
		Ui.button(if cost then "Comprar " .. Ui.money(cost) else "MAX", {
			Size = UDim2.new(0.28, 0, 0, 40),
			Position = UDim2.new(0.7, 0, 0, 6),
			BackgroundColor3 = if cost then Color3.fromRGB(70, 110, 70) else Color3.fromRGB(80, 80, 80),
		}, row, function()
			if cost then
				Remotes.Buy:FireServer(id)
			end
		end)
	end
end

function ShopUi.start()
	local gui = Ui.screen("ShopUi")
	panel = Ui.panel(gui, "Tienda", UDim2.fromOffset(460, 440))
	list = Ui.new("Frame", {
		Size = UDim2.new(1, -20, 1, -100),
		Position = UDim2.fromOffset(10, 46),
		BackgroundTransparency = 1,
	}, panel)
	Ui.new("UIListLayout", { Padding = UDim.new(0, 4), SortOrder = Enum.SortOrder.LayoutOrder }, list)
	Ui.button("Vender bolsa", {
		Size = UDim2.new(1, -20, 0, 40),
		Position = UDim2.new(0, 10, 1, -48),
		BackgroundColor3 = Color3.fromRGB(160, 120, 40),
	}, panel, function()
		Remotes.Sell:FireServer()
	end)

	Remotes.OpenShop.OnClientEvent:Connect(function()
		refresh()
		panel.Visible = true
	end)
	player.AttributeChanged:Connect(function(name)
		if panel.Visible and (string.sub(name, 1, 3) == "Up_" or name == "Money") then
			refresh()
		end
	end)
end

return ShopUi
