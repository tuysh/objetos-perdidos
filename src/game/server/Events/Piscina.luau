-- Piscina llena al amanecer (6.2): la piscina vacía amanece llena de agua oscura. Algo brilla al
-- fondo; bajo el agua pierdes EVENT.Piscina.damage de salud por segundo. Premio: raro garantizado +
-- 50 % de objeto perdido (cuenta para la piedad). Fragmento "la_piscina"; bajar al fondo = Verdad +10.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Copy = require(ReplicatedStorage.Shared.Story.EventCopy)
local EventProps = require(ReplicatedStorage.Shared.Appearances.EventProps)
local MapIcons = require(ReplicatedStorage.Shared.MapIcons)

local Event = {}

local function server(name: string)
	return require(script.Parent.Parent[name])
end

local folder: Folder? = nil
local water: BasePart? = nil
local running = false

local function inside(part: BasePart, pos: Vector3): boolean
	local rel = part.CFrame:PointToObjectSpace(pos)
	local h = part.Size / 2
	return math.abs(rel.X) <= h.X and math.abs(rel.Z) <= h.Z and rel.Y <= h.Y + 1.5
end

function Event.eligible(): boolean
	return #server("Liminal").pools() > 0
end

function Event.start(ctx)
	local pools = server("Liminal").pools()
	if #pools == 0 then
		return
	end
	local cf = pools[ctx.rng:NextInteger(1, #pools)]
	folder = Instance.new("Folder")
	folder.Name = "PiscinaLlena"
	folder.Parent = workspace
	local w, shine = EventProps.poolWater(cf * CFrame.new(0, 0.2, 0), Vector3.new(13, 1.4, 9), folder :: Folder)
	water = w
	MapIcons.add(w, "pool")
	local prompt = Instance.new("ProximityPrompt")
	prompt.ActionText = "Sacar lo que brilla"
	prompt.HoldDuration = 2.5 -- bajo el agua: te cuesta salud
	prompt.RequiresLineOfSight = false
	prompt.MaxActivationDistance = 6
	prompt.Parent = shine
	prompt.Triggered:Connect(function(player)
		if not shine.Parent then
			return
		end
		shine:Destroy()
		local Run = server("Run")
		local at = cf.Position + Vector3.new(0, 1, 0)
		server("Digging").giveItem(player, "rare", at)
		if math.random() < Config.EVENT.Piscina.lostChance then
			server("Digging").grantLost(player, at, "piscina")
		end
		Run.addMeter(10)
		Run.fragment("la_piscina")
		Remotes.Notify:FireClient(player, Copy.lines.poolPrize)
	end)
	running = true
	local warned = {}
	task.spawn(function()
		while running do
			local dt = task.wait(0.5)
			for _, player in Players:GetPlayers() do
				local character = player.Character
				local root = character and character:FindFirstChild("HumanoidRootPart")
				local humanoid = character and character:FindFirstChildOfClass("Humanoid")
				if water and root and humanoid and humanoid.Health > 0 and inside(water, root.Position) then
					if not warned[player] then
						warned[player] = true
						Remotes.Notify:FireClient(player, Copy.lines.poolDive)
					end
					character:SetAttribute("LastHit", "Agua")
					humanoid:TakeDamage(Config.EVENT.Piscina.damage * dt)
				end
			end
		end
	end)
end

function Event.stop()
	running = false
	water = nil
	if folder then
		folder:Destroy()
		folder = nil
	end
end

return Event
