-- Consumibles baratos (docs/diseno-loop.md, sección 8): siempre hay algo que comprar.
--   Vela  30 s de luz donde la dejes (sirve para la Vigilia; el visitante puede pedirte la última)
--   Venda cura BANDAGE_HEAL de vida
-- Son herramientas de la mochila con su cantidad en el nombre ("Vela ×2"); al usarlas se gastan.
-- La cantidad vive en PlayerData (Consumables) y se replica como atributo Item_<id>.
local Players = game:GetService("Players")
local Debris = game:GetService("Debris")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local LowPoly = require(ReplicatedStorage.Common.LowPoly)
local ItemsLook = require(ReplicatedStorage.Shared.Appearances.Items)
local Sfx = require(ReplicatedStorage.Common.Sfx)
local PlayerData = require(script.Parent.PlayerData)

local Consumables = {}
-- (player, pos) alguien dejó una vela encendida
Consumables.CandlePlaced = Instance.new("BindableEvent")

local folder = Instance.new("Folder")
folder.Name = "Velas"
folder.Parent = workspace

local function count(player: Player, id: string): number
	local profile = PlayerData.get(player)
	return profile and profile.Consumables[id] or 0
end

-- Gasta uno. true si tenía.
function Consumables.take(player: Player, id: string): boolean
	local profile = PlayerData.get(player)
	if not profile or (profile.Consumables[id] or 0) <= 0 then
		return false
	end
	profile.Consumables[id] -= 1
	PlayerData.sync(player)
	Consumables.refresh(player)
	return true
end

-- Una vela encendida en `pos` durante CANDLE_TIME (la llama es una pirámide de neón).
function Consumables.placeCandle(pos: Vector3, seconds: number?): Model
	local model = ItemsLook.build("Vela", CFrame.new(pos), 1.6, nil)
	local flame = LowPoly.part({ Color = Color3.fromRGB(255, 190, 120), Material = Enum.Material.Neon, Parent = model }, {
		Name = "Llama",
		Size = Vector3.new(0.25, 0.45, 0.25),
		CFrame = CFrame.new(pos + Vector3.new(0, 1.4, 0)) * CFrame.Angles(0, math.rad(45), 0),
	})
	local light = Instance.new("PointLight")
	light.Color, light.Range, light.Brightness = Color3.fromRGB(255, 200, 150), 16, 1.4
	light.Parent = flame
	model.Parent = folder
	if seconds then
		Debris:AddItem(model, seconds)
	end
	return model
end

local lastUse = {} -- [Player] = os.clock(): con mando, RT y la activación de la herramienta pueden llegar juntas

local function use(player: Player, id: string)
	local now = os.clock()
	if lastUse[player] and now - lastUse[player] < 0.4 then
		return
	end
	lastUse[player] = now
	local character = player.Character
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	local root = character and character:FindFirstChild("HumanoidRootPart")
	if not humanoid or not root or humanoid.Health <= 0 then
		return
	end
	if id == "Venda" then
		if humanoid.Health >= humanoid.MaxHealth then
			Remotes.Notify:FireClient(player, Lines.items.fullHealth)
			return
		end
		if Consumables.take(player, id) then
			humanoid.Health = math.min(humanoid.MaxHealth, humanoid.Health + Config.BANDAGE_HEAL)
			Sfx.at(root, "bandage", { volume = 0.8, max = 30 })
		end
	elseif id == "Vela" then
		if Consumables.take(player, id) then
			local params = RaycastParams.new()
			params.FilterType = Enum.RaycastFilterType.Exclude
			params.FilterDescendantsInstances = { character }
			local hit = workspace:Raycast(root.Position, Vector3.new(0, -10, 0), params)
			local pos = if hit then hit.Position else root.Position - Vector3.new(0, 3, 0)
			Consumables.placeCandle(pos, Config.CANDLE_TIME)
			Sfx.at(pos, "candle", { volume = 0.8, max = 40 })
			Consumables.CandlePlaced:Fire(player, pos)
		end
	end
end

local function makeTool(id: string): Tool
	local def = Config.CONSUMABLES[id]
	local tool = Instance.new("Tool")
	tool.CanBeDropped = false
	tool.ToolTip = def.desc
	tool:SetAttribute("Consumable", id)
	if id == "Vela" then
		local handle = Instance.new("Part")
		handle.Name = "Handle"
		handle.Size = Vector3.new(0.3, 0.9, 0.3)
		handle.Transparency = 1
		handle.CanCollide = false
		handle.Parent = tool
		local look = ItemsLook.build("Vela", handle.CFrame * CFrame.new(0, -0.45, 0), 0.9, tool)
		LowPoly.attach(look, handle)
	else
		tool.RequiresHandle = false
	end
	tool.Activated:Connect(function()
		local player = Players:GetPlayerFromCharacter(tool.Parent)
		if player then
			use(player, id)
		end
	end)
	return tool
end

-- Asegura que la mochila tenga una herramienta por consumible (con su cantidad en el nombre).
function Consumables.refresh(player: Player)
	local backpack = player:FindFirstChildOfClass("Backpack")
	if not backpack then
		return
	end
	for _, id in Config.CONSUMABLE_ORDER do
		local n = count(player, id)
		local tool = nil
		for _, container in { backpack, player.Character } do
			for _, child in if container then container:GetChildren() else {} do
				if child:IsA("Tool") and child:GetAttribute("Consumable") == id then
					tool = child
				end
			end
		end
		if n <= 0 then
			if tool then
				tool:Destroy()
			end
		else
			if not tool then
				tool = makeTool(id)
				tool.Parent = backpack
			end
			tool.Name = string.format("%s ×%d", Config.CONSUMABLES[id].name, n)
		end
	end
end

function Consumables.start()
	local function hook(player: Player)
		player.CharacterAdded:Connect(function()
			task.defer(Consumables.refresh, player)
		end)
	end
	Players.PlayerAdded:Connect(hook)
	for _, player in Players:GetPlayers() do
		hook(player)
	end
	Players.PlayerRemoving:Connect(function(player)
		lastUse[player] = nil
	end)
end

return Consumables
