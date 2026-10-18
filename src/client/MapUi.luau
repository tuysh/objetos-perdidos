-- Tablero de mapa: marcadores, posición propia y brillos nocturnos.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Ui = require(script.Parent.Ui)

local player = Players.LocalPlayer
local MapUi = {}

local SIZE = Config.MAP_SIZE
local panel, map, layer, selfDot
local markers = {}
local glimmers = {} -- ángulos recibidos en esta sesión

local function toMap(x: number, z: number): UDim2
	return UDim2.fromScale(x / SIZE + 0.5, z / SIZE + 0.5)
end

local function redraw()
	layer:ClearAllChildren()
	for i, angle in glimmers do
		-- Líneas desde el centro; las más viejas se desvanecen
		local length = 0.5
		Ui.new("Frame", {
			Size = UDim2.new(length, 0, 0, 3),
			AnchorPoint = Vector2.new(0.5, 0.5),
			Position = UDim2.fromScale(0.5 + math.cos(angle) * length / 2, 0.5 + math.sin(angle) * length / 2),
			Rotation = math.deg(angle),
			BackgroundColor3 = Color3.fromRGB(255, 230, 120),
			BackgroundTransparency = math.min(0.75, (#glimmers - i) * 0.12),
			BorderSizePixel = 0,
		}, layer)
	end
	for i, marker in markers do
		local dot = Ui.label({
			Text = tostring(i),
			Size = UDim2.fromOffset(18, 18),
			AnchorPoint = Vector2.new(0.5, 0.5),
			Position = toMap(marker.x, marker.z),
			BackgroundTransparency = 0,
			BackgroundColor3 = Color3.fromRGB(220, 60, 60),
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
	panel = Ui.panel(gui, "Mapa (clic: marcar / clic en marca: borrar)", UDim2.fromScale(0.6, 0.8))
	map = Ui.new("Frame", {
		Size = UDim2.new(1, -20, 1, -56),
		Position = UDim2.new(0.5, 0, 0, 46),
		AnchorPoint = Vector2.new(0.5, 0),
		BackgroundColor3 = Color3.fromRGB(60, 70, 55),
		ClipsDescendants = true,
	}, panel)
	Ui.new("UIAspectRatioConstraint", { AspectRatio = 1 }, map)
	local refuge = Ui.new("Frame", {
		Size = UDim2.fromScale(Config.REFUGE_RADIUS * 2 / SIZE, Config.REFUGE_RADIUS * 2 / SIZE),
		AnchorPoint = Vector2.new(0.5, 0.5),
		Position = UDim2.fromScale(0.5, 0.5),
		BackgroundColor3 = Color3.fromRGB(200, 190, 150),
	}, map)
	Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, refuge)
	layer = Ui.new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1 }, map)
	selfDot = Ui.new("Frame", {
		Size = UDim2.fromOffset(10, 10),
		AnchorPoint = Vector2.new(0.5, 0.5),
		BackgroundColor3 = Color3.fromRGB(80, 160, 255),
		ZIndex = 4,
	}, map)
	Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, selfDot)
	map.InputBegan:Connect(onClick)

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
	Remotes.Glimmer.OnClientEvent:Connect(function(angle)
		if typeof(angle) == "number" and angle == angle then
			table.insert(glimmers, angle)
			redraw()
		end
	end)
	RunService.RenderStepped:Connect(function()
		local root = panel.Visible and player.Character and player.Character:FindFirstChild("HumanoidRootPart")
		selfDot.Visible = root ~= nil
		if root then
			selfDot.Position = toMap(root.Position.X, root.Position.Z)
		end
	end)
end

return MapUi
