-- Destellos nocturnos: un brillo breve, como una estrella, en la dirección de un objeto perdido.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")
local Remotes = require(ReplicatedStorage.Shared.Remotes)

local Beacons = {}

local folder = Instance.new("Folder")
folder.Name = "Beacons"
folder.Parent = workspace

local COLOR = Color3.fromRGB(255, 235, 170)

local function flash(pos: Vector3)
	local anchor = Instance.new("Part")
	anchor.Anchored = true
	anchor.CanCollide = false
	anchor.CanQuery = false
	anchor.Transparency = 1
	anchor.Size = Vector3.new(1, 1, 1)
	anchor.Position = pos + Vector3.new(0, 6, 0)
	anchor.Parent = folder

	local gui = Instance.new("BillboardGui")
	gui.AlwaysOnTop = true
	gui.LightInfluence = 0
	gui.Size = UDim2.fromOffset(48, 48)
	gui.MaxDistance = 2000
	gui.Parent = anchor

	local star = Instance.new("TextLabel")
	star.BackgroundTransparency = 1
	star.Size = UDim2.fromScale(1, 1)
	star.Text = "✦"
	star.TextScaled = true
	star.TextColor3 = COLOR
	star.Font = Enum.Font.GothamBold
	star.TextTransparency = 1
	star.Parent = gui

	local fadeIn = TweenService:Create(star, TweenInfo.new(0.25), { TextTransparency = 0 })
	local growIn = TweenService:Create(gui, TweenInfo.new(0.25), { Size = UDim2.fromOffset(72, 72) })
	local fadeOut = TweenService:Create(star, TweenInfo.new(0.9), { TextTransparency = 1 })
	local shrink = TweenService:Create(gui, TweenInfo.new(0.9), { Size = UDim2.fromOffset(20, 20) })

	task.spawn(function()
		fadeIn:Play()
		growIn:Play()
		fadeIn.Completed:Wait()
		task.wait(0.3)
		fadeOut:Play()
		shrink:Play()
		shrink.Completed:Wait()
		anchor:Destroy()
	end)
end

function Beacons.start()
	Remotes.Beacon.OnClientEvent:Connect(function(pos)
		if typeof(pos) == "Vector3" then
			flash(pos)
		end
	end)
end

return Beacons
