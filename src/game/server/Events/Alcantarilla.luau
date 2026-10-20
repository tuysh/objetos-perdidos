-- Alcantarilla (6.1): aparece la entrada. Laberinto con la mejora gratis al fondo (eliges entre 2);
-- al tomarla sale el Ahogado. Esa noche, destellos con −10°. Todo vive en Sewer.
local Event = {}

local function Sewer()
	return require(script.Parent.Parent.Sewer)
end

function Event.start()
	Sewer().placeEntrance()
end

function Event.stop()
	Sewer().removeEntrance()
end

return Event
