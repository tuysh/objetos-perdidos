-- Constantes y definiciones del juego. Fuente única de números de diseño.
local Config = {}

-- Sin guardado de la partida: cada sesión empieza de cero (a propósito).
-- Lo único que se guarda (DataStore) son los logros y coleccionables (módulo Collection).
Config.COLLECTION_DATASTORE = "ObjetosPerdidos_Coleccion_v1"

-- Ciclo día/noche (segundos)
Config.DAY_LENGTH = 360
Config.NIGHT_LENGTH = 150

-- Mapa: terreno de 512x512 centrado en el origen (TerrainGen), refugio plano en Y = 0
Config.MAP_SIZE = 768
Config.MAP_MARGIN = 20 -- distancia mínima de los spots al borde
Config.REFUGE_CENTER = Vector3.new(0, 0, 0)
Config.REFUGE_RADIUS = 30

-- Excavación
Config.COMMON_SPOTS_PER_DAY = 60
Config.DIG_RADIUS = 6 -- distancia máxima jugador-spot para excavar
Config.DIG_HITS = 3
Config.DIG_COOLDOWN = 0.8 -- se divide por (1 + 0.3 * nivel de pala)
Config.EMPTY_CHANCE = 0.35 -- probabilidad de que un spot común no tenga nada
Config.GLINT_CHANCE = 0.9 -- fracción de spots comunes que brillan en el suelo (siempre tienen objeto)
Config.LOOSE_ITEMS_PER_DAY = 18 -- objetos tirados en la superficie, se recogen sin excavar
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
Config.MINES_MAX = 28
Config.MINE_RADIUS = 3 -- distancia de activación
Config.MINE_DAMAGE_FRACTION = 0.3

-- Acompañante (de día te sigue; se le puede enviar a buscar hasta la noche)
Config.COMPANION_FINDS = { 2, 3, 4, 6 } -- índice = nivel de Up_Companion + 1
Config.COMPANION_SNIFF_COOLDOWN = 30
Config.COMPANION_SNIFF_RANGE = 80

-- Mundo: zona jugable MAP_SIZE (muros invisibles), el paisaje sigue hasta WORLD_RADIUS (inalcanzable)
Config.WORLD_RADIUS = 1250
Config.BORDER_WARN_DISTANCE = 14 -- a esta distancia del borde, aviso de que primero hay que encontrar lo de Sol

-- Luna: desde la noche del día 2, mirarla fijamente acaba con Eco.
-- El mesh lo genera LunaConOjos (cliente); Moon.luau solo engancha fase/stare.
Config.MOON_FROM_DAY = 2
Config.MOON_STARE_TIME = 3 -- segundos mirando para que cuente
Config.MOON_DIRECTION = Vector3.new(0.35, 0.6, -0.72).Unit -- dirección de la luna en el cielo (mundo)
Config.MOON_DISTANCE = 900 -- studs desde el origen en MOON_DIRECTION
Config.MOON_RADIUS = 70 -- radio del EditableMesh (studs)
Config.MOON_SEED = 317 -- misma semilla = misma luna (paridad con la vista previa)

-- Nubes con ojos (NubeConOjos). Tres fijas sobre el mapa; Semilla fija = misma forma.
do
	local half = Config.MAP_SIZE / 2
	Config.CLOUD_SEED = 317 -- base si una entrada no trae Semilla propia
	Config.CLOUDS = {
		{ Posicion = Vector3.new(0, 150, -half * 0.35), Giro = 20, Escala = 1.5, Semilla = 317 },
		{ Posicion = Vector3.new(half * 0.4, 165, half * 0.15), Giro = 120, Escala = 1.1, Semilla = 2026 },
		{ Posicion = Vector3.new(-half * 0.45, 175, half * 0.2), Giro = -60, Escala = 0.95, Semilla = 88 },
	}
end

-- Corredor deformado de día (solo cliente)
Config.RUNNER_INTERVAL = 50
Config.RUNNER_CHANCE = 0.35

-- Alucinaciones de día (solo cliente)
Config.HALLUCINATION_CHANCE = 0.25 -- probabilidad cada HALLUCINATION_INTERVAL
Config.HALLUCINATION_INTERVAL = 40

-- Dificultad creciente: cada noche es peor que la anterior (night = número de noche, 1 = primera)
Config.CREATURE_SPEED_PER_NIGHT = 0.5 -- se suma a CREATURE_SPEED por cada noche después de la 1
Config.CREATURE_SPEED_MAX = 19
Config.DAMAGE_PER_NIGHT = 0.02 -- se suma a la fracción de daño por noche después de la 1
Config.EXTRA_CREATURE_FROM_NIGHT = 4 -- desde esta noche aparece una segunda criatura
Config.BREACH_BONUS_PER_NIGHT = 0.05 -- se suma a BREACH_CHANCE (excepto con refugio completo)
Config.SURVIVAL_BONUS_PER_NIGHT = 25 -- dinero al amanecer por cada noche sobrevivida sin morir: 25 * noche
Config.NIGHT_MODS_FROM_NIGHT = 2 -- desde esta noche cada noche tiene una "condición" aleatoria
Config.DAWN_EYE_CHANCE = 0.35 -- al amanecer, pantalla negra con un ojo que te mira

-- Luna Roja: una noche especial (desde RED_MOON_FROM_NIGHT, una vez por sesión). Una luz aparece
-- dentro del mapa en dirección a la casa lejana; entrar en ella muestra la visión (Remotes.Vision).
Config.RED_MOON_FROM_NIGHT = 3
Config.RED_MOON_CHANCE = 0.35

-- NPCs: dos con misión en lugares FIJOS + "los otros" que deambulan + visitante nocturno del refugio
Config.NPC_CARTERO_POS = Vector3.new(-300, 0, 150) -- Y se recalcula con groundAt
Config.NPC_OCULISTA_POS = Vector3.new(270, 0, -230)
Config.NEST_POS = Vector3.new(320, 0, 310) -- nido del hijo: ahí cayó el ojo que busca la Oculista
Config.OTHERS_COUNT = 3 -- bots que deambulan de día y se puede hablar con ellos
Config.VISITOR_CHANCE = 0.3 -- probabilidad por noche de que aparezca alguien en el refugio a hablar de la Luna
Config.QUEST_ITEMS = {
	Cartero = { item = "Estampilla", name = "La estampilla que falta", reward = "carta_amor" }, -- en el Pasillo (dimensión de las puertas)
	Oculista = { item = "OjoCaido", name = "El ojo que se cayó", reward = "ojo_luna" }, -- en el nido
}

-- Alcantarilla: laberinto oscuro con agua roja; aparece algunos días. Premio: una mejora gratis. Luego escapas.
Config.SEWER_FROM_DAY = 2
Config.SEWER_CHANCE = 0.45 -- probabilidad por día de que aparezca la entrada
Config.SEWER_ORIGIN = Vector3.new(-3000, -300, -3000) -- lejos del mapa (fuera de MAP_SIZE)
Config.SEWER_CELLS = 9 -- laberinto de SEWER_CELLS x SEWER_CELLS
Config.SEWER_CELL_SIZE = 14
Config.SEWER_CHASER_SPEED = 15 -- el jugador base corre a 16
Config.SEWER_CHASE_DELAY = 3 -- segundos entre tomar el premio y que el perseguidor salga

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

-- Sonidos: sube los archivos de assets/audio a Roblox (Creator Hub) y pega aquí "rbxassetid://<id>".
-- Vacío = se usa el sonido de Roblox de respaldo.
Config.SOUNDS = {
	Hum = "", -- zumbido fluorescente (loop)
	Drone = "", -- dron grave ambiental (loop)
	Alarm = "", -- alarma para el corredor deformado / intrusión
	Lullaby = "", -- caja de música desafinada (loop)
	Whisper = "", -- susurro / ruido
	Wind = "", -- viento (loop)
	Voices = "", -- murmullo de voces lejanas (loop, de noche y en la alcantarilla)
	Growl = "", -- gruñido/rugido saturado del perseguidor
	Cry = "", -- llanto / sollozos (de noche, la Luna, el visitante)
	Scream = "", -- grito (cuando el hijo se lleva a alguien)
	Heartbeat = "", -- latido (criatura cerca)
}
local SOUND_FALLBACK = {
	Hum = "rbxasset://sounds/electronicpingshort.wav",
	Drone = "rbxasset://sounds/action_footsteps_plastic.mp3",
	Alarm = "rbxasset://sounds/electronicpingshort.wav",
	Lullaby = "rbxasset://sounds/electronicpingshort.wav",
	Whisper = "rbxasset://sounds/swoosh.wav",
	Wind = "rbxasset://sounds/swoosh.wav",
	Voices = "rbxasset://sounds/uuhhh.mp3",
	Growl = "rbxasset://sounds/uuhhh.mp3",
	Cry = "rbxasset://sounds/uuhhh.mp3",
	Scream = "rbxasset://sounds/uuhhh.mp3",
	Heartbeat = "rbxasset://sounds/action_footsteps_plastic.mp3",
}

-- Logros (se guardan). Los marcados en CLIENT_ACHIEVEMENTS los reporta el cliente (Remotes.ClientEvent).
Config.ACHIEVEMENTS = {
	{ id = "primera_noche", name = "Todavía aquí", desc = "Sobreviviste a tu primera noche." },
	{ id = "cinco_noches", name = "Costumbre", desc = "Sobreviviste 5 noches en una misma sesión." },
	{ id = "ocho", name = "Lo de Sol", desc = "Devolviste las 8 cosas de Sol." },
	{ id = "mina", name = "No era tuyo", desc = "Pisaste una mina." },
	{ id = "devorado", name = "Te encontró", desc = "La criatura te alcanzó." },
	{ id = "eco_hueco", name = "Algo se rompió", desc = "Miraste la Luna." },
	{ id = "alcantarilla", name = "Agua que no es agua", desc = "Saliste vivo de la alcantarilla." },
	{ id = "ambicion", name = "Ambición", desc = "Lo de abajo te atrapó." },
	{ id = "habitacion", name = "Nivel 0", desc = "Entraste a la habitación amarilla." },
	{ id = "ojo", name = "Te vi", desc = "Algo te miró al amanecer." },
	{ id = "corredor", name = "No se detuvo", desc = "Algo pasó corriendo a tu lado." },
	{ id = "casa", name = "Casi llegas", desc = "Caminaste hacia la casa. Seguía lejos." },
	{ id = "coleccionista", name = "Cosas de nadie", desc = "Reuniste 5 coleccionables." },
	{ id = "cartero", name = "Correo devuelto", desc = "Le llevaste al Cartero lo que buscaba." },
	{ id = "oculista", name = "Graduación", desc = "Le llevaste a la Oculista lo que buscaba." },
	{ id = "testigo", name = "Testigo", desc = "Viste cómo se los llevaba." },
	{ id = "vision", name = "El hijo", desc = "Entraste a la luz bajo la Luna roja." },
}
Config.CLIENT_ACHIEVEMENTS = { ojo = true, corredor = true, casa = true }

-- Coleccionables raros (se guardan): salen al azar al excavar, recoger, sobrevivir, etc.
Config.COLLECTIBLES = {
	{ id = "diente", name = "Diente de leche", desc = "No es tuyo. ¿O sí?" },
	{ id = "cinta", name = "Cinta VHS sin etiqueta", desc = "Al reproducirla solo se ve este campo." },
	{ id = "llave_casa", name = "Llave de la casa lejana", desc = "Encaja en una puerta que siempre está lejos." },
	{ id = "ojo_vidrio", name = "Ojo de vidrio", desc = "Está tibio." },
	{ id = "boleto", name = "Boleto de 1996", desc = "Válido para un viaje que no termina." },
	{ id = "foto_dormido", name = "Foto de ti dormido", desc = "Tomada desde dentro de tu cuarto." },
	{ id = "canica", name = "Canica roja", desc = "Se mueve sola hacia el refugio." },
	{ id = "moneda_sin_cara", name = "Moneda sin cara", desc = "Ambos lados son el mismo lado." },
	{ id = "muneca", name = "Muñeca sin boca", desc = "Igual la escuchas." },
	{ id = "carta", name = "Carta sin remitente", desc = "Dice tu nombre. Solo eso, muchas veces." },
	{ id = "carta_amor", name = "Carta de amor a Sol", desc = "Nunca se entregó. El sobre late." },
	{ id = "ojo_luna", name = "Ojo de la Luna", desc = "Llora cuando lo miras de noche." },
}

function Config.sound(name: string): (string, boolean)
	local id = Config.SOUNDS[name]
	if id and id ~= "" then
		return id, true
	end
	return SOUND_FALLBACK[name], false -- false: respaldo, ajusta PlaybackSpeed/efectos para que suene raro
end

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
