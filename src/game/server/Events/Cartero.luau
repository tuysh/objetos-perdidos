-- El Cartero (6.1): aparece con un encargo (un sobre a un marco antes del atardecer). Con la
-- Estampilla del Pasillo da la Carta y el hijo se lo lleva. Ver server/Npcs/Cartero.luau.
local Event = {}

local function Npcs()
	return require(script.Parent.Parent.Npcs)
end

function Event.eligible(): boolean
	return not Npcs().isTaken("Cartero")
end

function Event.start()
	Npcs().Cartero.spawn()
end

function Event.stop()
	Npcs().Cartero.despawn()
end

return Event
