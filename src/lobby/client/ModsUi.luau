-- Panel de modificadores (atril del pasillo, server/Boards.luau): marca los que quieres llevar.
-- Solo se pueden elegir los desbloqueados (los logros vienen de la colección) y el récord se
-- multiplica (Catalog.modsMultiplier). Los lleva el primero que entra al cuarto.
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Story = require(ReplicatedStorage.Shared.Story)
local Catalog = require(ReplicatedStorage.Common.Catalog)
local CollectionRemotes = require(ReplicatedStorage.Common.CollectionRemotes)
local Ui = require(ReplicatedStorage.Common.Ui)

local ModsUi = {}

local chosen = {} :: { [string]: boolean }
local achievements = {} :: { [string]: boolean }
local panel, list

local function refresh()
	for _, c in list:GetChildren() do
		if c:IsA("GuiObject") then
			c:Destroy()
		end
	end
	Ui.label({ Text = string.format(Story.modsMult, Catalog.modsMultiplier(chosen)), Size = UDim2.new(1, -6, 0, 26), LayoutOrder = 0, Font = Enum.Font.FredokaOne, TextColor3 = Ui.ACCENT }, list)
	Ui.label({ Text = Story.modsHint, Size = UDim2.new(1, -6, 0, 18), LayoutOrder = 1, Font = Enum.Font.Gotham, TextColor3 = Color3.fromRGB(214, 196, 222) }, list)
	for i, m in Catalog.MODIFIERS do
		local unlocked = achievements[m.unlock] == true
		local on = chosen[m.id] == true
		local f = Ui.new("Frame", { Size = UDim2.new(1, -6, 0, 54), LayoutOrder = i + 1, BackgroundColor3 = if unlocked then Ui.ROW else Color3.fromRGB(34, 26, 40) }, list)
		Ui.new("UICorner", { CornerRadius = UDim.new(0, 8) }, f)
		Ui.label({ Text = string.format("%s  ×%.2f", m.name, m.mult), Size = UDim2.new(1, -130, 0, 24), Position = UDim2.fromOffset(8, 3), TextXAlignment = Enum.TextXAlignment.Left }, f)
		local a = Catalog.achievementById[m.unlock]
		Ui.label({
			Text = if unlocked then m.desc else string.format(Story.modsLocked, a and a.name or m.unlock),
			Size = UDim2.new(1, -130, 0, 22),
			Position = UDim2.fromOffset(8, 28),
			TextXAlignment = Enum.TextXAlignment.Left,
			Font = Enum.Font.Gotham,
			TextColor3 = Color3.fromRGB(214, 196, 222),
		}, f)
		if unlocked then
			Ui.button(if on then "Quitar" else "Llevar", {
				Size = UDim2.fromOffset(110, 38),
				Position = UDim2.new(1, -118, 0.5, -19),
				BackgroundColor3 = if on then Color3.fromRGB(214, 96, 140) else Color3.fromRGB(86, 168, 140),
			}, f, function()
				chosen[m.id] = if on then nil else true
				local ids = {}
				for id in chosen do
					table.insert(ids, id)
				end
				Remotes.SetMods:FireServer(ids)
				refresh()
			end).Font = Enum.Font.FredokaOne
		end
	end
end

function ModsUi.start()
	local gui = Ui.screen("ModsUi")
	panel, list = Ui.panel(gui, Story.modsPanel, Vector2.new(480, 440))
	Ui.new("UIListLayout", { Padding = UDim.new(0, 4), SortOrder = Enum.SortOrder.LayoutOrder }, list)
	Remotes.Mods.OnClientEvent:Connect(function(ids)
		table.clear(chosen)
		if type(ids) == "table" then
			for _, id in ids do
				if type(id) == "string" then
					chosen[id] = true
				end
			end
		end
		if panel.Visible then
			refresh()
		end
	end)
	CollectionRemotes.Collection.OnClientEvent:Connect(function(d)
		if type(d) == "table" and type(d.achievements) == "table" then
			achievements = d.achievements
		end
	end)
	Remotes.OpenMods.OnClientEvent:Connect(function()
		refresh()
		panel.Visible = true
	end)
end

return ModsUi
