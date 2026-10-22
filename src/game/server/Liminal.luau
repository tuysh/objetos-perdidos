-- Ambiente liminal: atmósfera, tinte y props vacíos y raros esparcidos por el mapa.
-- Las puertas del campo llevan de una a otra. Con un evento del mazo, UNA puerta es especial
-- (Liminal.setSpecialDoor): "pocket" = la Habitación amarilla (Nivel 0, botín y tiempo ×1.5) o
-- "hallway" = el Pasillo (puertas 204, botín, algo que corre y la Estampilla al final).
local Lighting = game:GetService("Lighting")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerScriptService = game:GetService("ServerScriptService")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Collection = require(ServerScriptService.Common.Collection)
local WorldCopy = require(ReplicatedStorage.Shared.Story.WorldCopy)
local LowPoly = require(ReplicatedStorage.Common.LowPoly)
local Sfx = require(ReplicatedStorage.Common.Sfx)
local Theme = require(ReplicatedStorage.Common.Theme)
local TerrainGen = require(script.Parent.TerrainGen)
local PlayerData = require(script.Parent.PlayerData)
local DayNight = require(script.Parent.DayNight)
local Run = require(script.Parent.Run)
local ItemsLook = require(ReplicatedStorage.Shared.Appearances.Items)
local MapIcons = require(ReplicatedStorage.Shared.MapIcons)

local Liminal = {}
local function half()
	return Config.MAP_SIZE / 2 - Config.MAP_MARGIN
end

local PROP_COUNT = math.round(30 * 2.2) -- mapa más grande
local WALL = Color3.fromRGB(226, 214, 140)
local BASE = Color3.fromRGB(120, 105, 60)
local DOOR = Color3.fromRGB(150, 120, 80)

local folder = Instance.new("Folder")
folder.Name = "Liminal"
folder.Parent = workspace
local lamps = {} -- { light = SurfaceLight, panel = Part }
local tvs = {} -- Frames de estática
local doors = {} -- { cf = CFrame, part = Part } puertas del mapa
local pools = {} -- CFrame de cada piscina (Piscina llena)
local special = nil -- { kind = "pocket"|"hallway", door, color, glow }
local stampTaken = false -- la Estampilla sale una vez por partida
local hallDoors = {} -- puertas falsas del Pasillo: { part, kind = nil|"loot"|"run" }
local POCKET = CFrame.new(3000, -200, 3000)
-- El Pasillo: dimensión de las puertas (misión del Cartero). Constantes disponibles antes de start().
local HALL = CFrame.new(-3000, -200, 3000) * CFrame.Angles(-0.02, 0, 0) -- el suelo baja suave
local HALL_LEN = 300
Liminal.HALLWAY_SPAWN = (HALL * CFrame.new(0, 3, -6)).Position
Liminal.HALLWAY_ITEM_POS = (HALL * CFrame.new(0, 1.35, -HALL_LEN - 7)).Position -- sobre el pedestal (tope en 1.2)
local pickups = {}
local pocketDoorUsed = {} -- debounce por jugador
local SIGNS = WorldCopy.signs
local LINES = WorldCopy.doorEntry

-- Crea una parte anclada relativa a `cf` (offset local).
local function part(parent: Instance, cf: CFrame, off: Vector3, size: Vector3, color: Color3, collide: boolean?, material: Enum.Material?): Part
	local p = Instance.new("Part")
	p.Anchored = true
	p.CanCollide = collide ~= false
	p.Size = size
	p.Color = color
	p.Material = material or Enum.Material.SmoothPlastic
	p.CFrame = cf * CFrame.new(off)
	p.Parent = parent
	return p
end

-- Caja biselada (low-poly) relativa a `cf`, sólida como las demás partes del campo.
-- Devuelve su caja ancha (para SurfaceGuis y prompts).
local function bevel(parent: Instance, cf: CFrame, off: Vector3, size: Vector3, b: number, color: Color3, material: Enum.Material?): Part
	return LowPoly.bevelBox(cf * CFrame.new(off), size, b, { Color = color, Material = material or Enum.Material.SmoothPlastic, CanCollide = true, Parent = parent })
end

local function frame(m: Model, cf: CFrame, w: number, h: number)
	part(m, cf, Vector3.new(-w / 2, h / 2, 0), Vector3.new(0.5, h, 0.6), WALL)
	part(m, cf, Vector3.new(w / 2, h / 2, 0), Vector3.new(0.5, h, 0.6), WALL)
	part(m, cf, Vector3.new(0, h + 0.25, 0), Vector3.new(w + 1, 0.5, 0.6), WALL)
end

local function emptyDoor(m: Model, cf: CFrame)
	frame(m, cf, 4, 7)
end

local function wallFragment(m: Model, cf: CFrame)
	local w = math.random(8, 16)
	part(m, cf, Vector3.new(0, 4, 0), Vector3.new(w, 8, 0.6), WALL)
	part(m, cf, Vector3.new(0, 0.5, -0.05), Vector3.new(w, 1, 0.7), BASE)
end

local function carpet(m: Model, cf: CFrame)
	part(m, cf, Vector3.new(0, 0.1, 0), Vector3.new(math.random(10, 18), 0.2, math.random(10, 18)), Color3.fromRGB(190, 170, 125), false, Enum.Material.Fabric)
end

local function lamp(m: Model, cf: CFrame)
	local pole = Color3.fromRGB(90, 90, 90)
	part(m, cf, Vector3.new(-2, 4, 0), Vector3.new(0.3, 8, 0.3), pole)
	part(m, cf, Vector3.new(2, 4, 0), Vector3.new(0.3, 8, 0.3), pole)
	local panel = part(m, cf, Vector3.new(0, 8.2, 0), Vector3.new(5, 0.3, 2), Color3.fromRGB(255, 250, 200), true, Enum.Material.Neon)
	local light = Instance.new("SurfaceLight")
	light.Face = Enum.NormalId.Bottom
	light.Range = 22
	light.Brightness = 2
	light.Color = Color3.fromRGB(255, 245, 190)
	light.Parent = panel
	table.insert(lamps, { light = light, panel = panel })
end

local function chair(m: Model, cf: CFrame)
	local c = Color3.fromRGB(200, 200, 195)
	bevel(m, cf, Vector3.new(0, 1.6, 0), Vector3.new(2, 0.3, 2), 0.1, c)
	bevel(m, cf, Vector3.new(0, 3, -0.85), Vector3.new(2, 2.6, 0.3), 0.6, c)
	for _, sx in { -0.8, 0.8 } do
		for _, sz in { -0.8, 0.8 } do
			part(m, cf, Vector3.new(sx, 0.75, sz), Vector3.new(0.2, 1.5, 0.2), c)
		end
	end
end

local function exitDoor(m: Model, cf: CFrame)
	frame(m, cf, 4, 7)
	part(m, cf, Vector3.new(0, 3.5, 0), Vector3.new(4, 7, 0.3), DOOR)
	LowPoly.blob(cf * CFrame.new(1.4, 3.4, -0.3), Vector3.one * 0.35, { Color = Color3.fromRGB(230, 200, 90), Material = Enum.Material.Metal, Parent = m }, { detail = "octa" })
	local sign = part(m, cf, Vector3.new(0, 7.9, -0.2), Vector3.new(1.6, 0.6, 0.2), Color3.fromRGB(10, 40, 10))
	local gui = Instance.new("SurfaceGui")
	gui.Face = Enum.NormalId.Back
	gui.Parent = sign
	local label = Instance.new("TextLabel")
	label.Size = UDim2.fromScale(1, 1)
	label.BackgroundTransparency = 1
	label.Text = WorldCopy.exitSign
	label.TextColor3 = Color3.fromRGB(60, 255, 90)
	label.TextScaled = true
	label.FontFace = Theme.font.pixel
	label.Parent = gui
end

local function label(parent: Instance, face: Enum.NormalId, text: string, color: Color3, bg: Color3?, ppu: number?)
	local gui = Instance.new("SurfaceGui")
	gui.Face = face
	gui.PixelsPerStud = ppu or 40
	gui.Parent = parent
	local l = Instance.new("TextLabel")
	l.Size = UDim2.fromScale(1, 1)
	l.BackgroundTransparency = bg and 0 or 1
	l.BackgroundColor3 = bg or color
	l.Text = text
	l.TextColor3 = color
	l.TextScaled = true
	l.FontFace = Theme.font.type -- letreros liminales: máquina de escribir
	l.Parent = gui
	return l
end

local function prompt(p: Part, text: string, hold: number, cb: (Player) -> ())
	local pp = Instance.new("ProximityPrompt")
	pp.ActionText = text
	pp.ObjectText = ""
	pp.KeyboardKeyCode = Enum.KeyCode.E
	pp.HoldDuration = hold
	pp.MaxActivationDistance = 8
	pp.Parent = p
	pp.Triggered:Connect(cb)
end

local function teleport(player: Player, cf: CFrame)
	local char = player.Character
	if char then
		char:PivotTo(cf)
	end
end

local PASTEL = { Color3.fromRGB(255, 220, 235), Color3.fromRGB(225, 215, 255), Color3.fromRGB(215, 245, 235), Color3.fromRGB(255, 245, 220) }

local function stairs(m: Model, cf: CFrame)
	local c = PASTEL[math.random(#PASTEL)]
	for i = 1, math.random(8, 12) do
		part(m, cf, Vector3.new(0, i * 0.5 - 0.25, -i * 1.2), Vector3.new(5, i * 0.5, 1.2), c)
	end
end

-- Cartel con texto por las dos caras, sujeto por dos postes a los lados
-- (un poste central lo atravesaría y taparía el texto).
local function sign(m: Model, cf: CFrame)
	local boardSize = Vector3.new(7, 3, 0.3)
	local postX = boardSize.X / 2 + 0.2
	for _, side in { -1, 1 } do
		LowPoly.frustum(cf * CFrame.new(side * postX, 4.25, 0) * CFrame.Angles(0, math.rad(45), 0), 4, 0.28, 0.22, 8.5, { Color = Color3.fromRGB(150, 150, 150), Material = Enum.Material.Metal, CanCollide = true, Parent = m }, true)
	end
	local board = bevel(m, cf, Vector3.new(0, 7, 0), boardSize, 0.3, Color3.fromRGB(245, 245, 235))
	local t = SIGNS[math.random(#SIGNS)]
	label(board, Enum.NormalId.Front, t, Color3.fromRGB(20, 20, 20))
	label(board, Enum.NormalId.Back, t, Color3.fromRGB(20, 20, 20))
end

local function pool(m: Model, cf: CFrame)
	table.insert(pools, cf)
	local tile = Color3.fromRGB(245, 248, 250)
	part(m, cf, Vector3.new(0, 0.25, 0), Vector3.new(14, 0.5, 10), tile)
	for _, s in { { 0, -5.5, 15, 1 }, { 0, 5.5, 15, 1 } } do
		part(m, cf, Vector3.new(s[1], 0.75, s[2]), Vector3.new(s[3], 1.5, s[4]), tile)
	end
	for _, sx in { -7.25, 7.25 } do
		part(m, cf, Vector3.new(sx, 0.75, 0), Vector3.new(1.5, 1.5, 10), tile)
	end
	local w = part(m, cf, Vector3.new(0, 0.55, 0), Vector3.new(13, 0.2, 9), Color3.fromRGB(170, 225, 245), false, Enum.Material.Glass)
	w.Transparency = 0.5
	part(m, cf, Vector3.new(0, 0.1, 0), Vector3.new(13, 0.2, 9), Color3.fromRGB(120, 190, 215), false)
	-- silla de salvavidas
	local c = Color3.fromRGB(235, 235, 235)
	local o = Vector3.new(11, 0, 0)
	part(m, cf, o + Vector3.new(0, 4, 0), Vector3.new(2, 0.3, 2), c)
	part(m, cf, o + Vector3.new(0, 5.5, 0.9), Vector3.new(2, 2.6, 0.3), Color3.fromRGB(255, 120, 110))
	for _, sx in { -0.8, 0.8 } do
		for _, sz in { -0.8, 0.8 } do
			part(m, cf, o + Vector3.new(sx, 2, sz), Vector3.new(0.2, 4, 0.2), c)
		end
	end
	part(m, cf, o + Vector3.new(0, 1.8, 1.4), Vector3.new(2, 0.2, 0.8), c)
end

local function tv(m: Model, cf: CFrame)
	local pink = Color3.fromRGB(255, 185, 210)
	bevel(m, cf, Vector3.new(0, 1.5, 0), Vector3.new(2, 3, 2), 0.3, Color3.fromRGB(255, 225, 235))
	local body = bevel(m, cf, Vector3.new(0, 4.1, 0), Vector3.new(3.6, 2.8, 2.6), 0.5, pink)
	for _, sx in { -1, 1 } do -- antenas de conejo
		local rod = cf * CFrame.new(sx * 0.5, 5.5, 0.4) * CFrame.Angles(0, 0, sx * math.rad(-28)) * CFrame.new(0, 0.9, 0)
		part(m, rod, Vector3.zero, Vector3.new(0.08, 1.8, 0.08), Color3.fromRGB(200, 200, 210), false, Enum.Material.Metal)
		LowPoly.blob(rod * CFrame.new(0, 0.95, 0), Vector3.one * 0.25, { Color = Color3.fromRGB(255, 120, 160), Parent = m }, { detail = "octa" })
	end
	local scr = part(m, cf, Vector3.new(0, 4.1, -1.31), Vector3.new(3, 2.2, 0.1), Color3.fromRGB(20, 20, 20))
	local gui = Instance.new("SurfaceGui")
	gui.Face = Enum.NormalId.Front
	gui.Parent = scr
	local f = Instance.new("Frame")
	f.Size = UDim2.fromScale(1, 1)
	f.BorderSizePixel = 0
	f.Parent = gui
	local t = Instance.new("TextLabel")
	t.Size = UDim2.fromScale(1, 1)
	t.BackgroundTransparency = 1
	t.Text = ""
	t.TextScaled = true
	t.FontFace = Theme.font.pixel
	t.TextColor3 = Color3.fromRGB(255, 255, 255)
	t.Parent = f
	local l = Instance.new("SurfaceLight")
	l.Face = Enum.NormalId.Front
	l.Range = 12
	l.Brightness = 1
	l.Parent = scr
	table.insert(tvs, { frame = f, text = t, light = l, body = body })
end

local function swing(m: Model, cf: CFrame)
	local c = Color3.fromRGB(235, 130, 150)
	for _, sx in { -3.5, 3.5 } do
		part(m, cf, Vector3.new(sx, 3, 1.5), Vector3.new(0.3, 6.4, 0.3), c).CFrame *= CFrame.Angles(math.rad(15), 0, 0)
		part(m, cf, Vector3.new(sx, 3, -1.5), Vector3.new(0.3, 6.4, 0.3), c).CFrame *= CFrame.Angles(math.rad(-15), 0, 0)
	end
	part(m, cf, Vector3.new(0, 6, 0), Vector3.new(7.6, 0.3, 0.3), c)
	for _, sx in { -1, 1 } do
		part(m, cf, Vector3.new(sx, 3.6, 0), Vector3.new(0.1, 5, 0.1), Color3.fromRGB(80, 80, 80), false)
		bevel(m, cf, Vector3.new(sx, 1, 0), Vector3.new(1.2, 0.2, 0.8), 0.08, Color3.fromRGB(250, 235, 150))
	end
end

local function bed(m: Model, cf: CFrame)
	bevel(m, cf, Vector3.new(0, 1, 0), Vector3.new(4, 1, 7), 0.3, Color3.fromRGB(235, 225, 210))
	bevel(m, cf, Vector3.new(0, 1.7, 0.5), Vector3.new(3.8, 0.5, 5.8), 0.2, Color3.fromRGB(250, 250, 250), Enum.Material.Fabric)
	bevel(m, cf, Vector3.new(0, 1.95, -2.5), Vector3.new(3, 0.5, 1.4), 0.2, Color3.fromRGB(255, 200, 215), Enum.Material.Fabric)
	bevel(m, cf, Vector3.new(0, 2.2, -3.7), Vector3.new(4, 3, 0.4), 0.7, Color3.fromRGB(190, 160, 130), Enum.Material.Wood)
end

local function door(m: Model, cf: CFrame)
	frame(m, cf, 4, 7)
	local d = part(m, cf, Vector3.new(0, 3.5, 0), Vector3.new(4, 7, 0.3), Color3.fromRGB(235, 200, 215))
	for _, z in { -0.18, 0.18 } do -- dos tableros en relieve por cada cara
		for _, y in { 2, 5 } do
			part(m, cf, Vector3.new(0, y, z), Vector3.new(2.8, 2.3, 0.06), Color3.fromRGB(245, 216, 228), false)
		end
	end
	LowPoly.blob(cf * CFrame.new(1.4, 3.4, -0.3), Vector3.one * 0.35, { Color = Color3.fromRGB(230, 200, 90), Material = Enum.Material.Metal, Parent = m }, { detail = "octa" })
	table.insert(doors, { cf = cf, part = d })
	local mine = #doors
	prompt(d, "Abrir", 0.4, function(player)
		if pocketDoorUsed[player] then
			return
		end
		pocketDoorUsed[player] = true
		Sfx.at(d, "door.open", { volume = 0.9, max = 50 })
		task.delay(1.5, function()
			pocketDoorUsed[player] = nil
		end)
		if special and special.door == doors[mine] and DayNight.getPhase() == "Day" then
			if special.kind == "pocket" then
				Liminal.enterPocket(player)
			else
				Liminal.enterHallway(player)
			end
			return
		end
		local other = mine
		while #doors > 1 and other == mine do
			other = math.random(#doors)
		end
		teleport(player, doors[other].cf * CFrame.new(0, 3, 5) * CFrame.Angles(0, math.pi, 0))
		Remotes.Notify:FireClient(player, LINES[math.random(#LINES)])
	end)
end

function Liminal.enterPocket(player: Player)
	teleport(player, POCKET * CFrame.new(0, 3, 14))
	Remotes.Notify:FireClient(player, WorldCopy.pocketEnter)
	Remotes.Notify:FireClient(player, require(ReplicatedStorage.Shared.Story.EventCopy).lines.habitacionEnter)
	Collection.award(player, "habitacion")
	Collection.skin(player, "papel_nivel0")
	Collection.rollCollectible(player, 0.2)
	Run.fragment("estuvo_aqui")
end

function Liminal.enterHallway(player: Player)
	teleport(player, CFrame.new(Liminal.HALLWAY_SPAWN))
	Remotes.Notify:FireClient(player, WorldCopy.hallEnter)
	Run.fragment("n204")
end

-- Botín en el suelo de la habitación/pasillo (no usa Digging: aquí no hay terreno).
local function pickup(parent: Instance, pos: Vector3, tier: string)
	local item = Config.rollItem(tier)
	local model = ItemsLook.build(item.id, CFrame.new(pos) * CFrame.Angles(0, math.random() * 6, 0), 1.6, parent)
	local hit = Instance.new("Part")
	hit.Anchored, hit.CanCollide, hit.Transparency = true, false, 1
	hit.Size = Vector3.new(2, 2, 2)
	hit.Position = pos + Vector3.new(0, 1, 0)
	hit.Parent = model
	local glow = Instance.new("PointLight")
	glow.Color, glow.Range, glow.Brightness = Color3.fromRGB(255, 240, 180), 8, 1
	glow.Parent = hit
	prompt(hit, "Recoger", 0.3, function(p)
		if model.Parent and PlayerData.addToBag(p, item) then
			model:Destroy()
			Remotes.DigResult:FireClient(p, "common", { id = item.id, name = item.name, value = item.value, tier = tier })
		elseif model.Parent then
			Remotes.DigResult:FireClient(p, "bagfull")
		end
	end)
	return model
end

-- Marca (o desmarca con nil) la puerta especial del día y prepara lo que hay detrás.
function Liminal.setSpecialDoor(kind: ("pocket" | "hallway")?)
	if special then
		MapIcons.remove(special.door.part)
		special.door.part.Color = special.color
		if special.glow then
			special.glow:Destroy()
		end
		special = nil
	end
	for i = #pickups, 1, -1 do
		pickups[i]:Destroy()
		table.remove(pickups, i)
	end
	for _, entry in hallDoors do
		entry.kind = nil
	end
	DayNight.setTimeScale("pocket", nil)
	if not kind or #doors == 0 then
		return
	end
	local door = doors[math.random(#doors)]
	local glow = Instance.new("PointLight")
	glow.Color = if kind == "pocket" then Color3.fromRGB(255, 236, 140) else Color3.fromRGB(255, 200, 150)
	glow.Range, glow.Brightness = 14, 1.6
	glow.Parent = door.part
	special = { kind = kind, door = door, color = door.part.Color, glow = glow }
	MapIcons.add(door.part, "door")
	door.part.Color = if kind == "pocket" then Color3.fromRGB(240, 220, 120) else Color3.fromRGB(210, 170, 120)
	local loot = Instance.new("Folder")
	loot.Name = "BotinLiminal"
	loot.Parent = folder
	table.insert(pickups, loot)
	if kind == "pocket" then
		local range = Config.EVENT.Habitacion.loot
		for _ = 1, math.random(range[1], range[2]) do
			local pos = (POCKET * CFrame.new(math.random(-16, 16), 0, math.random(-16, 10))).Position
			pickup(loot, pos, if math.random() < 0.35 then "rare" else "uncommon")
		end
	else
		-- Detrás de dos puertas falsas hay algo raro; detrás de una, algo que corre
		local free = table.clone(hallDoors)
		for _, kindOf in { "loot", "loot", "run" } do
			local entry = if #free > 0 then table.remove(free, math.random(#free)) else nil
			if entry then
				entry.kind = kindOf
			end
		end
		-- La Estampilla al final del pasillo (una vez por partida)
		if not stampTaken then
			local stamp = part(loot, CFrame.new(Liminal.HALLWAY_ITEM_POS), Vector3.zero, Vector3.new(0.9, 0.08, 1.1), Color3.fromRGB(220, 60, 80), false, Enum.Material.Neon)
			stamp.CFrame *= CFrame.Angles(math.rad(25), math.random() * 6, 0)
			local light = Instance.new("PointLight")
			light.Color, light.Range, light.Brightness = stamp.Color, 8, 1.5
			light.Parent = stamp
			prompt(stamp, "Tomar", 0, function(p)
				if stampTaken then
					return
				end
				stampTaken = true
				stamp:Destroy()
				p:SetAttribute("Estampilla", true)
				Remotes.Notify:FireClient(p, require(ReplicatedStorage.Shared.Story.EventCopy).lines.pasilloStamp)
			end)
		end
	end
end

function Liminal.doorFrames(): { CFrame }
	local out = {}
	for _, d in doors do
		table.insert(out, d.cf)
	end
	return out
end

function Liminal.pools(): { CFrame }
	return table.clone(pools)
end

local HALL_FAKE = WorldCopy.hallFakeDoors

local function buildHallway()
	local m = Instance.new("Model")
	m.Name = "Hallway"
	local beige, ceil, rug = Color3.fromRGB(222, 205, 160), Color3.fromRGB(232, 226, 200), Color3.fromRGB(150, 132, 96)
	local zMin, zMax = -HALL_LEN - 14, 4
	local len, mid = zMax - zMin, (zMax + zMin) / 2
	part(m, HALL, Vector3.new(0, -0.5, mid), Vector3.new(10, 1, len), rug, true, Enum.Material.Fabric)
	part(m, HALL, Vector3.new(0, 8.5, mid), Vector3.new(10, 1, len), ceil)
	for _, s in { -1, 1 } do
		part(m, HALL, Vector3.new(s * 4.5, 4, mid), Vector3.new(1, 8, len), beige)
		part(m, HALL, Vector3.new(s * 3, 4, -HALL_LEN - 7), Vector3.new(2, 8, 14), beige) -- nicho
	end
	part(m, HALL, Vector3.new(0, 4, zMax + 0.5), Vector3.new(10, 8, 1), beige)
	part(m, HALL, Vector3.new(0, 4, zMin - 0.5), Vector3.new(10, 8, 1), beige)
	local msg = part(m, HALL, Vector3.new(0, 5.5, zMin + 0.1), Vector3.new(6, 1.2, 0.1), Color3.fromRGB(240, 235, 200), false)
	label(msg, Enum.NormalId.Back, WorldCopy.hallGift, Color3.fromRGB(110, 20, 20))
	local pedestal = part(m, HALL, Vector3.new(0, 0.6, -HALL_LEN - 7), Vector3.new(1.6, 1.2, 1.6), Color3.fromRGB(245, 245, 240))
	-- un vals de 1913 al fondo del pasillo: se oye más cuanto más avanzas
	Sfx.loop("mus.waltz", pedestal, { volume = 0.9, min = 20, max = 230 })
	local glow = part(m, HALL, Vector3.new(0, 7.8, -HALL_LEN - 7), Vector3.new(2, 0.2, 2), Color3.fromRGB(255, 190, 110), false, Enum.Material.Neon)
	local warm = Instance.new("PointLight")
	warm.Range, warm.Brightness, warm.Color = 16, 2, Color3.fromRGB(255, 190, 110)
	warm.Parent = glow
	-- paneles fluorescentes que parpadean
	for k = 1, 15 do
		local panel = part(m, HALL, Vector3.new(0, 7.85, -16 - 20 * (k - 1)), Vector3.new(3, 0.2, 6), Color3.fromRGB(255, 252, 225), false, Enum.Material.Neon)
		local light = Instance.new("SurfaceLight")
		light.Face, light.Range, light.Brightness = Enum.NormalId.Bottom, 18, 1.6
		light.Color = Color3.fromRGB(255, 245, 190)
		light.Parent = panel
		table.insert(lamps, { light = light, panel = panel })
	end
	-- puertas idénticas a ambos lados: todas falsas menos la última
	local dark = Color3.fromRGB(120, 95, 65)
	for _, s in { -1, 1 } do
		local face = if s < 0 then Enum.NormalId.Right else Enum.NormalId.Left
		for i = 1, 24 do
			local z = -10 - 12 * (i - 1)
			part(m, HALL, Vector3.new(s * 3.9, 3.5, z), Vector3.new(0.2, 7, 3.8), dark)
			local d = part(m, HALL, Vector3.new(s * 3.75, 3.2, z), Vector3.new(0.3, 6.4, 3), Color3.fromRGB(176, 140, 96))
			part(m, HALL, Vector3.new(s * 3.55, 3.2, z + 1.1), Vector3.new(0.3, 0.3, 0.3), Color3.fromRGB(230, 200, 90), false, Enum.Material.Metal)
			local plate = part(m, HALL, Vector3.new(s * 3.6, 5.8, z), Vector3.new(0.1, 0.7, 1.4), Color3.fromRGB(235, 230, 210), false)
			label(plate, face, WorldCopy.hallDoorNumber, Color3.fromRGB(40, 30, 20))
			if i == 24 and s == 1 then
				prompt(d, "Abrir", 0.4, function(p)
					teleport(p, CFrame.new(0, 3, 8))
					Remotes.Notify:FireClient(p, WorldCopy.hallLastDoor)
				end)
			else
				local entry = { part = d, kind = nil :: string? }
				table.insert(hallDoors, entry)
				prompt(d, "Abrir", 0.3, function(p)
					local EventCopy = require(ReplicatedStorage.Shared.Story.EventCopy)
					if entry.kind == "loot" then
						entry.kind = nil
						require(script.Parent.Digging).giveItem(p, "rare", nil)
					elseif entry.kind == "run" then
						entry.kind = nil
						Remotes.Notify:FireClient(p, EventCopy.lines.pasilloRun)
						Sfx.at(d, "son.scream", { volume = 1.5, speed = 0.6 })
						teleport(p, CFrame.new(Liminal.HALLWAY_SPAWN)) -- te empuja al principio
					else
						Remotes.Notify:FireClient(p, HALL_FAKE[math.random(#HALL_FAKE)])
					end
				end)
			end
		end
	end
	-- el mismo cuadro, vacío, una y otra vez
	for k = 1, 8 do
		local s = if k % 2 == 0 then -1 else 1
		local z = -30 - 36 * (k - 1)
		part(m, HALL, Vector3.new(s * 3.9, 4.6, z), Vector3.new(0.15, 4.2, 3.4), Color3.fromRGB(90, 60, 40), false)
		local pic = part(m, HALL, Vector3.new(s * 3.8, 4.6, z), Vector3.new(0.2, 3.6, 2.8), Color3.fromRGB(30, 30, 30), false)
		label(pic, if s < 0 then Enum.NormalId.Right else Enum.NormalId.Left, WorldCopy.hallAreYou, Color3.fromRGB(210, 200, 170))
	end
	-- salida al inicio
	local ex = HALL * CFrame.new(0, 0, zMax - 0.1)
	frame(m, ex, 4, 7)
	local ed = part(m, ex, Vector3.new(0, 3.5, 0), Vector3.new(4, 7, 0.3), DOOR)
	local es = part(m, ex, Vector3.new(0, 7.9, -0.2), Vector3.new(1.6, 0.6, 0.2), Color3.fromRGB(10, 40, 10))
	label(es, Enum.NormalId.Front, WorldCopy.exitSign, Color3.fromRGB(60, 255, 90))
	prompt(ed, "Salir", 0.4, function(p)
		teleport(p, CFrame.new(0, 3, 8))
	end)
	m.Parent = folder
end

local function buildPocket()
	local m = Instance.new("Model")
	m.Name = "PocketRoom"
	local yellow = Color3.fromRGB(214, 196, 98)
	part(m, POCKET, Vector3.new(0, -0.5, 0), Vector3.new(42, 1, 42), Color3.fromRGB(176, 160, 120), true, Enum.Material.Fabric)
	part(m, POCKET, Vector3.new(0, 9, 0), Vector3.new(42, 1, 42), Color3.fromRGB(225, 220, 190))
	for _, w in { { 0, -20.5, 42, 1 }, { 0, 20.5, 42, 1 } } do
		part(m, POCKET, Vector3.new(w[1], 4.5, w[2]), Vector3.new(w[3], 9, w[4]), yellow, true, Enum.Material.Fabric)
	end
	for _, sx in { -20.5, 20.5 } do
		part(m, POCKET, Vector3.new(sx, 4.5, 0), Vector3.new(1, 9, 42), yellow, true, Enum.Material.Fabric)
	end
	for i = 1, 3 do
		part(m, POCKET, Vector3.new(({ -9, 8, 0 })[i], 4.5, ({ -6, 4, -12 })[i]), Vector3.new(3, 9, 3), yellow, true, Enum.Material.Fabric)
	end
	for gx = -1, 1 do
		for gz = -1, 1 do
			local panel = part(m, POCKET, Vector3.new(gx * 12, 8.4, gz * 12), Vector3.new(5, 0.3, 2), Color3.fromRGB(255, 252, 225), true, Enum.Material.Neon)
			local light = Instance.new("SurfaceLight")
			light.Face = Enum.NormalId.Bottom
			light.Range = 20
			light.Brightness = 1.5
			light.Color = Color3.fromRGB(255, 245, 190)
			light.Parent = panel
			table.insert(lamps, { light = light, panel = panel })
		end
	end
	-- el mismo vals, desde ninguna parte
	local corner = part(m, POCKET, Vector3.new(14, 6, 14), Vector3.one, yellow, false)
	corner.Transparency = 1
	Sfx.loop("mus.waltz", corner, { volume = 0.5, min = 12, max = 90 })
	-- nota
	local note = part(m, POCKET, Vector3.new(0, 5, 19.9), Vector3.new(8, 3, 0.2), Color3.fromRGB(240, 235, 200), false)
	label(note, Enum.NormalId.Front, WorldCopy.pocketNote, Color3.fromRGB(110, 20, 20))
	-- salida
	local ex = POCKET * CFrame.new(0, 0, -19.6)
	frame(m, ex, 4, 7)
	local d = part(m, ex, Vector3.new(0, 3.5, 0), Vector3.new(4, 7, 0.3), DOOR)
	local s = part(m, ex, Vector3.new(0, 7.9, 0.2), Vector3.new(1.6, 0.6, 0.2), Color3.fromRGB(10, 40, 10))
	label(s, Enum.NormalId.Front, WorldCopy.exitSign, Color3.fromRGB(60, 255, 90))
	prompt(d, "Salir", 0.4, function(p)
		teleport(p, CFrame.new(0, 3, 8))
	end)
	m.Parent = folder
end

local PROPS = { emptyDoor, wallFragment, carpet, lamp, chair, exitDoor, stairs, sign, sign, pool, tv, swing, bed }

-- Un solo bucle: parpadeo de lámparas + estática de TVs.
local function flickerLoop()
	local nextFlick = 0
	local flickering
	while true do
		task.wait(0.08)
		for _, t in tvs do
			t.frame.BackgroundColor3 = Color3.fromHSV(math.random(), 0.1, 0.4 + math.random() * 0.6)
			if t.text.Text ~= "" then
				t.text.Text = ""
				t.frame.BackgroundColor3 = Color3.new(0, 0, 0)
			elseif math.random() < 0.004 then
				t.text.Text = WorldCopy.tvFlash
				t.text.TextColor3 = Color3.fromRGB(255, 255, 255)
				t.frame.BackgroundColor3 = Color3.new(0, 0, 0)
			end
			t.light.Color = t.frame.BackgroundColor3
		end
		if flickering then
			local on = math.random() < 0.5
			flickering.light.Enabled = on
			flickering.panel.Material = on and Enum.Material.Neon or Enum.Material.SmoothPlastic
			if math.random() < 0.25 then
				flickering.light.Enabled = true
				flickering.panel.Material = Enum.Material.Neon
				flickering = nil
			end
		elseif os.clock() > nextFlick and #lamps > 0 then
			flickering = lamps[math.random(#lamps)]
			nextFlick = os.clock() + math.random(2, 6)
		end
	end
end

function Liminal.start()
	-- La Atmosphere la crea y anima DayNight (dos Atmosphere en Lighting se pisan).
	local tint = Instance.new("ColorCorrectionEffect")
	tint.Name = "LiminalTint"
	tint.TintColor = Color3.fromRGB(255, 248, 215)
	tint.Parent = Lighting

	for i = 1, PROP_COUNT do
		local half = Config.MAP_SIZE / 2 - Config.MAP_MARGIN
		local x, z
		repeat
			x, z = math.random(-half, half), math.random(-half, half)
		until (Vector3.new(x, 0, z) - Config.REFUGE_CENTER).Magnitude >= Config.REFUGE_RADIUS + 12
		local m = Instance.new("Model")
		m.Name = "Prop" .. i
		local cf = CFrame.new(x, TerrainGen.groundAt(x, z), z) * CFrame.Angles(0, math.rad(math.random(0, 359)), 0)
		PROPS[math.random(#PROPS)](m, cf)
		m.Parent = folder
	end

	-- puertas (5-6), tv, piscina etc. garantizados
	local function place(fn, n)
		for i = 1, n do
			local x, z
			repeat
				x, z = math.random(-half(), half()), math.random(-half(), half())
			until (Vector3.new(x, 0, z) - Config.REFUGE_CENTER).Magnitude >= Config.REFUGE_RADIUS + 12
			local m = Instance.new("Model")
			m.Name = "Dream"
			fn(m, CFrame.new(x, TerrainGen.groundAt(x, z), z) * CFrame.Angles(0, math.rad(math.random(0, 359)), 0))
			m.Parent = folder
		end
	end
	place(door, 13)
	place(stairs, 4)
	place(pool, 2)
	place(tv, 4)
	place(swing, 2)
	place(bed, 2)
	place(sign, 9)
	buildPocket()
	buildHallway()
	Players.PlayerRemoving:Connect(function(p)
		pocketDoorUsed[p] = nil
	end)
	-- Habitación amarilla: con alguien adentro, el tiempo de afuera corre más rápido
	task.spawn(function()
		while true do
			task.wait(1)
			local inside = false
			if special and special.kind == "pocket" then
				for _, p in Players:GetPlayers() do
					local root = p.Character and p.Character:FindFirstChild("HumanoidRootPart")
					if root and (root.Position - POCKET.Position).Magnitude < 60 then
						inside = true
						break
					end
				end
			end
			DayNight.setTimeScale("pocket", if inside then Config.EVENT.Habitacion.timeScale else nil)
		end
	end)
	Run.Restarted.Event:Connect(function()
		stampTaken = false
		Liminal.setSpecialDoor(nil)
	end)
	-- La habitación amarilla no es escondite: al anochecer las luces se apagan y te devuelve al refugio
	DayNight.NightStarted.Event:Connect(function()
		for _, p in Players:GetPlayers() do
			local root = p.Character and p.Character:FindFirstChild("HumanoidRootPart")
			if root and ((root.Position - POCKET.Position).Magnitude < 60 or (root.Position - HALL.Position).Magnitude < 400) then
				teleport(p, CFrame.new(0, 3, 8))
				Remotes.Notify:FireClient(p, WorldCopy.pocketLightsOut)
			end
		end
	end)

	task.spawn(flickerLoop)
end

return Liminal
