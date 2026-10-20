-- Búsqueda con Los Otros (6.2): una fila barre el campo. Dejarlos cavar (te dan 2–3 cosas,
-- Verdad +10) o distraerlos (te donan 100 + 10 × N, Víctima +10). Ver server/Npcs/Others.luau.
local Event = {}

local function Npcs()
	return require(script.Parent.Parent.Npcs)
end

function Event.start()
	Npcs().Others.startBatida()
end

function Event.stop()
	Npcs().Others.stopBatida()
end

return Event
