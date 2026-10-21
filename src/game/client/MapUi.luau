-- Tablero de mapa: marcadores, posición propia y la zona borrosa del noticiero (Televisores).
--   Ratón / táctil: clic para marcar, clic en una marca para borrarla.
--   Mando: un cursor que se mueve con el stick izquierdo; A marca o borra; B cierra.
local ContextActionService = game:GetService("ContextActionService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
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
local CURSOR_SPEED = 0.55 -- fracción del mapa por segundo con el stick al fondo
local panel, map, layer, selfDot, zone, cursor, hint
local zoneUntil = 0
local markers = {}
local stick = Vector2.zero
local cursorUV = Vector2.new(0.5, 0.5)

local function toMap(x: number, z: number): UDim2
	return UDim2.fromScale(x / SIZE + 0.5, z / SIZE + 0.5)
end

local function redraw()
	layer:ClearAllChildren()
	for i, marker in markers do
		local dot = Ui.label({
			Text = tostring(i),
			Size = UDim2.fromOffset(22, 22),
			AnchorPoint = Vector2.new(0.5, 0.5),
			Position = toMap(marker.x, marker.z),
			BackgroundTransparency = 0,
			BackgroundColor3 = C.rose,
			TextColor3 = C.paper,
			FontFace = Theme.font.bodyBold,
			ZIndex = 3,
		}, layer)
		Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, dot)
		Ui.new("UIStroke", { Color = C.ink, Thickness = 1.5 }, dot)
	end
end

-- Marca en (u, v) del mapa, o borra la marca que esté encima.
local function mark(uv: Vector2)
	for i, marker in markers do
		local m = Vector2.new(marker.x / SIZE + 0.5, marker.z / SIZE + 0.5)
		if ((m - uv) * map.AbsoluteSize).Magnitude <= 12 then
			Remotes.RemoveMarker:FireServer(i)
			Sfx.play("ui.back", { volume = 0.4 })
			return
		end
	end
	if uv.X >= 0 and uv.X <= 1 and uv.Y >= 0 and uv.Y <= 1 then
		Remotes.AddMarker:FireServer((uv.X - 0.5) * SIZE, (uv.Y - 0.5) * SIZE)
		Sfx.play("ui.tick", { volume = 0.5 })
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
	cursor.Visible = mode == "gamepad"
end

-- Con el mapa abierto y mando: el stick mueve el cursor (no al personaje) y A marca.
local function bindPad(on: boolean)
	if not on then
		ContextActionService:UnbindAction("MapCursor")
		stick = Vector2.zero
		return
	end
	ContextActionService:BindActionAtPriority("MapCursor", function(_, state, input)
		if input.KeyCode == Enum.KeyCode.Thumbstick1 then
			local p = input.Position
			stick = if state == Enum.UserInputState.End then Vector2.zero else Vector2.new(p.X, -p.Y)
		elseif input.KeyCode == Enum.KeyCode.ButtonA and state == Enum.UserInputState.Begin then
			mark(cursorUV)
		end
		return Enum.ContextActionResult.Sink
	end, false, 3000, Enum.KeyCode.Thumbstick1, Enum.KeyCode.ButtonA)
end

function MapUi.start()
	local gui = Ui.screen("MapUi")
	panel = Ui.panel(gui, T.title, Vector2.new(580, 620), { select = false })
	hint = Ui.label({
		Size = UDim2.new(1, -24, 0, 20),
		Position = UDim2.new(0, 12, 1, -28),
		TextColor3 = C.inkSoft,
		FontFace = Theme.font.bodyBold,
	}, panel)
	map = Ui.new("Frame", {
		Size = UDim2.new(1, -24, 1, -96),
		Position = UDim2.new(0.5, 0, 0, 58),
		AnchorPoint = Vector2.new(0.5, 0),
		BackgroundColor3 = Color3.fromRGB(176, 226, 168), -- el pasto, como en el campo
		ClipsDescendants = true,
		Active = true,
	}, panel)
	Ui.new("UIAspectRatioConstraint", { AspectRatio = 1 }, map)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 12) }, map)
	Ui.new("UIStroke", { Color = C.ink, Thickness = 2.5 }, map)
	Ui.new("UIGradient", { Color = ColorSequence.new(Color3.fromRGB(255, 255, 255), Color3.fromRGB(226, 240, 220)), Rotation = 45 }, map)
	for i = 1, 7 do -- cuadrícula tenue, como papel de mapa
		for _, vertical in { true, false } do
			Ui.new("Frame", {
				Size = if vertical then UDim2.new(0, 1, 1, 0) else UDim2.new(1, 0, 0, 1),
				Position = if vertical then UDim2.fromScale(i / 8, 0) else UDim2.fromScale(0, i / 8),
				BackgroundColor3 = Color3.fromRGB(255, 255, 255),
				BackgroundTransparency = 0.45,
				BorderSizePixel = 0,
			}, map)
		end
	end
	local refuge = Ui.new("Frame", {
		Size = UDim2.fromScale(Config.REFUGE_RADIUS * 2 / SIZE, Config.REFUGE_RADIUS * 2 / SIZE),
		AnchorPoint = Vector2.new(0.5, 0.5),
		Position = UDim2.fromScale(0.5, 0.5),
		BackgroundColor3 = C.pink,
	}, map)
	Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, refuge)
	Ui.new("UIStroke", { Color = C.rose, Thickness = 2 }, refuge)
	layer = Ui.new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1 }, map)
	selfDot = Ui.new("Frame", {
		Size = UDim2.fromOffset(12, 12),
		AnchorPoint = Vector2.new(0.5, 0.5),
		BackgroundColor3 = C.sky,
		ZIndex = 4,
	}, map)
	Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, selfDot)
	Ui.new("UIStroke", { Color = C.ink, Thickness = 2 }, selfDot)
	map.InputBegan:Connect(onClick)
	-- Zona que marcó el noticiero: un círculo borroso que se apaga en `seconds`
	zone = Ui.new("Frame", {
		AnchorPoint = Vector2.new(0.5, 0.5),
		BackgroundColor3 = C.butter,
		BackgroundTransparency = 0.5,
		Visible = false,
		ZIndex = 2,
	}, map)
	Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, zone)
	Ui.new("UIStroke", { Color = C.warn, Thickness = 2, Transparency = 0.3 }, zone)
	-- Cursor del mando: una mira de tinta
	cursor = Ui.new("Frame", { Size = UDim2.fromOffset(26, 26), AnchorPoint = Vector2.new(0.5, 0.5), BackgroundTransparency = 1, ZIndex = 6, Visible = false }, map)
	for _, bar in { UDim2.fromOffset(26, 3), UDim2.fromOffset(3, 26) } do
		Ui.new("Frame", { Size = bar, AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), BackgroundColor3 = C.ink, BorderSizePixel = 0, ZIndex = 6 }, cursor)
	end
	local ring = Ui.new("Frame", { Size = UDim2.fromOffset(14, 14), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), BackgroundTransparency = 1, ZIndex = 6 }, cursor)
	Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, ring)
	Ui.new("UIStroke", { Color = C.rose, Thickness = 2.5 }, ring)

	Remotes.MapZone.OnClientEvent:Connect(function(pos, radius, seconds)
		if typeof(pos) ~= "Vector3" or type(radius) ~= "number" or type(seconds) ~= "number" then
			return
		end
		zone.Position = toMap(pos.X, pos.Z)
		zone.Size = UDim2.fromScale(radius * 2 / SIZE, radius * 2 / SIZE)
		zone.Visible = true
		zoneUntil = os.clock() + seconds
		redraw()
		panel.Visible = true
	end)
	Remotes.OpenMap.OnClientEvent:Connect(function()
		redraw()
		panel.Visible = true
	end)
	Remotes.Markers.OnClientEvent:Connect(function(list)
		markers = {}
		if typeof(list) == "table" then
			for _, m in list do
				if typeof(m) == "table" and typeof(m.x) == "number" and typeof(m.z) == "number" then
					table.insert(markers, m)
				end
			end
		end
		redraw()
	end)
	panel:GetPropertyChangedSignal("Visible"):Connect(function()
		if panel.Visible then
			-- el cursor empieza donde estás
			local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
			cursorUV = if root then Vector2.new(math.clamp(root.Position.X / SIZE + 0.5, 0, 1), math.clamp(root.Position.Z / SIZE + 0.5, 0, 1)) else Vector2.new(0.5, 0.5)
			updateHint()
		end
		bindPad(panel.Visible and Input.mode() == "gamepad")
	end)
	Input.Changed.Event:Connect(function(mode)
		if panel.Visible then
			updateHint()
			bindPad(mode == "gamepad")
		end
	end)
	RunService.RenderStepped:Connect(function(dt)
		if zone.Visible and os.clock() > zoneUntil then
			zone.Visible = false
		end
		if not panel.Visible then
			return
		end
		if stick.Magnitude > 0.15 then
			cursorUV += stick * CURSOR_SPEED * dt
			cursorUV = Vector2.new(math.clamp(cursorUV.X, 0, 1), math.clamp(cursorUV.Y, 0, 1))
		end
		cursor.Position = UDim2.fromScale(cursorUV.X, cursorUV.Y)
		local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
		selfDot.Visible = root ~= nil
		if root then
			selfDot.Position = toMap(root.Position.X, root.Position.Z)
		end
	end)
end

return MapUi
