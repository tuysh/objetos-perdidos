-- Puerta a la Habitación amarilla (6.1): un marco del campo lleva al Nivel 0. Adentro el tiempo
-- de afuera corre ×1.5 (Liminal) y hay 3–5 objetos poco comunes o raros. Fragmento "estuvo_aqui".
local Event = {}

local function Liminal()
	return require(script.Parent.Parent.Liminal)
end

function Event.start()
	Liminal().setSpecialDoor("pocket")
end

function Event.stop()
	Liminal().setSpecialDoor(nil)
end

return Event
