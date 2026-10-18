-- Construye el refugio: suelo, muro bajo con entradas, spawn, tienda, tablero de mapa y contenedor de venta.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local PlayerData = require(script.Parent.PlayerData)
local Shop = require(script.Parent.Shop)

local World = {}

local WALL_SEGMENTS = 32
local WALL_HEIGHT = 3
local GAP_EVERY = 8 -- un hueco cada N segmentos (4 entradas)

local folder

local function part(props)
	local p = Instance.new("Part")
	p.Anchored = true
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	for k, v in props do
		p[k] = v
	end
	p.Parent = folder
	return p
end

local function label(target, text, color)
	local gui = Instance.new("BillboardGui")
	gui.Size = UDim2.fromOffset(160, 40)
	gui.StudsOffset = Vector3.new(0, target.Size.Y / 2 + 2, 0)
	gui.AlwaysOnTop = true
	gui.MaxDistance = 80
	local text_ = Instance.new("TextLabel")
	text_.Size = UDim2.fromScale(1, 1)
	text_.BackgroundTransparency = 1
	text_.Text = text
	text_.TextColor3 = color
	text_.TextStrokeTransparency = 0
	text_.TextScaled = true
	text_.Font = Enum.Font.GothamBold
	text_.Parent = gui
	gui.Parent = target
end

local function prompt(target, action, onTriggered)
	local pp = Instance.new("ProximityPrompt")
	pp.ActionText = action
	pp.ObjectText = ""
	pp.HoldDuration = 0
	pp.MaxActivationDistance = 10
	pp.RequiresLineOfSight = false
	pp.Triggered:Connect(onTriggered)
	pp.Parent = target
end

function World.start()
	folder = Instance.new("Folder")
	folder.Name = "Refuge"
	folder.Parent = workspace

	local c = Config.REFUGE_CENTER
	local r = Config.REFUGE_RADIUS

	-- Suelo: cilindro plano apenas sobre el terreno (Y = 0)
	part({
		Name = "Floor",
		Shape = Enum.PartType.Cylinder,
		Size = Vector3.new(0.4, r * 2, r * 2),
		CFrame = CFrame.new(c.X, 0.2, c.Z) * CFrame.Angles(0, 0, math.pi / 2),
		Color = Color3.fromRGB(214, 200, 170),
		Material = Enum.Material.WoodPlanks,
	})

	-- Muro bajo en anillo con huecos
	local segLen = 2 * math.pi * r / WALL_SEGMENTS + 0.5
	for i = 0, WALL_SEGMENTS - 1 do
		if i % GAP_EVERY ~= 0 then
			local a = (i + 0.5) / WALL_SEGMENTS * 2 * math.pi
			local pos = Vector3.new(c.X + math.cos(a) * r, WALL_HEIGHT / 2, c.Z + math.sin(a) * r)
			part({
				Name = "Wall",
				Size = Vector3.new(1, WALL_HEIGHT, segLen),
				CFrame = CFrame.lookAt(pos, Vector3.new(c.X, pos.Y, c.Z)) * CFrame.Angles(0, math.pi / 2, 0),
				Color = Color3.fromRGB(120, 95, 70),
				Material = Enum.Material.Wood,
			})
		end
	end

	local spawn = Instance.new("SpawnLocation")
	spawn.Name = "Spawn"
	spawn.Anchored = true
	spawn.Neutral = true
	spawn.Duration = 0
	spawn.Size = Vector3.new(8, 1, 8)
	spawn.CFrame = CFrame.new(c.X, 0.5, c.Z + 8)
	spawn.Color = Color3.fromRGB(240, 230, 200)
	spawn.Parent = folder

	local shop = part({
		Name = "Shop",
		Size = Vector3.new(10, 4, 3),
		CFrame = CFrame.new(c.X, 2, c.Z - 18),
		Color = Color3.fromRGB(70, 140, 80),
	})
	label(shop, "Tienda", Color3.fromRGB(150, 255, 150))
	prompt(shop, "Tienda", function(player)
		Remotes.OpenShop:FireClient(player)
	end)

	local board = part({
		Name = "MapBoard",
		Size = Vector3.new(1, 7, 10),
		CFrame = CFrame.new(c.X - 18, 3.5, c.Z),
		Color = Color3.fromRGB(60, 90, 150),
	})
	label(board, "Mapa", Color3.fromRGB(160, 200, 255))
	prompt(board, "Mapa", function(player)
		local profile = PlayerData.get(player)
		Remotes.OpenMap:FireClient(player)
		Remotes.Markers:FireClient(player, profile and profile.Markers or {})
	end)

	local bin = part({
		Name = "SellBin",
		Size = Vector3.new(4, 3, 4),
		CFrame = CFrame.new(c.X + 18, 1.5, c.Z),
		Color = Color3.fromRGB(200, 160, 40),
	})
	label(bin, "Vender", Color3.fromRGB(255, 220, 100))
	prompt(bin, "Vender", function(player)
		Shop.sell(player)
	end)
end

return World
