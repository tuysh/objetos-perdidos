-- Tablero de mapa: marcadores, posición propia y la zona borrosa del noticiero (Televisores).
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Ui = require(ReplicatedStorage.Common.Ui)

local player = Players.LocalPlayer
local MapUi = {}

local SIZE = Config.MAP_SIZE
local panel, map, layer, selfDot, zone
local zoneUntil = 0
local markers = {}

local function toMap(x: number, z: number): UDim2
	return UDim2.fromScale(x / SIZE + 0.5, z / SIZE + 0.5)
end

local function redraw()
	layer:ClearAllChildren()
	for i, marker in markers do
		local dot = Ui.label({
			Text = tostring(i),
			Size = UDim2.fromOffset(18, 18),
			AnchorPoint = Vector2.new(0.5, 0.5),
			Position = toMap(marker.x, marker.z),
			BackgroundTransparency = 0,
			BackgroundColor3 = Color3.fromRGB(226, 80, 120),
			Font = Enum.Font.FredokaOne,
			ZIndex = 3,
		}, layer)
		Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, dot)
	end
end

local function onClick(input: InputObject)
	if input.UserInputType ~= Enum.UserInputType.MouseButton1 and input.UserInputType ~= Enum.UserInputType.Touch then
		return
	end
	local rel = Vector2.new(input.Position.X, input.Position.Y) - map.AbsolutePosition
	-- Clic sobre un marcador existente lo elimina
	for i, marker in markers do
		local u, v = marker.x / SIZE + 0.5, marker.z / SIZE + 0.5
		if (Vector2.new(u, v) * map.AbsoluteSize - rel).Magnitude <= 10 then
			Remotes.RemoveMarker:FireServer(i)
			return
		end
	end
	local u, v = rel.X / map.AbsoluteSize.X, rel.Y / map.AbsoluteSize.Y
	if u >= 0 and u <= 1 and v >= 0 and v <= 1 then
		Remotes.AddMarker:FireServer((u - 0.5) * SIZE, (v - 0.5) * SIZE)
	end
end

function MapUi.start()
	local gui = Ui.screen("MapUi")
	panel = Ui.panel(gui, "Mapa (toca: marcar / toca marca: borrar)", Vector2.new(560, 560))
	map = Ui.new("Frame", {
		Size = UDim2.new(1, -20, 1, -56),
		Position = UDim2.new(0.5, 0, 0, 48),
		AnchorPoint = Vector2.new(0.5, 0),
		BackgroundColor3 = Color3.fromRGB(206, 228, 190), -- prado pastel
		ClipsDescendants = true,
	}, panel)
	Ui.new("UIAspectRatioConstraint", { AspectRatio = 1 }, map)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 10) }, map)
	Ui.new("UIStroke", { Color = Color3.fromRGB(255, 240, 246), Thickness = 3 }, map)
	for i = 1, 7 do -- cuadrícula tenue, como papel de mapa
		for _, vertical in { true, false } do
			Ui.new("Frame", {
				Size = if vertical then UDim2.new(0, 1, 1, 0) else UDim2.new(1, 0, 0, 1),
				Position = if vertical then UDim2.fromScale(i / 8, 0) else UDim2.fromScale(0, i / 8),
				BackgroundColor3 = Color3.fromRGB(255, 255, 255),
				BackgroundTransparency = 0.55,
				BorderSizePixel = 0,
			}, map)
		end
	end
	local refuge = Ui.new("Frame", {
		Size = UDim2.fromScale(Config.REFUGE_RADIUS * 2 / SIZE, Config.REFUGE_RADIUS * 2 / SIZE),
		AnchorPoint = Vector2.new(0.5, 0.5),
		Position = UDim2.fromScale(0.5, 0.5),
		BackgroundColor3 = Color3.fromRGB(255, 196, 216),
	}, map)
	Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, refuge)
	Ui.new("UIStroke", { Color = Color3.fromRGB(230, 110, 160), Thickness = 2 }, refuge)
	layer = Ui.new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1 }, map)
	selfDot = Ui.new("Frame", {
		Size = UDim2.fromOffset(10, 10),
		AnchorPoint = Vector2.new(0.5, 0.5),
		BackgroundColor3 = Color3.fromRGB(90, 150, 255),
		ZIndex = 4,
	}, map)
	Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, selfDot)
	Ui.new("UIStroke", { Color = Color3.new(1, 1, 1), Thickness = 2 }, selfDot)
	map.InputBegan:Connect(onClick)
	-- Zona que marcó el noticiero: un círculo borroso que se apaga en `seconds`
	zone = Ui.new("Frame", {
		AnchorPoint = Vector2.new(0.5, 0.5),
		BackgroundColor3 = Color3.fromRGB(255, 214, 90),
		BackgroundTransparency = 0.55,
		Visible = false,
		ZIndex = 2,
	}, map)
	Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, zone)
	Ui.new("UIStroke", { Color = Color3.fromRGB(255, 240, 200), Thickness = 2, Transparency = 0.3 }, zone)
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
	RunService.RenderStepped:Connect(function()
		if zone.Visible and os.clock() > zoneUntil then
			zone.Visible = false
		end
		local root = panel.Visible and player.Character and player.Character:FindFirstChild("HumanoidRootPart")
		selfDot.Visible = root ~= nil
		if root then
			selfDot.Position = toMap(root.Position.X, root.Position.Z)
		end
	end)
end

return MapUi
