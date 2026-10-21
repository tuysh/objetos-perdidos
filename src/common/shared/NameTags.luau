-- Nombres de los otros jugadores sobre la cabeza (en vez de los de Roblox, que están apagados
-- con StarterPlayer.NameDisplayDistance = 0): una etiqueta de papel que solo se ve de cerca.
local Players = game:GetService("Players")

local Theme = require(script.Parent.Theme)
local Ui = require(script.Parent.Ui)

local NameTags = {}

local RANGE = 40

local function tag(player: Player, character: Model)
	local head = character:WaitForChild("Head", 10)
	if not head or not head:IsA("BasePart") then
		return
	end
	local gui = Instance.new("BillboardGui")
	gui.Name = "NameTag"
	gui.Size = UDim2.fromOffset(150, 26)
	gui.StudsOffsetWorldSpace = Vector3.new(0, head.Size.Y / 2 + 1.4, 0)
	gui.MaxDistance = RANGE
	gui.LightInfluence = 0
	gui.ResetOnSpawn = false
	local label = Ui.label({
		Text = player.DisplayName,
		Size = UDim2.fromScale(1, 1),
		BackgroundTransparency = 0.1,
		BackgroundColor3 = Theme.color.paper,
		FontFace = Theme.font.title,
		TextColor3 = Theme.color.ink,
	}, gui)
	Ui.new("UICorner", { CornerRadius = UDim.new(1, 0) }, label)
	Ui.new("UIStroke", { Color = Theme.color.ink, Thickness = 1.5, ApplyStrokeMode = Enum.ApplyStrokeMode.Border }, label)
	Ui.new("UIPadding", { PaddingLeft = UDim.new(0, 10), PaddingRight = UDim.new(0, 10), PaddingTop = UDim.new(0, 2), PaddingBottom = UDim.new(0, 2) }, label)
	gui.Adornee = head
	gui.Parent = Players.LocalPlayer:FindFirstChildOfClass("PlayerGui")
	character.Destroying:Once(function()
		gui:Destroy()
	end)
	head.AncestryChanged:Connect(function()
		if not head:IsDescendantOf(workspace) then
			gui:Destroy()
		end
	end)
end

local function watch(player: Player)
	if player == Players.LocalPlayer then
		return
	end
	player.CharacterAdded:Connect(function(character)
		tag(player, character)
	end)
	if player.Character then
		task.spawn(tag, player, player.Character)
	end
end

function NameTags.start()
	Players.PlayerAdded:Connect(watch)
	for _, player in Players:GetPlayers() do
		watch(player)
	end
end

return NameTags
