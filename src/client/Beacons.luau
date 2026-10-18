-- Faros nocturnos: columna de luz visible a lo lejos cerca de un objeto perdido. Se apagan al amanecer.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Remotes = require(ReplicatedStorage.Shared.Remotes)

local Beacons = {}

local folder = Instance.new("Folder")
folder.Name = "Beacons"
folder.Parent = workspace

local COLOR = Color3.fromRGB(255, 210, 120)
local HEIGHT = 60

local function beacon(pos: Vector3)
	local beam = Instance.new("Part")
	beam.Anchored = true
	beam.CanCollide = false
	beam.CanQuery = false
	beam.CastShadow = false
	beam.Material = Enum.Material.Neon
	beam.Color = COLOR
	beam.Transparency = 0.5
	beam.Size = Vector3.new(3, HEIGHT, 3)
	beam.Position = pos + Vector3.new(0, HEIGHT / 2, 0)
	beam.Parent = folder

	local orb = beam:Clone()
	orb.Shape = Enum.PartType.Ball
	orb.Transparency = 0.2
	orb.Size = Vector3.new(2, 2, 2)
	orb.Position = pos + Vector3.new(0, 1, 0)
	orb.Parent = folder
	local light = Instance.new("PointLight")
	light.Color = COLOR
	light.Range = 24
	light.Brightness = 3
	light.Parent = orb
end

function Beacons.start()
	Remotes.Beacon.OnClientEvent:Connect(function(pos)
		if typeof(pos) == "Vector3" then
			beacon(pos)
		end
	end)
	workspace:GetAttributeChangedSignal("Phase"):Connect(function()
		if workspace:GetAttribute("Phase") == "Day" then
			folder:ClearAllChildren()
		end
	end)
end

return Beacons
