-- Constantes y definiciones del juego. Fuente única de números de diseño.
local Config = {}

Config.DATASTORE_NAME = "ObjetosPerdidos_v1"

-- Ciclo día/noche (segundos)
Config.DAY_LENGTH = 360
Config.NIGHT_LENGTH = 150

-- Mapa: terreno de 512x512 centrado en el origen (TerrainGen), refugio plano en Y = 0
Config.MAP_SIZE = 512
Config.MAP_MARGIN = 20 -- distancia mínima de los spots al borde
Config.REFUGE_CENTER = Vector3.new(0, 0, 0)
Config.REFUGE_RADIUS = 30

-- Excavación
Config.COMMON_SPOTS_PER_DAY = 40
Config.DIG_RADIUS = 6 -- distancia máxima jugador-spot para excavar
Config.DIG_HITS = 3
Config.DIG_COOLDOWN = 0.8 -- se divide por (1 + 0.3 * nivel de pala)
Config.EMPTY_CHANCE = 0.35 -- probabilidad de que un spot común no tenga nada
Config.GLINT_CHANCE = 0.9 -- fracción de spots comunes que brillan en el suelo (siempre tienen objeto)
Config.LOOSE_ITEMS_PER_DAY = 12 -- objetos tirados en la superficie, se recogen sin excavar
Config.LOOSE_MAX_VALUE = 30 -- los objetos tirados solo son de poco valor

-- Criatura
Config.CREATURE_SPEED = 15 -- el jugador base corre a 16
Config.CREATURE_HIT_COOLDOWN = 1.5
Config.BASE_DAMAGE_FRACTION = 0.25 -- fracción de vida máxima por golpe
Config.DAMAGE_REDUCTION_PER_LEVEL = 0.05 -- por nivel de mejora de Vida (mín. 0.10)

-- Noche: destellos (como estrellas) en la dirección de los objetos perdidos
Config.BEACON_INTERVAL = 12
Config.BEACON_NOISE = 3 -- el destello no cae exactamente sobre el objeto

-- Refugio: nivel = máximo Up_Refuge entre jugadores del servidor (1 Cerca, 2 Iluminación, 3 Paredes)
Config.REFUGE_LEVEL_NAMES = { "Cerca", "Iluminación", "Paredes" }
Config.BREACH_CHANCE = { 0.6, 0.45, 0.25, 0 } -- índice = nivel + 1; probabilidad por noche
Config.BREACH_WARNING = 6 -- segundos de aviso antes de que la criatura entre
Config.BREACH_DURATION = 25 -- segundos que la criatura caza dentro del refugio

-- Minas: desde el día 2, medio visibles
Config.MINES_FROM_DAY = 2
Config.MINES_BASE = 6
Config.MINES_PER_DAY = 2 -- extra por cada día después del 2
Config.MINES_MAX = 20
Config.MINE_RADIUS = 3 -- distancia de activación
Config.MINE_DAMAGE_FRACTION = 0.3

-- Acompañante (de día te sigue; se le puede enviar a buscar hasta la noche)
Config.COMPANION_FINDS = { 2, 3, 4, 6 } -- índice = nivel de Up_Companion + 1
Config.COMPANION_SNIFF_COOLDOWN = 30
Config.COMPANION_SNIFF_RANGE = 80

-- Alucinaciones de día (solo cliente)
Config.HALLUCINATION_CHANCE = 0.25 -- probabilidad cada HALLUCINATION_INTERVAL
Config.HALLUCINATION_INTERVAL = 40

-- Jugador
Config.BASE_WALKSPEED = 16
Config.WALKSPEED_PER_LEVEL = 3
Config.BASE_BAG = 5
Config.BAG_PER_LEVEL = 5
Config.MAX_MARKERS = 30
Config.VICTORY_BONUS = 500

-- Los 8 objetos perdidos (condición de victoria)
Config.LOST_ITEMS = {
	{ id = "Reloj", name = "El Reloj del Abuelo", desc = "Se detuvo a las 3:17, la hora en que el abuelo se fue." },
	{ id = "Llave", name = "La Llave Perdida", desc = "Abre una puerta que nadie recuerda haber visto." },
	{ id = "Foto", name = "La Fotografía Desvanecida", desc = "Una familia sonríe; uno de los rostros ya no se distingue." },
	{ id = "Anillo", name = "El Anillo de Compromiso", desc = "Grabado por dentro: 'Siempre vuelvo'." },
	{ id = "Diario", name = "El Diario de la Niña", desc = "La última página dice: 'Mañana lo encuentro'." },
	{ id = "Brujula", name = "La Brújula Rota", desc = "No apunta al norte, sino a casa." },
	{ id = "Medalla", name = "La Medalla del Soldado", desc = "Nunca llegó a ser entregada." },
	{ id = "Caja", name = "La Caja de Música", desc = "Todavía suena una nana, aunque nadie le da cuerda." },
}

-- Objetos comunes (se venden en la tienda). weight = probabilidad relativa
Config.COMMON_ITEMS = {
	{ id = "Lata", name = "Lata oxidada", value = 5, weight = 40 },
	{ id = "Moneda", name = "Moneda antigua", value = 15, weight = 30 },
	{ id = "Cuchara", name = "Cuchara de plata", value = 30, weight = 18 },
	{ id = "Reliquia", name = "Reliquia rara", value = 75, weight = 10 },
	{ id = "Gema", name = "Gema brillante", value = 150, weight = 2 },
}

-- Mejoras de la tienda. costs[n] = precio del nivel n
Config.UPGRADES = {
	Shovel = { name = "Pala mejorada", desc = "Excavación +30% más rápida", costs = { 50, 120, 250 } },
	Lamp = { name = "Lámpara", desc = "Ilumina a tu alrededor de noche", costs = { 60 } },
	Detector = { name = "Detector de metales", desc = "Pita al acercarte a un spot", costs = { 150, 300, 500 } },
	Speed = { name = "Velocidad", desc = "Corre más rápido", costs = { 80, 160, 300 } },
	Health = { name = "Vida máxima", desc = "Recibes menos daño", costs = { 200, 400, 700 } },
	Bag = { name = "Capacidad de bolsa", desc = "Cargas más objetos", costs = { 150, 300, 600 } },
	Companion = { name = "Olfato del acompañante", desc = "Trae más cosas al buscar", costs = { 100, 250, 450 } },
	Refuge = { name = "Refugio", desc = "Cerca, luces y paredes: la criatura entra menos", costs = { 120, 300, 600 } },
}
Config.UPGRADE_ORDER = { "Shovel", "Lamp", "Detector", "Speed", "Health", "Bag", "Companion", "Refuge" }
Config.DETECTOR_RANGE = { 40, 60, 80 } -- por nivel

function Config.isInRefuge(position: Vector3): boolean
	local flat = Vector3.new(position.X, 0, position.Z) - Config.REFUGE_CENTER
	return flat.Magnitude <= Config.REFUGE_RADIUS
end

function Config.getLostItem(id: string)
	for _, item in Config.LOST_ITEMS do
		if item.id == id then
			return item
		end
	end
	return nil
end

return Config
