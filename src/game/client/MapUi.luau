-- El mapa (docs/direccion-arte.md, sección 8). Tres partes:
--   Minimapa  siempre a la vista, arriba a la derecha. Gira con la cámara (arriba = hacia donde
--             miras): tú al centro; el refugio, tu equipo, tus marcas y los bultos se quedan en
--             el borde cuando están lejos. Con la Estática, la Noche Ciega o fuera del campo, no
--             hay señal. Tocarlo (o M · ↓ en la cruceta) abre el mapa.
--   Mapa      el campo dibujado con sus colinas y flores, en casillas A–H × 1–8: el refugio, los
--             lugares del día (Shared.MapIcons), tu equipo, las marcas de todos (cada quien con
--             su color), los hoyos ya cavados hoy, los destellos que viste, los bultos y la zona
--             del noticiero. A un lado, dónde está cada quien. También lo abre el tablero del refugio.
--   Marcas    clic · A con el cursor del stick · toque. Todo el equipo las ve, también en el
--             mundo como banderitas con la distancia. Solo borras las tuyas.
local CollectionService = game:GetService("CollectionService")
local ContextActionService = game:GetService("ContextActionService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Ground = require(ReplicatedStorage.Shared.Ground)
local MapIcons = require(ReplicatedStorage.Shared.MapIcons)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local Theme = require(ReplicatedStorage.Common.Theme)
local Input = require(ReplicatedStorage.Common.Input)
local Ui = require(ReplicatedStorage.Common.Ui)
local Sfx = require(ReplicatedStorage.Common.Sfx)

local player = Players.LocalPlayer
local MapUi = {}

local C = Theme.color
local T = Lines.mapUi
local SIZE = Config.MAP_SIZE
local HALF = SIZE / 2
local CELLS = 32 -- el dibujo del campo: una casilla por cuadro del suelo (Ground.CELL)
local GRID = 8 -- casillas con nombre: A–H × 1–8
local SIDE = 230 -- ancho de la columna del equipo
local CURSOR_SPEED = 0.55 -- fracción del mapa por segundo con el stick al fondo
local FLASH_LIFE = 420 -- s que un destello visto se queda en el mapa
local MINI = 150 -- diámetro del minimapa (px)
local MINI_RANGE = 120 -- studs del centro al borde del minimapa
local TEAM_COLORS = { C.rose, C.sky, C.mint, C.butter, C.lavender, C.peach }

type Mark = { x: number, z: number, owner: number, n: number }

-- Lo que sabe el mapa (todo llega del servidor o de lo que viste)
local markers: { Mark } = {}
local dug: { Vector3 } = {}
local flashes: { { pos: Vector3, t: number, bright: boolean } } = {}
local things: { [string]: { pos: Vector3, label: string } } = {} -- bultos, partes robadas, el sobre
local places: { [Instance]: Vector3 | false } = {} -- lugares de MapIcons y dónde están
local zone: { pos: Vector3, radius: number, untilT: number }? = nil
local dirty = true

local panel, map, layer, people, cursor, hint, teamList
local stick, cursorUV = Vector2.zero, Vector2.new(0.5, 0.5)

---------------------------------------------------------------------------------------------
-- Ayudas
---------------------------------------------------------------------------------------------

local function colorOf(p: Player): Color3
	local tint = p.Character and p.Character:GetAttribute("Tint")
	if typeof(tint) == "Color3" then
		return tint
	end
	local i = table.find(Players:GetPlayers(), p) or 1
	return TEAM_COLORS[(i - 1) % #TEAM_COLORS + 1]
end

local function ownerColor(userId: number): Color3
	local p = Players:GetPlayerByUserId(userId)
	return if p then colorOf(p) else C.inkSoft
end

-- La raíz de alguien vivo
local function rootOf(p: Player): BasePart?
	local c = p.Character
	local h = c and c:FindFirstChildOfClass("Humanoid")
	local r = c and c:FindFirstChild("HumanoidRootPart")
	return if r and h and h.Health > 0 then r :: BasePart else nil
end

local function inField(pos: Vector3): boolean
	return math.max(math.abs(pos.X), math.abs(pos.Z)) <= HALF + 50
end

-- "C4": la casilla del mapa donde cae `pos`
local function cellName(pos: Vector3): string
	local i = math.clamp(math.floor((pos.X + HALF) / SIZE * GRID), 0, GRID - 1)
	local j = math.clamp(math.floor((pos.Z + HALF) / SIZE * GRID), 0, GRID - 1)
	return string.char(65 + i) .. tostring(j + 1)
end

local function uvOf(x: number, z: number): Vector2
	return Vector2.new(x / SIZE + 0.5, z / SIZE + 0.5)
end

local function at(x: number, z: number): UDim2
	return UDim2.fromScale(x / SIZE + 0.5, z / SIZE + 0.5)
end

local function placePos(place: Instance): Vector3 | false
	if place:IsA("BasePart") then
		return place.Position
	elseif place:IsA("Model") and place:FindFirstChildWhichIsA("BasePart", true) then
		return place:GetBoundingBox().Position
	end
	return false
end

local function noSignal(): boolean
	local root = rootOf(player)
	if root and not inField(root.Position) then
		return true
	end
	if workspace:GetAttribute("DayEvent") == "Estatica" then
		return true
	end
	local conds = workspace:GetAttribute("NightConds")
	return workspace:GetAttribute("Phase") ~= "Day" and type(conds) == "string" and string.find(conds, "Ciega", 1, true) ~= nil
end

-- Piezas de dibujo
local function dot(color: Color3, size: number, parent: Instance, z: number?): Frame
	local f = Ui.new("Frame", { Size = UDim2.fromOffset(size, size), AnchorPoint = Vector2.new(0.5, 0.5), BackgroundColor3 = color, ZIndex = z or 3 }, parent)
	Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, f)
	Ui.new("UIStroke", { Color = C.ink, Thickness = 1.5, ApplyStrokeMode = Enum.ApplyStrokeMode.Border }, f)
	return f
end

-- Iconos dibujados (Ui.icon): los símbolos de texto salen como [] en consola
local function icon(kind: string, color: Color3, size: number, parent: Instance, z: number?): Frame
	local i = Ui.icon(kind, size, color, parent)
	i.ZIndex = z or 3
	return i
end

-- Insignia: un círculo de color con una letra (lugares del día, la N del norte)
local function badge(letter: string, color: Color3, size: number, parent: Instance, z: number?): Frame
	local d = dot(color, size, parent, z)
	Ui.label({ Text = letter, Size = UDim2.fromScale(0.75, 0.75), Position = UDim2.fromScale(0.5, 0.5), AnchorPoint = Vector2.new(0.5, 0.5), TextColor3 = Theme.on(color), FontFace = Theme.font.bodyBold, ZIndex = z }, d)
	return d
end

-- Nombre chiquito bajo un icono
local function caption(text: string, under: GuiObject)
	if text == "" then
		return
	end
	local l = Ui.label({
		Text = text,
		Size = UDim2.fromOffset(0, 14),
		AutomaticSize = Enum.AutomaticSize.X,
		Position = UDim2.new(0.5, 0, 1, 1),
		AnchorPoint = Vector2.new(0.5, 0),
		TextScaled = false,
		TextSize = 12,
		FontFace = Theme.font.bodyBold,
		ZIndex = under.ZIndex,
	}, under)
	Ui.new("UIStroke", { Color = C.paper, Thickness = 2 }, l)
end

-- Marca numerada con el color de quien la puso
local function markDot(m: Mark, size: number, parent: Instance, z: number): Frame
	local color = ownerColor(m.owner)
	local d = dot(color, size, parent, z)
	Ui.label({ Text = tostring(m.n), Size = UDim2.fromScale(0.8, 0.8), Position = UDim2.fromScale(0.5, 0.5), AnchorPoint = Vector2.new(0.5, 0.5), TextColor3 = Theme.on(color), FontFace = Theme.font.bodyBold, ZIndex = z }, d)
	local stroke = d:FindFirstChildOfClass("UIStroke")
	if stroke and m.owner == player.UserId then
		stroke.Thickness = 2.5 -- las tuyas, con el borde más grueso
	end
	return d
end

---------------------------------------------------------------------------------------------
-- Mapa grande
---------------------------------------------------------------------------------------------

-- El campo pintado: el color de cada cuadro y sus colinas (más claro de cara al noroeste)
local function drawGround(parent: Instance)
	Ground.waitSeed()
	local step = SIZE / CELLS
	for i = 0, CELLS - 1 do
		for j = 0, CELLS - 1 do
			local x, z = -HALF + (i + 0.5) * step, -HALF + (j + 0.5) * step
			local h = Ground.heightAt(x, z)
			local c = Ground.colorAt(Vector3.new(x, h, z))
			local k = math.clamp(1 + (h - Ground.heightAt(x - step / 2, z - step / 2)) * 0.035, 0.82, 1.15)
			Ui.new("Frame", {
				Size = UDim2.new(1 / CELLS, 1, 1 / CELLS, 1),
				Position = UDim2.fromScale(i / CELLS, j / CELLS),
				BackgroundColor3 = Color3.new(math.min(1, c.R * k), math.min(1, c.G * k), math.min(1, c.B * k)),
				BorderSizePixel = 0,
			}, parent)
		end
		if i % 8 == 7 then
			task.wait() -- sin trabar el primer cuadro
		end
	end
end

-- Lo que cambia poco: hoyos, destellos, lugares, bultos, marcas y la zona del noticiero
local function redraw()
	dirty = false
	layer:ClearAllChildren()
	for _, p in dug do
		local d = dot(C.inkSoft, 6, layer, 2)
		d.Position = at(p.X, p.Z)
		d.BackgroundTransparency = 0.25
	end
	local now = os.clock()
	for _, f in flashes do
		local color = if f.bright then C.butter else C.lavender
		local g = icon("sparkle", color, 20, layer, 3)
		g.Position = at(f.pos.X, f.pos.Z)
		Ui.tint(g, color, math.clamp((now - f.t) / FLASH_LIFE, 0, 0.7))
	end
	for place, pos in places do
		local key = place:GetAttribute("MapIcon")
		local kind = MapIcons.KINDS[key]
		if kind and pos then
			local g = badge(kind.letter, kind.color, 22, layer, 4)
			g.Position = at(pos.X, pos.Z)
			caption(T.places[key] or "", g)
		end
	end
	for _, t in things do
		local g = icon("sparkle", C.lavender, 22, layer, 4)
		g.Position = at(t.pos.X, t.pos.Z)
		caption(t.label, g)
	end
	for _, m in markers do
		markDot(m, 20, layer, 5).Position = at(m.x, m.z)
	end
	if zone and os.clock() < zone.untilT then
		local z = Ui.new("Frame", {
			Size = UDim2.fromScale(zone.radius * 2 / SIZE, zone.radius * 2 / SIZE),
			Position = at(zone.pos.X, zone.pos.Z),
			AnchorPoint = Vector2.new(0.5, 0.5),
			BackgroundColor3 = C.butter,
			BackgroundTransparency = 0.5,
			ZIndex = 2,
		}, layer)
		Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, z)
		Ui.new("UIStroke", { Color = C.warn, Thickness = 2, Transparency = 0.3 }, z)
	end
end

-- Quiénes están y dónde (cada fotograma con el mapa abierto)
local peopleDots: { [Player]: Frame } = {}
local selfArrow: Frame
local function drawPeople()
	local cam = workspace.CurrentCamera.CFrame.LookVector
	for _, p in Players:GetPlayers() do
		local root = rootOf(p)
		local show = root ~= nil and inField(root.Position)
		if p == player then
			selfArrow.Visible = show
			if root and show then
				selfArrow.Position = at(root.Position.X, root.Position.Z)
				selfArrow.Rotation = math.deg(math.atan2(cam.X, -cam.Z))
			end
			continue
		end
		local d = peopleDots[p]
		if not d then
			d = dot(colorOf(p), 14, people, 6)
			caption(p.DisplayName, d)
			peopleDots[p] = d
		end
		d.Visible = show
		if root and show then
			d.Position = at(root.Position.X, root.Position.Z)
			d.BackgroundColor3 = colorOf(p)
		end
	end
	for p, d in peopleDots do
		if p.Parent ~= Players then
			d:Destroy()
			peopleDots[p] = nil
		end
	end
end

-- La columna del equipo: casilla y distancia de cada quien
local function drawTeam()
	for _, c in teamList:GetChildren() do
		if c:IsA("GuiObject") then
			c:Destroy()
		end
	end
	local me = rootOf(player)
	local list = Players:GetPlayers()
	for i, p in list do
		local root = rootOf(p)
		local status = if not root then T.down elseif not inField(root.Position) then T.away
			elseif p == player or not me then string.format(T.here, cellName(root.Position))
			else string.format(T.where, cellName(root.Position), math.floor(((root.Position - me.Position) * Vector3.new(1, 0, 1)).Magnitude))
		local row = Ui.new("Frame", { Size = UDim2.new(1, 0, 0, 40), LayoutOrder = if p == player then 0 else i, BackgroundTransparency = 1 }, teamList)
		dot(colorOf(p), 16, row).Position = UDim2.new(0, 10, 0.5, 0)
		Ui.label({ Text = if p == player then T.you else p.DisplayName, Size = UDim2.new(1, -26, 0, 20), Position = UDim2.fromOffset(24, 2), TextXAlignment = Enum.TextXAlignment.Left, FontFace = Theme.font.bodyBold }, row)
		Ui.label({ Text = status, Size = UDim2.new(1, -26, 0, 16), Position = UDim2.fromOffset(24, 22), TextXAlignment = Enum.TextXAlignment.Left, TextColor3 = if root then C.inkSoft else C.rose }, row)
	end
	if #list == 1 then
		Ui.label({ Text = T.alone, Size = UDim2.new(1, 0, 0, 34), LayoutOrder = 99, TextWrapped = true, TextColor3 = C.inkSoft, FontFace = Theme.font.hand }, teamList)
	end
end

-- Marca en (u, v) del mapa, o borra la tuya que esté encima.
local function mark(uv: Vector2)
	for _, m in markers do
		if m.owner == player.UserId and ((uvOf(m.x, m.z) - uv) * map.AbsoluteSize).Magnitude <= 14 then
			Remotes.RemoveMarker:FireServer(m.n)
			Sfx.play("ui.back", { volume = 0.4 })
			Input.rumble(0.18, 0.06, false)
			return
		end
	end
	if uv.X >= 0 and uv.X <= 1 and uv.Y >= 0 and uv.Y <= 1 then
		Remotes.AddMarker:FireServer((uv.X - 0.5) * SIZE, (uv.Y - 0.5) * SIZE)
		Sfx.play("ui.tick", { volume = 0.5 })
		Input.rumble(0.25, 0.08, false)
	end
end

local function onClick(input: InputObject)
	if input.UserInputType ~= Enum.UserInputType.MouseButton1 and input.UserInputType ~= Enum.UserInputType.Touch then
		return
	end
	local rel = Vector2.new(input.Position.X, input.Position.Y) - map.AbsolutePosition
	mark(Vector2.new(rel.X / map.AbsoluteSize.X, rel.Y / map.AbsoluteSize.Y))
end

local function updateHint()
	local mode = Input.mode()
	hint.Text = if mode == "gamepad" then T.hintPad elseif mode == "touch" then T.hintTouch else T.hint
	cursor.Visible = mode == "gamepad" and not Ui.isCursorActive()
end

-- Con el mapa abierto y mando: el stick mueve el cursor (no al personaje) y A marca.
-- Si el jugador activó el cursor del botón de Vista, el stick lo mueve libremente y A marca donde apunta.
local stickRight = Vector2.zero
local function bindPad(on: boolean)
	if not on then
		ContextActionService:UnbindAction("MapCursor")
		stick = Vector2.zero
		stickRight = Vector2.zero
		return
	end
	ContextActionService:BindActionAtPriority("MapCursor", function(_, state, input)
		if Ui.isCursorActive() then
			stick = Vector2.zero
			stickRight = Vector2.zero
			if input.KeyCode == Enum.KeyCode.ButtonA and state == Enum.UserInputState.Begin then
				local cpos = Ui.cursorPosition()
				if cpos and map.AbsoluteSize.X > 0 and map.AbsoluteSize.Y > 0 then
					local rel = cpos - map.AbsolutePosition
					local uv = Vector2.new(rel.X / map.AbsoluteSize.X, rel.Y / map.AbsoluteSize.Y)
					if uv.X >= 0 and uv.X <= 1 and uv.Y >= 0 and uv.Y <= 1 then
						mark(uv)
						return Enum.ContextActionResult.Sink
					end
				end
			end
			return Enum.ContextActionResult.Pass
		end
		if input.KeyCode == Enum.KeyCode.Thumbstick1 then
			local p = input.Position
			stick = if state == Enum.UserInputState.End or state == Enum.UserInputState.Cancel then Vector2.zero else Vector2.new(p.X, -p.Y)
		elseif input.KeyCode == Enum.KeyCode.Thumbstick2 then
			local p = input.Position
			stickRight = if state == Enum.UserInputState.End or state == Enum.UserInputState.Cancel then Vector2.zero else Vector2.new(p.X, -p.Y)
		elseif input.KeyCode == Enum.KeyCode.ButtonA and state == Enum.UserInputState.Begin then
			mark(cursorUV)
		end
		return Enum.ContextActionResult.Sink
	end, false, 3000, Enum.KeyCode.Thumbstick1, Enum.KeyCode.Thumbstick2, Enum.KeyCode.ButtonA)
end

local function buildPanel(gui: ScreenGui)
	local body
	panel, body = Ui.panel(gui, T.title, Vector2.new(940, 660), { select = false })
	body.Visible = false
	local area = Ui.new("Frame", { Size = UDim2.new(1, -22, 1, -64), Position = UDim2.fromOffset(11, 56), BackgroundTransparency = 1 }, panel)
	map = Ui.new("Frame", {
		Size = UDim2.new(1, -SIDE - 14, 1, -28),
		BackgroundColor3 = Color3.fromRGB(176, 226, 168), -- mientras se pinta el campo
		ClipsDescendants = true,
		Active = true,
	}, area)
	Ui.new("UIAspectRatioConstraint", { AspectRatio = 1 }, map)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 12) }, map)
	Ui.new("UIStroke", { Color = C.ink, Thickness = 2.5, ApplyStrokeMode = Enum.ApplyStrokeMode.Border }, map)
	local ground = Ui.new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, Interactable = false }, map)
	task.spawn(drawGround, ground)
	-- casillas A–H × 1–8, como papel de mapa
	for k = 0, GRID - 1 do
		if k > 0 then
			for _, vertical in { true, false } do
				Ui.new("Frame", {
					Size = if vertical then UDim2.new(0, 1, 1, 0) else UDim2.new(1, 0, 0, 1),
					Position = if vertical then UDim2.fromScale(k / GRID, 0) else UDim2.fromScale(0, k / GRID),
					BackgroundColor3 = C.paper,
					BackgroundTransparency = 0.55,
					BorderSizePixel = 0,
					Interactable = false,
					ZIndex = 2,
				}, map)
			end
		end
		Ui.label({ Text = string.char(65 + k), Size = UDim2.new(1 / GRID, 0, 0, 16), Position = UDim2.new(k / GRID, 0, 0, 3), TextTransparency = 0.35, FontFace = Theme.font.bodyBold, Interactable = false, ZIndex = 2 }, map)
		Ui.label({ Text = tostring(k + 1), Size = UDim2.new(0, 16, 1 / GRID, 0), Position = UDim2.new(0, 4, k / GRID, 0), TextTransparency = 0.35, FontFace = Theme.font.bodyBold, Interactable = false, ZIndex = 2 }, map)
	end
	local refuge = Ui.new("Frame", {
		Size = UDim2.fromScale(Config.REFUGE_RADIUS * 2 / SIZE, Config.REFUGE_RADIUS * 2 / SIZE),
		AnchorPoint = Vector2.new(0.5, 0.5),
		Position = at(Config.REFUGE_CENTER.X, Config.REFUGE_CENTER.Z),
		BackgroundColor3 = C.pink,
		BackgroundTransparency = 0.2,
		Interactable = false,
		ZIndex = 2,
	}, map)
	Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, refuge)
	Ui.new("UIStroke", { Color = C.rose, Thickness = 2 }, refuge)
	local house = icon("house", C.paper, 18, refuge, 3)
	house.Position = UDim2.fromScale(0.5, 0.5)
	caption(T.refuge, house)
	layer = Ui.new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, Interactable = false, ZIndex = 3 }, map)
	people = Ui.new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, Interactable = false, ZIndex = 6 }, map)
	selfArrow = icon("arrow", C.sky, 20, people, 7)
	map.InputBegan:Connect(onClick)
	-- Cursor del mando: una mira de tinta
	cursor = Ui.new("Frame", { Size = UDim2.fromOffset(26, 26), AnchorPoint = Vector2.new(0.5, 0.5), BackgroundTransparency = 1, Interactable = false, ZIndex = 8, Visible = false }, map)
	for _, bar in { UDim2.fromOffset(26, 3), UDim2.fromOffset(3, 26) } do
		Ui.new("Frame", { Size = bar, AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), BackgroundColor3 = C.ink, BorderSizePixel = 0, ZIndex = 8 }, cursor)
	end
	local ring = Ui.new("Frame", { Size = UDim2.fromOffset(14, 14), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), BackgroundTransparency = 1, ZIndex = 8 }, cursor)
	Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, ring)
	Ui.new("UIStroke", { Color = C.rose, Thickness = 2.5 }, ring)
	hint = Ui.label({ Size = UDim2.new(1, -SIDE - 14, 0, 20), Position = UDim2.new(0, 0, 1, -20), TextXAlignment = Enum.TextXAlignment.Left, TextColor3 = C.inkSoft, FontFace = Theme.font.bodyBold }, area)

	-- Columna: el equipo y qué es qué
	local side = Ui.new("Frame", { Size = UDim2.new(0, SIDE, 1, 0), Position = UDim2.fromScale(1, 0), AnchorPoint = Vector2.new(1, 0), BackgroundTransparency = 1 }, area)
	Ui.new("UIListLayout", { Padding = UDim.new(0, 6), SortOrder = Enum.SortOrder.LayoutOrder }, side)
	Ui.label({ Text = T.team, Size = UDim2.new(1, 0, 0, 26), LayoutOrder = 1, TextXAlignment = Enum.TextXAlignment.Left, FontFace = Theme.font.title, TextColor3 = C.rose }, side)
	teamList = Ui.new("Frame", { Size = UDim2.new(1, 0, 0, 0), AutomaticSize = Enum.AutomaticSize.Y, LayoutOrder = 2, BackgroundTransparency = 1 }, side)
	Ui.new("UIListLayout", { Padding = UDim.new(0, 2), SortOrder = Enum.SortOrder.LayoutOrder }, teamList)
	Ui.label({ Text = T.legend, Size = UDim2.new(1, 0, 0, 26), LayoutOrder = 3, TextXAlignment = Enum.TextXAlignment.Left, FontFace = Theme.font.title, TextColor3 = C.rose }, side)
	local legend = {
		{ "house", C.rose, T.keys.refuge },
		{ "dot", C.rose, T.keys.marks },
		{ "sparkle", C.butter, T.keys.flashes },
		{ "dot", C.inkSoft, T.keys.dug },
		{ "sparkle", C.lavender, T.keys.things },
	}
	for i, key in legend do
		local row = Ui.new("Frame", { Size = UDim2.new(1, 0, 0, 20), LayoutOrder = 3 + i, BackgroundTransparency = 1 }, side)
		icon(key[1], key[2], if i == 4 then 9 else 16, row).Position = UDim2.new(0, 10, 0.5, 0)
		Ui.label({ Text = key[3], Size = UDim2.new(1, -26, 1, 0), Position = UDim2.fromOffset(24, 0), TextXAlignment = Enum.TextXAlignment.Left, TextColor3 = C.inkSoft }, row)
	end
end

---------------------------------------------------------------------------------------------
-- Minimapa
---------------------------------------------------------------------------------------------

local mini, miniIcons, miniStatic
local miniPool: { [string]: GuiObject } = {}
local miniUsed: { [string]: boolean } = {}
local placeKeys: { [Instance]: string } = setmetatable({}, { __mode = "k" }) :: any
local placeCount = 0

-- Un icono del minimapa por clave (se reusan de un fotograma a otro)
local function miniIcon(key: string, make: () -> GuiObject): GuiObject
	local g = miniPool[key]
	if not g then
		g = make()
		miniPool[key] = g
	end
	miniUsed[key] = true
	g.Visible = true
	return g
end

local function buildMini(gui: ScreenGui)
	mini = Ui.new("Frame", {
		Name = "Minimap",
		Size = UDim2.fromOffset(MINI, MINI),
		Position = if Input.tenFoot() then UDim2.new(1, -24, 0, 160) else UDim2.new(1, -14, 0, 136),
		AnchorPoint = Vector2.new(1, 0),
		BackgroundColor3 = C.paper,
		BackgroundTransparency = 0.12,
	}, gui)
	Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, mini)
	Ui.new("UIStroke", { Color = C.ink, Thickness = 2.5, ApplyStrokeMode = Enum.ApplyStrokeMode.Border }, mini)
	local ring = Ui.new("Frame", { Size = UDim2.fromScale(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), AnchorPoint = Vector2.new(0.5, 0.5), BackgroundTransparency = 1, Interactable = false }, mini)
	Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, ring)
	Ui.new("UIStroke", { Color = C.inkSoft, Thickness = 1, Transparency = 0.6 }, ring)
	Ui.fit(mini)
	miniIcons = Ui.new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, Interactable = false }, mini)
	local me = icon("arrow", C.sky, 16, mini, 6)
	me.Position = UDim2.fromScale(0.5, 0.5)
	-- Sin señal: rayas de estática que saltan
	miniStatic = Ui.new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, Visible = false, Interactable = false, ZIndex = 7 }, mini)
	for _ = 1, 7 do
		Ui.new("Frame", { Size = UDim2.new(0.8, 0, 0, 3), AnchorPoint = Vector2.new(0.5, 0.5), BackgroundColor3 = C.inkSoft, BackgroundTransparency = 0.4, BorderSizePixel = 0, ZIndex = 7 }, miniStatic)
	end
	Ui.label({ Name = "Text", Text = T.static, Size = UDim2.new(0.8, 0, 0, 20), Position = UDim2.fromScale(0.5, 0.72), AnchorPoint = Vector2.new(0.5, 0.5), FontFace = Theme.font.type, TextColor3 = C.inkSoft, ZIndex = 8 }, miniStatic)
	-- Tocarlo (o darle con el cursor del mando) abre el mapa
	local open = Ui.new("TextButton", { Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, Text = "", AutoButtonColor = false, Selectable = true, SelectionImageObject = Ui.SELECTION, ZIndex = 9 }, mini)
	Ui.bindClick(open, function()
		panel.Visible = true
	end)
	Ui.glyph(Enum.KeyCode.M, Enum.KeyCode.DPadDown, { Size = UDim2.fromOffset(0, 24), Position = UDim2.new(0, 2, 1, -2), AnchorPoint = Vector2.new(0, 1), ZIndex = 9 }, mini)
end

-- Proyecta `pos` en el minimapa (arriba = hacia donde mira la cámara). `edge`: si está lejos,
-- se queda pegado al borde en su dirección; si no, no se dibuja (nil).
local function project(pos: Vector3, me: Vector3, right: Vector3, look: Vector3, edge: boolean): UDim2?
	local d = Vector3.new(pos.X - me.X, 0, pos.Z - me.Z)
	local r = MINI / 2
	local v = Vector2.new(d:Dot(right), -d:Dot(look)) * (r / MINI_RANGE)
	local max = r - 11
	if v.Magnitude > max then
		if not edge then
			return nil
		end
		v = v.Unit * max
	end
	return UDim2.new(0.5, v.X, 0.5, v.Y)
end

local function drawMini()
	local cam = workspace.CurrentCamera.CFrame
	local look = Vector3.new(cam.LookVector.X, 0, cam.LookVector.Z)
	look = if look.Magnitude > 0.01 then look.Unit else Vector3.new(0, 0, -1)
	local right = Vector3.new(-look.Z, 0, look.X)
	local root = rootOf(player)
	local me = if root then root.Position else cam.Position
	local blind = noSignal()
	miniStatic.Visible = blind
	miniIcons.Visible = not blind
	if blind then
		for _, bar in miniStatic:GetChildren() do
			if bar:IsA("Frame") then
				bar.Position = UDim2.fromScale(0.5, math.random())
			end
		end
		return
	end
	local function put(key: string, pos: Vector3, edge: boolean, make: () -> GuiObject)
		local p = project(pos, me, right, look, edge)
		if p then
			miniIcon(key, make).Position = p
		end
	end
	put("N", me + Vector3.new(0, 0, -1e4), true, function()
		return badge("N", C.ink, 15, miniIcons, 5)
	end)
	put("refuge", Config.REFUGE_CENTER, true, function()
		return icon("house", C.rose, 16, miniIcons, 4)
	end)
	for i, p in dug do
		put("dug" .. i, p, false, function()
			local d = dot(C.inkSoft, 5, miniIcons, 2)
			d.BackgroundTransparency = 0.25
			return d
		end)
	end
	for _, f in flashes do
		put("flash" .. f.t, f.pos, false, function()
			return icon("sparkle", C.butter, 13, miniIcons, 3)
		end)
	end
	for place, pos in places do
		local kind = MapIcons.KINDS[place:GetAttribute("MapIcon")]
		if kind and pos then
			if not placeKeys[place] then
				placeCount += 1
				placeKeys[place] = "place" .. placeCount
			end
			put(placeKeys[place], pos, false, function()
				return badge(kind.letter, kind.color, 14, miniIcons, 3)
			end)
		end
	end
	for key, t in things do
		put("thing" .. key, t.pos, true, function()
			return icon("sparkle", C.lavender, 14, miniIcons, 4)
		end)
	end
	for _, m in markers do
		put("mark" .. m.owner .. "_" .. m.n, Vector3.new(m.x, 0, m.z), m.owner == player.UserId, function()
			return markDot(m, 12, miniIcons, 4)
		end)
	end
	for _, p in Players:GetPlayers() do
		local r = p ~= player and rootOf(p)
		if r and inField(r.Position) then
			put("p" .. p.UserId, r.Position, true, function()
				return dot(colorOf(p), 10, miniIcons, 5)
			end)
		end
	end
	for key, g in miniPool do
		if not miniUsed[key] then
			g:Destroy() -- lo que ya no está (una marca borrada, un destello viejo)
			miniPool[key] = nil
		end
	end
	table.clear(miniUsed)
end

---------------------------------------------------------------------------------------------
-- Banderitas en el mundo: las marcas de todos, con la distancia
---------------------------------------------------------------------------------------------

local pins: { { att: Attachment, dist: TextLabel } } = {}

local function rebuildPins()
	for _, p in pins do
		p.att:Destroy()
	end
	table.clear(pins)
	for _, m in markers do
		local att = Instance.new("Attachment")
		att.WorldPosition = Vector3.new(m.x, Ground.surfaceAt(m.x, m.z) + 5, m.z)
		att.Parent = workspace.Terrain
		local gui = Ui.new("BillboardGui", { Size = UDim2.fromOffset(60, 54), AlwaysOnTop = true, LightInfluence = 0, MaxDistance = 1500 }, att)
		markDot(m, 26, gui, 2).Position = UDim2.new(0.5, 0, 0, 14)
		local dist = Ui.label({
			Size = UDim2.new(1, 0, 0, 16),
			Position = UDim2.fromOffset(0, 32),
			TextColor3 = C.paper,
			FontFace = Theme.font.bodyBold,
			TextStrokeTransparency = 0.2,
			TextStrokeColor3 = C.ink,
		}, gui)
		table.insert(pins, { att = att, dist = dist })
	end
end

---------------------------------------------------------------------------------------------

function MapUi.start()
	buildPanel(Ui.screen("MapUi"))
	local miniGui = Ui.screen("Minimap")
	miniGui.DisplayOrder = 4
	buildMini(miniGui)

	-- Lo que llega del servidor
	Remotes.Markers.OnClientEvent:Connect(function(list)
		markers = {}
		if typeof(list) == "table" then
			for _, m in list do
				if typeof(m) == "table" and type(m.x) == "number" and type(m.z) == "number" and type(m.owner) == "number" and type(m.n) == "number" then
					table.insert(markers, { x = m.x, z = m.z, owner = m.owner, n = m.n })
				end
			end
		end
		dirty = true
		rebuildPins()
		for key, g in miniPool do
			if string.sub(key, 1, 4) == "mark" then
				g:Destroy() -- se rehacen con su número y color nuevos
				miniPool[key] = nil
			end
		end
	end)
	Remotes.MapDug.OnClientEvent:Connect(function(list)
		dug = {}
		if typeof(list) == "table" then
			for _, p in list do
				if typeof(p) == "Vector3" then
					table.insert(dug, p)
				end
			end
		end
		dirty = true
	end)
	Remotes.Beacon.OnClientEvent:Connect(function(pos, style)
		if typeof(pos) == "Vector3" then
			table.insert(flashes, { pos = pos, t = os.clock(), bright = not (type(style) == "table" and style.bright == false) })
			if #flashes > 40 then
				table.remove(flashes, 1)
			end
			dirty = true
		end
	end)
	Remotes.Marker.OnClientEvent:Connect(function(key, pos, label)
		if type(key) == "string" then
			if typeof(pos) == "Vector3" then
				things[key] = { pos = pos, label = if type(label) == "string" then label else "" }
			else
				things[key] = nil
			end
			dirty = true
		end
	end)
	Remotes.MapZone.OnClientEvent:Connect(function(pos, radius, seconds)
		if typeof(pos) ~= "Vector3" or type(radius) ~= "number" or type(seconds) ~= "number" then
			return
		end
		zone = { pos = pos, radius = radius, untilT = os.clock() + seconds }
		dirty = true
		panel.Visible = true
	end)
	Remotes.OpenMap.OnClientEvent:Connect(function()
		panel.Visible = true
	end)
	local function addPlace(place: Instance)
		places[place] = placePos(place)
		dirty = true
	end
	CollectionService:GetInstanceAddedSignal(MapIcons.TAG):Connect(addPlace)
	CollectionService:GetInstanceRemovedSignal(MapIcons.TAG):Connect(function(place)
		places[place] = nil
		dirty = true
	end)
	for _, place in CollectionService:GetTagged(MapIcons.TAG) do
		addPlace(place)
	end

	-- Abrir y cerrar: M · ↓ en la cruceta (dentro de otro panel la cruceta navega)
	ContextActionService:BindAction("ToggleMap", function(_, state, input)
		if state ~= Enum.UserInputState.Begin then
			return Enum.ContextActionResult.Pass
		end
		if input.KeyCode == Enum.KeyCode.DPadDown and Ui.isModalOpen() and not panel.Visible then
			return Enum.ContextActionResult.Pass
		end
		panel.Visible = not panel.Visible
		return Enum.ContextActionResult.Sink
	end, false, Enum.KeyCode.M, Enum.KeyCode.DPadDown)
	panel:GetPropertyChangedSignal("Visible"):Connect(function()
		if panel.Visible then
			-- el cursor empieza donde estás
			local root = rootOf(player)
			cursorUV = if root then Vector2.new(math.clamp(root.Position.X / SIZE + 0.5, 0, 1), math.clamp(root.Position.Z / SIZE + 0.5, 0, 1)) else Vector2.new(0.5, 0.5)
			updateHint()
			drawTeam()
		end
		mini.Visible = not panel.Visible
		bindPad(panel.Visible and Input.mode() == "gamepad")
	end)
	Input.Changed.Event:Connect(function(mode)
		if panel.Visible then
			updateHint()
			bindPad(mode == "gamepad")
		end
	end)

	-- Cada segundo: los lugares que se mueven, los destellos que se apagan, las distancias
	task.spawn(function()
		while true do
			task.wait(1)
			for place in places do
				places[place] = placePos(place)
			end
			local now = os.clock()
			for i = #flashes, 1, -1 do
				if now - flashes[i].t > FLASH_LIFE then
					table.remove(flashes, i)
					dirty = true
				end
			end
			if zone and now > zone.untilT then
				zone = nil
				dirty = true
			end
			if panel.Visible then
				dirty = true -- los destellos se desvanecen
				drawTeam()
			end
			local root = rootOf(player)
			for _, p in pins do
				p.dist.Text = if root then string.format("%d m", math.floor((p.att.WorldPosition - root.Position).Magnitude)) else ""
			end
		end
	end)

	RunService.RenderStepped:Connect(function(dt)
		if not panel.Visible then
			drawMini()
			return
		end
		if dirty then
			redraw()
		end
		drawPeople()
		cursor.Visible = Input.mode() == "gamepad" and not Ui.isCursorActive()
		local move = if stick.Magnitude >= stickRight.Magnitude then stick else stickRight
		if move.Magnitude > 0.15 then
			cursorUV += move * CURSOR_SPEED * dt
			cursorUV = Vector2.new(math.clamp(cursorUV.X, 0, 1), math.clamp(cursorUV.Y, 0, 1))
		end
		cursor.Position = UDim2.fromScale(cursorUV.X, cursorUV.Y)
	end)
end

return MapUi
