-- Puerta al Pasillo (6.1): una puerta del campo lleva al Pasillo (puertas 204, el cuadro ¿ERES TÚ?).
-- Detrás de algunas puertas hay botín raro o algo que corre; al final, la Estampilla (una vez por
-- partida). Fragmento "n204". Todo eso vive en Liminal.
local Event = {}

local function Liminal()
	return require(script.Parent.Parent.Liminal)
end

function Event.start()
	Liminal().setSpecialDoor("hallway")
end

function Event.stop()
	Liminal().setSpecialDoor(nil)
end

return Event
