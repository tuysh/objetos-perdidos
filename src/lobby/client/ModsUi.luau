-- Panel de modificadores (atril del pasillo, server/Boards.luau): marca los que quieres llevar.
-- Solo se pueden elegir los desbloqueados (los logros vienen de la colección) y el récord se
-- multiplica (Catalog.modsMultiplier). Los lleva el primero que entra al cuarto.
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Story = require(ReplicatedStorage.Shared.Story)
local Catalog = require(ReplicatedStorage.Common.Catalog)
local CollectionRemotes = require(ReplicatedStorage.Common.CollectionRemotes)
local Theme = require(ReplicatedStorage.Common.Theme)
local Ui = require(ReplicatedStorage.Common.Ui)

local ModsUi = {}

local C = Theme.color
local chosen = {} :: { [string]: boolean }
local achievements = {} :: { [string]: boolean }
local panel, list

local function refresh()
	Ui.keepSelection(panel, function()
		for _, c in list:GetChildren() do
			if c:IsA("GuiObject") then
				c:Destroy()
			end
		end
		Ui.label({ Text = string.format(Story.modsMult, Catalog.modsMultiplier(chosen)), Size = UDim2.new(1, 0, 0, 28), LayoutOrder = 0, FontFace = Theme.font.title, TextColor3 = C.rose }, list)
		Ui.label({ Text = Story.modsHint, Size = UDim2.new(1, 0, 0, 18), LayoutOrder = 1, TextColor3 = C.inkSoft }, list)
		for i, m in Catalog.MODIFIERS do
			local unlocked = achievements[m.unlock] == true
			local on = chosen[m.id] == true
			local a = Catalog.achievementById[m.unlock]
			Ui.row(list, {
				title = string.format("%s  ×%.2f", m.name, m.mult),
				desc = if unlocked then m.desc else string.format(Story.modsLocked, a and a.name or m.unlock),
				dim = not unlocked,
				order = i + 1,
				button = if unlocked
					then {
						text = if on then Story.modsRemove else Story.modsTake,
						color = if on then C.pink else C.mint,
						name = "mod_" .. m.id,
						onClick = function()
							chosen[m.id] = if on then nil else true
							local ids = {}
							for id in chosen do
								table.insert(ids, id)
							end
							Remotes.SetMods:FireServer(ids)
							refresh()
						end,
					}
					else nil,
			})
		end
	end)
end

function ModsUi.start()
	local gui = Ui.screen("ModsUi")
	panel, list = Ui.panel(gui, Story.modsPanel, Vector2.new(500, 470))
	Ui.new("UIListLayout", { Padding = UDim.new(0, 6), SortOrder = Enum.SortOrder.LayoutOrder }, list)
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
		list.CanvasPosition = Vector2.zero
		panel.Visible = true
	end)
end

return ModsUi
