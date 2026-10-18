-- Ambiente liminal: atmósfera, tinte y props vacíos y raros esparcidos por el mapa.
local Lighting = game:GetService("Lighting")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage.Shared.Config)
local TerrainGen = require(script.Parent.TerrainGen)

local Liminal = {}

local PROP_COUNT = 30
local WALL = Color3.fromRGB(226, 214, 140)
local BASE = Color3.fromRGB(120, 105, 60)
local DOOR = Color3.fromRGB(150, 120, 80)

local folder = Instance.new("Folder")
folder.Name = "Liminal"
folder.Parent = workspace
local lamps = {} -- { light = SurfaceLight, panel = Part }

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
	part(m, cf, Vector3.new(0, 1.6, 0), Vector3.new(2, 0.3, 2), c)
	part(m, cf, Vector3.new(0, 3, -0.85), Vector3.new(2, 2.6, 0.3), c)
	for _, sx in { -0.8, 0.8 } do
		for _, sz in { -0.8, 0.8 } do
			part(m, cf, Vector3.new(sx, 0.75, sz), Vector3.new(0.2, 1.5, 0.2), c)
		end
	end
end

local function exitDoor(m: Model, cf: CFrame)
	frame(m, cf, 4, 7)
	part(m, cf, Vector3.new(0, 3.5, 0), Vector3.new(4, 7, 0.3), DOOR)
	local sign = part(m, cf, Vector3.new(0, 7.9, -0.2), Vector3.new(1.6, 0.6, 0.2), Color3.fromRGB(10, 40, 10))
	local gui = Instance.new("SurfaceGui")
	gui.Face = Enum.NormalId.Back
	gui.Parent = sign
	local label = Instance.new("TextLabel")
	label.Size = UDim2.fromScale(1, 1)
	label.BackgroundTransparency = 1
	label.Text = "EXIT"
	label.TextColor3 = Color3.fromRGB(60, 255, 90)
	label.TextScaled = true
	label.Font = Enum.Font.GothamBold
	label.Parent = gui
end

local PROPS = { emptyDoor, wallFragment, carpet, lamp, chair, exitDoor }

local function flickerLoop()
	while true do
		task.wait(math.random(2, 6))
		local l = #lamps > 0 and lamps[math.random(#lamps)]
		if l then
			for _ = 1, math.random(2, 4) do
				l.light.Enabled = false
				l.panel.Material = Enum.Material.SmoothPlastic
				task.wait(0.05 + math.random() * 0.1)
				l.light.Enabled = true
				l.panel.Material = Enum.Material.Neon
				task.wait(0.05 + math.random() * 0.15)
			end
		end
	end
end

function Liminal.start()
	local atmo = Instance.new("Atmosphere")
	atmo.Density = 0.35
	atmo.Haze = 2
	atmo.Color = Color3.fromRGB(235, 225, 170)
	atmo.Decay = Color3.fromRGB(140, 140, 130)
	atmo.Parent = Lighting

	local tint = Instance.new("ColorCorrectionEffect")
	tint.Name = "LiminalTint"
	tint.TintColor = Color3.fromRGB(255, 248, 215)
	tint.Saturation = -0.15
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

	task.spawn(flickerLoop)
end

return Liminal
