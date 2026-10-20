-- Sala de espera del lobby: construye la geometría (paredes, luces, cartel y puerta).
-- No tiene lógica de juego; la cola usa Room.queueZone para saber quién está frente a la puerta.
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage.Shared.Config)
local Story = require(ReplicatedStorage.Shared.Story)

local Room = {}

-- Zona invisible frente a la puerta (se asigna en start)
Room.queueZone = nil :: BasePart?

local WALLPAPER = Color3.fromRGB(214, 197, 120)
local CARPET = Color3.fromRGB(176, 158, 104)
local CEILING = Color3.fromRGB(230, 224, 196)
local LIGHT = Color3.fromRGB(255, 246, 214)
local DOORWAY = Color3.fromRGB(12, 10, 8)

local folder: Folder

local function part(props: { [string]: any }): Part
	local p = Instance.new("Part")
	p.Anchored = true
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	for key, value in props do
		p[key] = value
	end
	p.Parent = props.Parent or folder
	return p
end

-- Texto sobre una cara de una Part (carteles).
local function sign(target: BasePart, face: Enum.NormalId, text: string, textSize: number, color: Color3)
	local gui = Instance.new("SurfaceGui")
	gui.Face = face
	gui.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
	gui.PixelsPerStud = 40
	gui.LightInfluence = 0.3
	gui.Parent = target

	local label = Instance.new("TextLabel")
	label.Size = UDim2.fromScale(1, 1)
	label.BackgroundTransparency = 1
	label.Text = text
	label.TextColor3 = color
	label.TextSize = textSize
	label.TextWrapped = true
	label.Font = Enum.Font.SpecialElite
	label.Parent = gui
end

local function buildShell()
	local size = Config.ROOM_SIZE
	local half = size / 2
	local wall = 1

	part({ Name = "Floor", Size = Vector3.new(size.X, 1, size.Z), Position = Vector3.new(0, -0.5, 0), Color = CARPET, Material = Enum.Material.Carpet })
	part({ Name = "Ceiling", Size = Vector3.new(size.X, 1, size.Z), Position = Vector3.new(0, size.Y + 0.5, 0), Color = CEILING })

	for _, side in { Vector3.xAxis, -Vector3.xAxis, Vector3.zAxis, -Vector3.zAxis } do
		local alongX = side.Z ~= 0
		part({
			Name = "Wall",
			Size = if alongX then Vector3.new(size.X, size.Y, wall) else Vector3.new(wall, size.Y, size.Z),
			Position = Vector3.new(side.X * (half.X + wall / 2), half.Y, side.Z * (half.Z + wall / 2)),
			Color = WALLPAPER,
			Material = Enum.Material.Fabric,
		})
	end
end

-- Paneles fluorescentes en una cuadrícula en el techo.
local function buildLights()
	local size = Config.ROOM_SIZE
	for x = -1, 1 do
		for z = -1, 1 do
			local panel = part({
				Name = "Light",
				Size = Vector3.new(6, 0.2, 2),
				Position = Vector3.new(x * size.X / 3, size.Y - 0.1, z * size.Z / 3),
				Color = LIGHT,
				Material = Enum.Material.Neon,
			})
			local light = Instance.new("SurfaceLight")
			light.Face = Enum.NormalId.Bottom
			light.Range = 18
			light.Brightness = 1.2
			light.Color = LIGHT
			light.Parent = panel
		end
	end
end

-- Cartel de bienvenida en la pared opuesta a la puerta.
local function buildWelcome()
	local half = Config.ROOM_SIZE / 2
	local board = part({
		Name = "Welcome",
		Size = Vector3.new(16, 7, 0.3),
		Position = Vector3.new(0, 5.5, half.Z - 0.2),
		Color = Color3.fromRGB(240, 236, 220),
	})
	sign(board, Enum.NormalId.Front, Story.welcomeTitle .. "\n\n" .. Story.welcomeBody, 26, Color3.fromRGB(40, 34, 28))
end

-- Puerta oscura en la pared del fondo, con una alfombra que marca la zona de la cola.
local function buildDoor(): BasePart
	local pos = Config.DOOR_POSITION
	local half = Config.ROOM_SIZE / 2
	local wallZ = -half.Z

	part({ Name = "Doorway", Size = Vector3.new(6, 9, 0.4), Position = Vector3.new(pos.X, 4.5, wallZ + 0.3), Color = DOORWAY, Material = Enum.Material.SmoothPlastic })
	for _, dx in { -3.4, 3.4 } do
		part({ Name = "DoorFrame", Size = Vector3.new(0.8, 9.8, 0.8), Position = Vector3.new(pos.X + dx, 4.9, wallZ + 0.5), Color = Color3.fromRGB(90, 70, 50), Material = Enum.Material.Wood })
	end
	part({ Name = "DoorFrame", Size = Vector3.new(7.6, 0.8, 0.8), Position = Vector3.new(pos.X, 9.8, wallZ + 0.5), Color = Color3.fromRGB(90, 70, 50), Material = Enum.Material.Wood })

	local exitSign = part({ Name = "ExitSign", Size = Vector3.new(5, 1.4, 0.2), Position = Vector3.new(pos.X, 10.9, wallZ + 0.6), Color = Color3.fromRGB(20, 60, 30), Material = Enum.Material.Neon })
	sign(exitSign, Enum.NormalId.Back, Story.doorSign .. "\n" .. Story.doorSignSmall, 22, Color3.fromRGB(190, 255, 200))

	local zoneSize = Config.QUEUE_ZONE_SIZE
	part({ Name = "DoorMat", Size = Vector3.new(zoneSize.X, 0.1, zoneSize.Z), Position = Vector3.new(pos.X, 0.05, pos.Z), Color = Color3.fromRGB(120, 30, 30), Material = Enum.Material.Carpet, CanCollide = false })

	return part({
		Name = "QueueZone",
		Size = zoneSize,
		Position = pos + Vector3.new(0, zoneSize.Y / 2, 0),
		Transparency = 1,
		CanCollide = false,
		CanQuery = false,
		CanTouch = false,
	})
end

local function buildSpawn()
	local spawn = Instance.new("SpawnLocation")
	spawn.Name = "Spawn"
	spawn.Anchored = true
	spawn.Neutral = true
	spawn.Size = Vector3.new(8, 0.2, 8)
	spawn.Position = Vector3.new(0, 0.1, Config.ROOM_SIZE.Z / 4)
	spawn.Transparency = 1
	spawn.CanCollide = false
	spawn.Duration = 0 -- sin campo de fuerza
	spawn.Parent = folder
end

function Room.start()
	folder = Instance.new("Folder")
	folder.Name = "LobbyRoom"
	folder.Parent = workspace

	buildShell()
	buildLights()
	buildWelcome()
	buildSpawn()
	Room.queueZone = buildDoor()
end

return Room
