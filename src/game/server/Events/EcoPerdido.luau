-- Eco se pierde (6.1): Eco no está al amanecer; se le oye repetir lo que hiciste. Sin Eco no hay
-- R ni F hasta encontrarlo. Al encontrarlo, su siguiente olfateo (F) marca un objeto perdido si
-- hay uno a EVENT.EcoPerdido.markRange studs. Fragmento "eco_repite". Ver Companion.lose/found.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Copy = require(ReplicatedStorage.Shared.Story.EventCopy)

local Event = {}

local function Companion()
	return require(script.Parent.Parent.Companion)
end

function Event.eligible(): boolean
	return not require(script.Parent.Parent.Run).hasMod("SinEco")
end

function Event.start()
	Companion().loseAll()
	Remotes.Notify:FireAllClients(Copy.lines.ecoGone)
end

function Event.stop()
	Companion().findAll() -- al anochecer vuelve solo, aunque nadie lo haya encontrado
end

return Event
