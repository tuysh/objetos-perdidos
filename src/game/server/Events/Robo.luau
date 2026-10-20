-- Robo del hijo (6.1): al atardecer falta una parte del refugio (Puerta o Luces). Está tirada en el
-- campo, marcada con un destello. Traerla antes de la noche es gratis; si no, se repara pagando
-- REPAIR_COST de su precio (Shop). El hijo se lleva cosas para que Sol nunca deje de buscar.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Copy = require(ReplicatedStorage.Shared.Story.EventCopy)

local Event = {}

local function World()
	return require(script.Parent.Parent.World)
end

local stolenId: string? = nil

function Event.eligible(): boolean
	for _, id in Config.EVENT.Robo.parts do
		if World().has(id) then
			return true
		end
	end
	return false
end

function Event.dusk(ctx)
	local options = {}
	for _, id in Config.EVENT.Robo.parts do
		if World().has(id) then
			table.insert(options, id)
		end
	end
	if #options == 0 then
		return
	end
	local id = options[ctx.rng:NextInteger(1, #options)]
	local a = ctx.rng:NextNumber() * math.pi * 2
	local r = ctx.rng:NextInteger(90, 160)
	local c = Config.REFUGE_CENTER
	local x, z = c.X + math.cos(a) * r, c.Z + math.sin(a) * r
	local pos = Vector3.new(x, require(script.Parent.Parent.TerrainGen).groundAt(x, z), z)
	if World().steal(id, pos) then
		stolenId = id
		Remotes.Notify:FireAllClients(string.format(Copy.lines.roboGone, Config.REFUGE_PARTS[id].name))
	end
end

function Event.stop()
	if stolenId and World().partState(stolenId) == "stolen" then
		Remotes.Notify:FireAllClients(string.format(Copy.lines.roboKept, Config.REFUGE_PARTS[stolenId].name))
	end
	stolenId = nil
end

return Event
