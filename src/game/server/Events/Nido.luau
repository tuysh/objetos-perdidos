-- El Nido se abre (6.1): el cráter de pasto negro con ropa y huesos (×2) y, si el encargo de la
-- Oculista está activo, su ojo. A los 90 s dentro el hijo despierta. Ver server/Npcs/Nest.luau.
local Event = {}

local function Npcs()
	return require(script.Parent.Parent.Npcs)
end

function Event.start()
	Npcs().Nest.open()
end

function Event.stop()
	Npcs().Nest.close()
end

return Event
