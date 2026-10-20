-- Mesa para tres (6.2): la mesa del refugio amanece puesta para tres. Quitar el tercer plato (se
-- vende en 80, Víctima +10) o dejarlo (a mediodía Eco trae un objeto raro, Verdad +10).
-- Fragmento "mesa_tres" en cuanto se decide.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Copy = require(ReplicatedStorage.Shared.Story.EventCopy)
local RefugeLook = require(ReplicatedStorage.Shared.Appearances.Refuge)

local Event = {}

local function server(name: string)
	return require(script.Parent.Parent[name])
end

local folder: Folder? = nil
local decided = false

function Event.start()
	local World = server("World")
	local tbl = World.solTable
	if not tbl then
		return
	end
	decided = false
	folder = Instance.new("Folder")
	folder.Name = "MesaParaTres"
	folder.Parent = workspace
	local third
	for i, cf in tbl.plates do
		local hit = RefugeLook.plate(cf, folder :: Folder)
		if i == 3 then
			third = hit
		end
	end
	local prompt = Instance.new("ProximityPrompt")
	prompt.ActionText = "Quitar el tercer plato"
	prompt.HoldDuration = 0.5
	prompt.RequiresLineOfSight = false
	prompt.MaxActivationDistance = 8
	prompt.UIOffset = Vector2.new(0, -72)
	prompt.Parent = third
	prompt.Triggered:Connect(function(player)
		if decided then
			return
		end
		local item = Config.getItem("Plato")
		if not item or not server("PlayerData").addToBag(player, { id = item.id, name = item.name, value = Config.EVENT.MesaTres.plateValue, tier = "fixed" }) then
			Remotes.DigResult:FireClient(player, "bagfull")
			return
		end
		decided = true
		prompt:Destroy()
		if folder then
			folder:Destroy()
			folder = nil
		end
		local Run = server("Run")
		Run.addMeter(-10)
		Run.fragment("mesa_tres")
		Remotes.Notify:FireAllClients(Copy.lines.plateTaken)
	end)
	-- Mediodía: si el plato sigue ahí, Eco trae algo raro
	local DayNight = server("DayNight")
	task.spawn(function()
		while not decided and DayNight.getPhase() == "Day" and DayNight.progress() < 0.5 do
			task.wait(1)
		end
		if decided or DayNight.getPhase() ~= "Day" then
			return
		end
		decided = true
		for _, player in Players:GetPlayers() do
			server("Companion").bring(player, "rare")
		end
		local Run = server("Run")
		Run.addMeter(10)
		Run.fragment("mesa_tres")
		Remotes.Notify:FireAllClients(Copy.lines.plateLeft)
	end)
end

function Event.stop()
	decided = true
	if folder then
		folder:Destroy()
		folder = nil
	end
end

return Event
