-- Casa del lobby: un pasillo largo con dos cuartos a cada lado. Cada cuarto tiene tantas
-- camas como jugadores caben en su grupo (Config.BEDROOMS). No tiene lógica de juego:
-- la cola usa Room.bedrooms para saber quién está en cada cuarto. Los modelos (camas,
-- ventanas, la decoración de cada cuarto) están en shared/Appearances.
--
-- Vista desde arriba (Z hacia abajo):
--   ┌──────┬────┬──────┐ z = -30  (cartel de bienvenida al fondo del pasillo)
--   │  1   │    │  2   │
--   ├──────┤    ├──────┤ z = 0
--   │  4   │    │  6   │
--   └──────┴────┴──────┘ z = 30   (spawn y la falsa salida)
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage.Shared.Config)
local Story = require(ReplicatedStorage.Shared.Story)
local Furniture = require(ReplicatedStorage.Shared.Appearances.Furniture)
local Themes = require(ReplicatedStorage.Shared.Appearances.Themes)

local Room = {}

export type Bedroom = { size: number, countdown: number, zone: BasePart }
Room.bedrooms = {} :: { Bedroom } -- se llena en start

local WALLPAPER = Color3.fromRGB(226, 210, 140)
local CEILING = Color3.fromRGB(236, 230, 205)
local TRIM = Color3.fromRGB(250, 244, 236)
local LIGHT = Color3.fromRGB(255, 246, 214)
local WOOD = Color3.fromRGB(176, 136, 104)
local DOORWAY = Color3.fromRGB(12, 10, 8)

local DOOR_WIDTH = 6
local DOOR_HEIGHT = 9
local WALL = 1 -- grosor de las paredes
local FLOOR_Y = 0.1 -- altura de la alfombra

local folder: Folder

local function part(props: { [string]: any }): Part
	local p = Instance.new("Part")
	p.Anchored = true
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.Material = Enum.Material.SmoothPlastic
	for key, value in props do
		p[key] = value
	end
	p.Parent = props.Parent or folder
	return p
end

-- Caja entre dos esquinas opuestas (en cualquier orden).
local function box(name: string, a: Vector3, b: Vector3, color: Color3, material: Enum.Material?): Part
	return part({ Name = name, Size = (b - a):Abs(), Position = (a + b) / 2, Color = color, Material = material })
end

local function ceilingLight(position: Vector3, size: Vector3, color: Color3, range: number)
	local panel = part({ Name = "Light", Size = size, Position = position, Color = color, Material = Enum.Material.Neon })
	local light = Instance.new("SurfaceLight")
	light.Face = Enum.NormalId.Bottom
	light.Range = range
	light.Brightness = 1.2
	light.Color = color
	light.Parent = panel
end

-- Suelo, techo, paredes exteriores y las dos paredes del pasillo (con un hueco por cuarto).
local function buildShell()
	local half = Config.HOUSE_SIZE / 2
	local h = Config.HOUSE_SIZE.Y
	local hall = Config.HALL_WIDTH / 2

	box("Floor", Vector3.new(-half.X - WALL, -1, -half.Z - WALL), Vector3.new(half.X + WALL, 0, half.Z + WALL), WOOD, Enum.Material.WoodPlanks)
	box("Ceiling", Vector3.new(-half.X - WALL, h, -half.Z - WALL), Vector3.new(half.X + WALL, h + 1, half.Z + WALL), CEILING)

	for _, sx in { -1, 1 } do
		box("Wall", Vector3.new(sx * half.X, 0, -half.Z - WALL), Vector3.new(sx * (half.X + WALL), h, half.Z + WALL), WALLPAPER, Enum.Material.Fabric)
		-- Entre los dos cuartos de este lado
		box("Wall", Vector3.new(sx * hall, 0, -WALL / 2), Vector3.new(sx * half.X, h, WALL / 2), WALLPAPER, Enum.Material.Fabric)
	end
	for _, sz in { -1, 1 } do
		box("Wall", Vector3.new(-half.X, 0, sz * half.Z), Vector3.new(half.X, h, sz * (half.Z + WALL)), WALLPAPER, Enum.Material.Fabric)
	end

	-- Paredes del pasillo: tramos entre las puertas (centradas en z = ±half.Z/2) y dinteles encima.
	local doorZ = half.Z / 2
	local d = DOOR_WIDTH / 2
	local spans = { { -half.Z, -doorZ - d }, { -doorZ + d, doorZ - d }, { doorZ + d, half.Z } }
	for _, sx in { -1, 1 } do
		local x0, x1 = sx * (hall - WALL / 2), sx * (hall + WALL / 2)
		for _, span in spans do
			box("HallWall", Vector3.new(x0, 0, span[1]), Vector3.new(x1, h, span[2]), WALLPAPER, Enum.Material.Fabric)
		end
		for _, sz in { -1, 1 } do
			local z = sz * doorZ
			box("Lintel", Vector3.new(x0, DOOR_HEIGHT, z - d), Vector3.new(x1, h, z + d), WALLPAPER, Enum.Material.Fabric)
			-- Marco blanco de la puerta
			for _, dz in { -d, d } do
				box("DoorFrame", Vector3.new(x0 - sx * 0.2, 0, z + dz - 0.3), Vector3.new(x1 + sx * 0.2, DOOR_HEIGHT, z + dz + 0.3), TRIM, Enum.Material.Wood)
			end
			box("DoorFrame", Vector3.new(x0 - sx * 0.2, DOOR_HEIGHT, z - d - 0.3), Vector3.new(x1 + sx * 0.2, DOOR_HEIGHT + 0.6, z + d + 0.3), TRIM, Enum.Material.Wood)
		end
		-- Cuadros vacíos entre las puertas: marcos sin foto
		box("PictureFrame", Vector3.new(x0 - sx * 0.15, 4.5, -2.5), Vector3.new(x0, 8, 2.5), TRIM, Enum.Material.Wood)
		box("Picture", Vector3.new(x0 - sx * 0.2, 5, -2), Vector3.new(x0 - sx * 0.15, 7.5, 2), Color3.fromRGB(250, 250, 250))
	end

	for z = -half.Z + 6, half.Z - 6, 12 do
		ceilingLight(Vector3.new(0, h - 0.1, z), Vector3.new(2, 0.2, 6), LIGHT, 18)
	end
end

-- Cartel de bienvenida al fondo del pasillo y una "salida" oscura detrás del spawn.
local function buildHallEnds()
	local half = Config.HOUSE_SIZE / 2

	local board = part({
		Name = "Welcome",
		Size = Vector3.new(12, 6, 0.3),
		Position = Vector3.new(0, 6, -half.Z + 0.2),
		Color = Color3.fromRGB(240, 236, 220),
	})
	Furniture.sign(board, Enum.NormalId.Back, Story.welcomeTitle .. "\n\n" .. Story.welcomeBody, 22, Color3.fromRGB(40, 34, 28))

	local wallZ = half.Z
	part({ Name = "Doorway", Size = Vector3.new(DOOR_WIDTH, DOOR_HEIGHT, 0.4), Position = Vector3.new(0, DOOR_HEIGHT / 2, wallZ - 0.3), Color = DOORWAY })
	for _, dx in { -1, 1 } do
		part({ Name = "DoorFrame", Size = Vector3.new(0.8, DOOR_HEIGHT + 0.8, 0.8), Position = Vector3.new(dx * (DOOR_WIDTH / 2 + 0.4), (DOOR_HEIGHT + 0.8) / 2, wallZ - 0.5), Color = TRIM, Material = Enum.Material.Wood })
	end
	part({ Name = "DoorFrame", Size = Vector3.new(DOOR_WIDTH + 1.6, 0.8, 0.8), Position = Vector3.new(0, DOOR_HEIGHT + 0.4, wallZ - 0.5), Color = TRIM, Material = Enum.Material.Wood })
	local exitSign = part({ Name = "ExitSign", Size = Vector3.new(5, 1.4, 0.2), Position = Vector3.new(0, DOOR_HEIGHT + 1.6, wallZ - 0.6), Color = Color3.fromRGB(20, 60, 30), Material = Enum.Material.Neon })
	Furniture.sign(exitSign, Enum.NormalId.Front, Story.hallSign .. "\n" .. Story.hallSignSmall, 22, Color3.fromRGB(190, 255, 200))
end

-- Cuarto: alfombra y papel tapiz de su color, camas, ventana, la decoración de su tema,
-- cartel sobre la puerta y la zona invisible que usa la cola.
local function buildBedroom(def): Bedroom
	local half = Config.HOUSE_SIZE / 2
	local h = Config.HOUSE_SIZE.Y
	local hall = Config.HALL_WIDTH / 2
	local sx, sz = def.side, def.row
	local inner = hall + WALL / 2 -- borde del cuarto junto al pasillo
	local centerX = sx * (inner + half.X) / 2
	local centerZ = sz * (WALL / 2 + half.Z) / 2
	local roomFolder = Instance.new("Folder")
	roomFolder.Name = "Bedroom" .. def.size
	roomFolder.Parent = folder

	local function add(p: Instance)
		p.Parent = roomFolder
		return p
	end

	add(box("Carpet", Vector3.new(sx * inner, 0, sz * WALL / 2), Vector3.new(sx * half.X, FLOOR_Y, sz * half.Z), def.color:Lerp(Color3.new(0, 0, 0), 0.12), Enum.Material.Carpet))
	-- Papel tapiz de color en las dos paredes exteriores
	add(box("Wallpaper", Vector3.new(sx * (half.X - 0.1), 0, sz * WALL / 2), Vector3.new(sx * half.X, h, sz * half.Z), def.color, Enum.Material.Fabric))
	add(box("Wallpaper", Vector3.new(sx * inner, 0, sz * (half.Z - 0.1)), Vector3.new(sx * half.X, h, sz * half.Z), def.color, Enum.Material.Fabric))

	-- Coordenadas del cuarto para los modelos (ver Appearances/Themes.luau):
	-- u hacia la pared de las camas, v hacia la ventana, y sobre la alfombra.
	local function at(u: number, y: number, v: number): Vector3
		return Vector3.new(centerX + sx * u, FLOOR_Y + y, centerZ + sz * v)
	end
	local ctx: Themes.RoomContext = {
		parent = roomFolder,
		color = def.color,
		half = Vector2.new((half.X - inner) / 2, (half.Z - WALL / 2) / 2),
		height = h - FLOOR_Y,
		beds = {},
		at = at,
		facing = function(u, y, v, du, dv)
			return CFrame.lookAt(at(u, y, v), at(u + du, y, v + dv))
		end,
		window = nil :: any, -- se pone abajo
	}

	-- Ventana en la pared del fondo: siempre de día, aunque afuera no hay nada
	ctx.window = Furniture.window(ctx.facing(0, 6.4, ctx.half.Y - 0.1, 0, -1), Vector2.new(6, 4), def.color:Lerp(Color3.new(1, 1, 1), 0.5), roomFolder)

	-- Camas en fila a lo largo de la pared exterior: una por jugador
	local spacing = math.min(8, 27 / def.size)
	for i = 1, def.size do
		local v = (i - (def.size + 1) / 2) * spacing
		local cf = ctx.facing(ctx.half.X - 0.15, 0, v, -1, 0)
		Furniture.bed(cf, def.color:Lerp(Color3.new(1, 1, 1), 0.2), roomFolder)
		table.insert(ctx.beds, cf)
	end

	local decorate = Themes[def.theme]
	if decorate then
		decorate(ctx)
	elseif def.theme then
		warn("[Room] tema desconocido:", def.theme)
	end

	ceilingLight(Vector3.new(centerX, h - 0.1, centerZ), Vector3.new(4, 0.2, 4), LIGHT:Lerp(def.color, 0.35), 22)

	-- Cartel sobre la puerta, del lado del pasillo
	local doorSign = add(part({
		Name = "RoomSign",
		Size = Vector3.new(0.2, 2.2, 4.4),
		Position = Vector3.new(sx * (hall - WALL / 2 - 0.1), (DOOR_HEIGHT + h) / 2 + 0.3, sz * half.Z / 2),
		Color = def.color,
	}))
	Furniture.sign(doorSign, if sx > 0 then Enum.NormalId.Left else Enum.NormalId.Right, Story.roomSigns[def.size] or tostring(def.size), 30, Color3.fromRGB(50, 40, 50))

	local zone = add(part({
		Name = "QueueZone",
		Size = Vector3.new(half.X - inner, h, half.Z - WALL / 2),
		Position = Vector3.new(centerX, h / 2, centerZ),
		Transparency = 1,
		CanCollide = false,
		CanQuery = false,
		CanTouch = false,
	}))

	return { size = def.size, countdown = def.countdown, zone = zone }
end

local function buildSpawn()
	local spawn = Instance.new("SpawnLocation")
	spawn.Name = "Spawn"
	spawn.Anchored = true
	spawn.Neutral = true
	spawn.Size = Vector3.new(8, 0.2, 8)
	spawn.Position = Vector3.new(0, 0.1, Config.HOUSE_SIZE.Z / 2 - 10)
	spawn.Transparency = 1
	spawn.CanCollide = false
	spawn.Duration = 0 -- sin campo de fuerza
	spawn.Parent = folder
end

function Room.start()
	folder = Instance.new("Folder")
	folder.Name = "LobbyHouse"
	folder.Parent = workspace

	buildShell()
	Themes.hall({ parent = folder, halfWidth = Config.HALL_WIDTH / 2, halfLength = Config.HOUSE_SIZE.Z / 2, wallX = Config.HALL_WIDTH / 2 - WALL / 2 })
	buildHallEnds()
	buildSpawn()
	for _, def in Config.BEDROOMS do
		table.insert(Room.bedrooms, buildBedroom(def))
	end
end

return Room
