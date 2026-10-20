-- El día que no termina (6.2): no hay noche; el día dura el doble y la luz quema
-- (EVENT.DiaSinFin.burn de daño por segundo fuera de la sombra; ×1.5 con Verdad). El refugio es
-- sombra. Cuenta como noche sobrevivida con bono ×1.5; venta ×1.25 ese día. Fragmento "luz_quema".
local Players = game:GetService("Players")
local Lighting = game:GetService("Lighting")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Copy = require(ReplicatedStorage.Shared.Story.EventCopy)

local Event = {}

local function server(name: string)
	return require(script.Parent.Parent[name])
end

local running = false

-- ¿Algo tapa el sol sobre este jugador?
local function shaded(character: Model, root: BasePart): boolean
	if Config.isInRefuge(root.Position) then
		return true
	end
	local params = RaycastParams.new()
	params.FilterType = Enum.RaycastFilterType.Exclude
	params.FilterDescendantsInstances = { character }
	local sun = Lighting:GetSunDirection()
	return workspace:Raycast(root.Position + Vector3.new(0, 1.5, 0), sun * 400, params) ~= nil
end

function Event.start()
	local cfg = Config.EVENT.DiaSinFin
	local Run = server("Run")
	server("DayNight").endlessDay(cfg.lengthMult)
	Run.dayFlag("sellMult", cfg.sellMult)
	Run.dayFlag("dawnMult", cfg.bonusMult)
	Run.fragment("luz_quema")
	Remotes.Notify:FireAllClients(Copy.lines.burnStart)
	running = true
	task.spawn(function()
		while running do
			local dt = task.wait(0.5)
			local burn = cfg.burn * (if Run.isTruth() then Config.TRUTH_BURN_MULT else 1)
			for _, player in Players:GetPlayers() do
				local character = player.Character
				local root = character and character:FindFirstChild("HumanoidRootPart") :: BasePart?
				local humanoid = character and character:FindFirstChildOfClass("Humanoid")
				if root and humanoid and humanoid.Health > 0 then
					local hot = not shaded(character, root)
					if hot then
						character:SetAttribute("LastHit", "Luz")
						humanoid:TakeDamage(burn * dt)
					end
					if (player:GetAttribute("Burning") == true) ~= hot then
						player:SetAttribute("Burning", hot)
						if hot then
							Remotes.Notify:FireClient(player, Copy.lines.burning)
						end
					end
				end
			end
		end
	end)
end

function Event.stop()
	running = false
	for _, player in Players:GetPlayers() do
		player:SetAttribute("Burning", nil)
	end
end

return Event
