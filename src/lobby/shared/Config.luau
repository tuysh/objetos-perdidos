-- Números del lobby. Los textos están en Story.luau.
local Config = {}

-- Sala de espera (centrada en el origen, suelo en Y = 0)
Config.ROOM_SIZE = Vector3.new(60, 12, 60)

-- Puerta de salida: quien esté sobre la alfombra de la puerta entra en la cola
Config.DOOR_POSITION = Vector3.new(0, 0, -26) -- centro de la alfombra, junto a la pared del fondo
Config.QUEUE_ZONE_SIZE = Vector3.new(14, 10, 8)

-- Cola
Config.MAX_PARTY = 6 -- jugadores que viajan juntos a un servidor del juego
Config.QUEUE_COUNTDOWN = 10 -- segundos desde que alguien entra en la cola hasta que se abre la puerta
Config.QUEUE_TICK = 0.25 -- cada cuánto se revisa quién está en la zona

return Config
