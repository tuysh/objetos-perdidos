-- Dos notas en el pasillo del capítulo 1. En supervivencia (docs/diseno-loop.md §11):
--   · Récords de hoy: la tabla diaria (Common.Records). Con la semilla del día todos juegan el
--     mismo campo, así que se pueden comparar. Se actualiza cada minuto.
--   · Modificadores: un atril que abre el panel (client/ModsUi). Cada jugador elige entre los que
--     tiene desbloqueados; al viajar, el grupo lleva los del primero que entró al cuarto (Queue).
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerScriptService = game:GetService("ServerScriptService")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Story = require(ReplicatedStorage.Shared.Story)
local Catalog = require(ReplicatedStorage.Common.Catalog)
local LowPoly = require(ReplicatedStorage.Common.LowPoly)
local Theme = require(ReplicatedStorage.Common.Theme)
local Places = require(ReplicatedStorage.Common.Places)

local Boards = {}

local chosen = {} -- [Player] = { id } modificadores elegidos

local WOOD = Color3.fromRGB(232, 206, 180)
local CREAM = Color3.fromRGB(252, 246, 236)
local INK = Color3.fromRGB(60, 44, 56)

-- Modificadores elegidos por este jugador (solo los que tiene desbloqueados).
function Boards.mods(player: Player): { string }
	return chosen[player] or {}
end

local function text(parent: Instance, value: string, pos: UDim2, size: UDim2, color: Color3, font: Font, scaled: boolean?): TextLabel
	local l = Instance.new("TextLabel")
	l.BackgroundTransparency = 1
	l.Position, l.Size = pos, size
	l.Text, l.TextColor3, l.FontFace = value, color, font
	l.TextScaled = scaled ~= false
	l.TextWrapped = true
	l.Parent = parent
	return l
end

-- Tablero en la pared del pasillo: `cf` sobre la pared, mirando al pasillo.
local function board(cf: CFrame, parent: Instance, color: Color3): (Part, SurfaceGui)
	LowPoly.bevelBox(cf, Vector3.new(6.4, 4.6, 0.3), 0.5, { Color = WOOD, Material = Enum.Material.Wood, Parent = parent })
	local face = LowPoly.part({ Color = color, Parent = parent }, { Size = Vector3.new(5.8, 4, 0.05), CFrame = cf * CFrame.new(0, 0, -0.18) })
	local gui = Instance.new("SurfaceGui")
	gui.Face = Enum.NormalId.Front
	gui.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
	gui.PixelsPerStud = 50
	gui.LightInfluence = 0.3
	gui.Parent = face
	return face, gui
end

local function buildDream(parent: Instance)
	local hall = Config.HALL_WIDTH / 2 - 0.7
	local c = Theme.color
	for i, note in Story.dreamNotes do
		local cf = CFrame.lookAt(Vector3.new(if i==1 then -hall else hall, 4.2, 22), Vector3.new(0, 4.2, 22))
		local _, gui = board(cf, parent, if i==1 then c.paper else c.sky)
		text(gui, note[1], UDim2.fromScale(0.05, 0.09), UDim2.fromScale(0.9, 0.17), c.plum, Theme.font.type)
		text(gui, note[2], UDim2.fromScale(0.08, 0.34), UDim2.fromScale(0.84, 0.54), c.ink, Theme.font.hand)
	end
end

local function buildRecords(parent: Instance)
	local Records = require(ServerScriptService.Common.Records)
	local hall = Config.HALL_WIDTH / 2 - 0.5
	local cf = CFrame.lookAt(Vector3.new(-hall + 0.2, 4.2, 22), Vector3.new(0, 4.2, 22))
	local _, gui = board(cf, parent, CREAM)
	text(gui, Story.recordsTitle, UDim2.fromScale(0.05, 0.03), UDim2.fromScale(0.9, 0.14), Color3.fromRGB(214, 96, 140), Theme.font.title)
	local rows = text(gui, "", UDim2.fromScale(0.07, 0.2), UDim2.fromScale(0.86, 0.68), INK, Theme.font.body, false)
	rows.TextSize = 20
	rows.TextYAlignment = Enum.TextYAlignment.Top
	rows.TextXAlignment = Enum.TextXAlignment.Left
	text(gui, Story.recordsSeed, UDim2.fromScale(0.05, 0.88), UDim2.fromScale(0.9, 0.09), Color3.fromRGB(150, 120, 140), Theme.font.hand)
	task.spawn(function()
		while rows.Parent do
			local top = Records.topDaily(8)
			if #top == 0 then
				rows.Text = Story.recordsEmpty
			else
				local lines = {}
				for i, r in top do
					table.insert(lines, string.format(Story.recordsRow, i, r.name, r.nights))
				end
				rows.Text = table.concat(lines, "\n")
			end
			task.wait(60)
		end
	end)
end

local function buildMods(parent: Instance)
	local hall = Config.HALL_WIDTH / 2 - 0.5
	local cf = CFrame.lookAt(Vector3.new(hall - 0.2, 4.2, 22), Vector3.new(0, 4.2, 22))
	local face, gui = board(cf, parent, Color3.fromRGB(206, 196, 240))
	text(gui, Story.modsTitle, UDim2.fromScale(0.05, 0.05), UDim2.fromScale(0.9, 0.2), Color3.fromRGB(110, 70, 150), Theme.font.title)
	text(gui, Story.modsBody, UDim2.fromScale(0.08, 0.32), UDim2.fromScale(0.84, 0.5), INK, Theme.font.hand)
	local prompt = Instance.new("ProximityPrompt")
	prompt.ActionText = Story.modsAction
	prompt.ObjectText = Story.modsTitle
	prompt.RequiresLineOfSight = false
	prompt.MaxActivationDistance = 10
	prompt.Parent = face
	prompt.Triggered:Connect(function(player)
		Remotes.Mods:FireClient(player, Boards.mods(player))
		Remotes.OpenMods:FireClient(player)
	end)
end

function Boards.start()
	local folder = Instance.new("Folder")
	folder.Name = "Boards"
	folder.Parent = workspace
	if Places.DREAM then
		buildDream(folder)
		return
	end
	local Collection = require(ServerScriptService.Common.Collection)
	buildRecords(folder)
	buildMods(folder)
	Remotes.SetMods.OnServerEvent:Connect(function(player, ids)
		if type(ids) ~= "table" then
			return
		end
		local out = {}
		for _, id in ids do
			local m = type(id) == "string" and Catalog.modifierById[id]
			if m and Collection.has(player, "achievements", m.unlock) and not table.find(out, id) then
				table.insert(out, id)
			end
		end
		chosen[player] = out
		Remotes.Mods:FireClient(player, out)
	end)
	Players.PlayerRemoving:Connect(function(player)
		chosen[player] = nil
	end)
end

return Boards
