-- La Oculista (6.1): prueba de la vista (destellos más claros esa noche) y su ojo del Nido.
-- Ver server/Npcs/Oculista.luau.
local Event = {}

local function Npcs()
	return require(script.Parent.Parent.Npcs)
end

function Event.eligible(): boolean
	return not Npcs().isTaken("Oculista")
end

function Event.start()
	Npcs().Oculista.spawn()
end

function Event.stop()
	Npcs().Oculista.despawn()
end

return Event
