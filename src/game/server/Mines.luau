-- Minas: aparecen cada día desde MINES_FROM_DAY, explotan al pisarlas.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerScriptService = game:GetService("ServerScriptService")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Collection = require(ServerScriptService.Common.Collection)
local DayNight = require(script.Parent.DayNight)
local TerrainGen = require(script.Parent.TerrainGen)
local LowPoly = require(ReplicatedStorage.Common.LowPoly)
local DigLook = require(ReplicatedStorage.Shared.Appearances.Dig)
local Sfx = require(ReplicatedStorage.Common.Sfx)

local Mines = {}

-- mine = { pos = Vector3, model = Model, led = Part }
local mines = {}
local folder = Instance.new("Folder")
folder.Name = "Mines"
folder.Parent = workspace

local function clearMines()
	for _, mine in mines do
		mine.model:Destroy()
	end
	table.clear(mines)
end

local function makePart(size: Vector3, color: Color3, pos: Vector3, parent: Instance): Part
	local part = Instance.new("Part")
	part.Anchored = true
	part.CanCollide = false
	part.CanQuery = false
	part.CanTouch = false
	part.Size = size
	part.Color = color
	part.Position = pos
	part.Parent = parent
	return part
end

local function spawnMine()
	local half = Config.MAP_SIZE / 2 - Config.MAP_MARGIN
	local x, z
	repeat
		x, z = math.random(-half, half), math.random(-half, half)
	until (Vector3.new(x, 0, z) - Config.REFUGE_CENTER).Magnitude >= Config.REFUGE_RADIUS + 15
	local y = TerrainGen.groundAt(x, z) + 0.1
	local model = Instance.new("Model")
	model.Name = "Mine"
	-- Placa hexagonal medio escondida en el pasto, con un botón y un led en rombo
	local plate = { Color = Color3.fromRGB(96, 84, 106), Material = Enum.Material.Metal, Transparency = 0.55, Parent = model }
	LowPoly.frustum(CFrame.new(x, y, z), 6, 1.25, 1.1, 0.3, plate, true)
	LowPoly.frustum(CFrame.new(x, y + 0.2, z), 6, 0.5, 0.4, 0.15, plate, true)
	local led = makePart(Vector3.one * 0.25, Color3.fromRGB(255, 40, 80), Vector3.new(x, y + 0.35, z), model)
	led.CFrame *= CFrame.Angles(math.rad(45), 0, math.rad(45))
	led.Material = Enum.Material.Neon
	model.Parent = folder
	table.insert(mines, { pos = Vector3.new(x, y, z), model = model, led = led })
end

local function explode(mine, player: Player, humanoid: Humanoid)
	DigLook.blast(mine.pos, folder)
	Sfx.at(mine.pos, "mine.blast", { volume = 1.5, max = 220 })
	if player.Character then
		player.Character:SetAttribute("LastHit", "Mina")
	end
	Collection.award(player, "mina")
	humanoid:TakeDamage(humanoid.MaxHealth * Config.MINE_DAMAGE_FRACTION)
	Remotes.Notify:FireClient(player, "¡Pisaste una mina!")
	mine.model:Destroy()
	table.remove(mines, table.find(mines, mine))
end

function Mines.start()
	DayNight.DayStarted.Event:Connect(function()
		local day = DayNight.getDay()
		if day < Config.MINES_FROM_DAY then
			return
		end
		clearMines()
		local count = math.min(Config.MINES_MAX, Config.MINES_BASE + Config.MINES_PER_DAY * (day - Config.MINES_FROM_DAY))
		for _ = 1, count do
			spawnMine()
		end
		Remotes.Notify:FireAllClients("Algo enterraron anoche. Mira dónde pisas.")
	end)

	task.spawn(function()
		local tick = 0
		while true do
			task.wait(0.15)
			tick += 1
			if tick % 7 == 0 then -- ~1s
				for _, mine in mines do
					mine.led.Transparency = if mine.led.Transparency == 0 then 1 else 0
				end
			end
			for _, player in Players:GetPlayers() do
				local char = player.Character
				local root = char and char:FindFirstChild("HumanoidRootPart")
				local humanoid = char and char:FindFirstChildOfClass("Humanoid")
				if root and humanoid and humanoid.Health > 0 then
					for _, mine in table.clone(mines) do
						local d = root.Position - mine.pos
						if Vector3.new(d.X, 0, d.Z).Magnitude <= Config.MINE_RADIUS and math.abs(d.Y) < 4 then
							explode(mine, player, humanoid)
							break
						end
					end
				end
			end
		end
	end)
end

return Mines
