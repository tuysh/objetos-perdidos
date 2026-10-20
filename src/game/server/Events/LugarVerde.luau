-- Lugar verde (6.1): un parche de pasto demasiado verde. Cavar ahí toma 6 golpes y se oye una
-- respiración bajo la tierra. Con 1+ días sin objeto: objeto perdido garantizado; si no, un raro.
-- Fragmento "pasto_verde", Verdad +5. Petición NoGreen del visitante: no cavar aquí este día.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Copy = require(ReplicatedStorage.Shared.Story.EventCopy)
local EventProps = require(ReplicatedStorage.Shared.Appearances.EventProps)

local Event = {}

local RADIUS = 7

local function server(name: string)
	return require(script.Parent.Parent[name])
end

local model: Model? = nil
local diggers = {} -- [Player] = true
local used = false

function Event.start(ctx)
	local TerrainGen = server("TerrainGen")
	local half = Config.MAP_SIZE / 2 - 40
	local pos
	repeat
		pos = Vector3.new(ctx.rng:NextInteger(-half, half), 0, ctx.rng:NextInteger(-half, half))
	until (pos - Config.REFUGE_CENTER).Magnitude > 80
	model = Instance.new("Model")
	model.Name = "LugarVerde"
	EventProps.greenPatch(pos, RADIUS, model :: Model, TerrainGen.groundAt)
	model.Parent = workspace
	local anchor = Instance.new("Part")
	anchor.Anchored, anchor.CanCollide, anchor.Transparency = true, false, 1
	anchor.Position = Vector3.new(pos.X, TerrainGen.groundAt(pos.X, pos.Z) + 1, pos.Z)
	anchor.Parent = model
	local breath = Instance.new("Sound")
	local id = Config.sound("Whisper")
	breath.SoundId, breath.Looped, breath.Volume, breath.PlaybackSpeed = id, true, 0.7, 0.35
	breath.RollOffMaxDistance = 45
	breath.Parent = anchor
	breath:Play()
	table.clear(diggers)
	used = false
	server("Digging").addSpecial("verde", pos, RADIUS, Config.EVENT.LugarVerde.hits, function(player, at)
		if used then
			server("Digging").giveItem(player, "common", at)
			return
		end
		used = true
		local Run = server("Run")
		if Run.pityDays() >= 1 and server("Digging").grantLost(player, at, "verde") then
			-- objeto perdido garantizado
		else
			server("Digging").giveItem(player, "rare", at)
		end
		Run.fragment("pasto_verde")
		Run.addMeter(5)
	end)
	-- Quien empieza a cavar aquí rompe la petición NoGreen
	Event.conn = server("Digging").Dug.Event:Connect(function(player, at, hits)
		if (Vector3.new(at.X, 0, at.Z) - Vector3.new(pos.X, 0, pos.Z)).Magnitude <= RADIUS then
			diggers[player] = true
			if hits == 1 then
				Remotes.Notify:FireClient(player, Copy.lines.verdeDig)
				Remotes.Notify:FireClient(player, Copy.lines.verdeBreath)
			end
		end
	end)
end

-- Al atardecer: quien tenía la petición NoGreen y no cavó aquí, la cumplió.
function Event.dusk()
	local Visitor = server("Npcs").Visitor
	for _, player in Players:GetPlayers() do
		if Visitor.pending(player) == "NoGreen" and not diggers[player] then
			Visitor.fulfill(player, "NoGreen")
		end
	end
end

function Event.stop()
	server("Digging").removeSpecial("verde")
	if Event.conn then
		Event.conn:Disconnect()
		Event.conn = nil
	end
	if model then
		model:Destroy()
		model = nil
	end
end

return Event
