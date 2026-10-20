-- Constantes y definiciones del juego. Fuente única de números de diseño.
-- Los valores salen del anexo de docs/diseno-loop.md (son de arranque: se afinan en playtests).
-- Los textos (nombres de eventos, notas, diálogos) viven en shared/Story, no aquí.
local Config = {}

-- Sin guardado de la partida: cada partida empieza de cero (a propósito). Lo único que persiste
-- (logros, coleccionables, fragmentos, récords) está en Common.Catalog / Common.Collection.

---------------------------------------------------------------------------------------------
-- Ciclo (segundos). Ver Config.nightLength y server/DayNight.luau.
---------------------------------------------------------------------------------------------
Config.DAY1_LENGTH = 480 -- el primer día es largo: aprender sin presión
Config.DAY_LENGTH = 360
Config.DUSK_WARNING = 45 -- últimos segundos del día: música, cielo y Eco jalan hacia el refugio
Config.NIGHT1_LENGTH = 120
Config.NIGHT_BASE = 150
Config.NIGHT_PER_NIGHT = 6
Config.NIGHT_MAX = 240
Config.DAWN_SUMMARY = 12 -- pantalla de amanecer (saltable)
Config.NIGHT_LOOT_MULT = 1.5 -- lo que se levanta de noche vale más
-- Reloj visible: el día va de 7:00 a 21:00 y la noche de 21:00 a 6:00 (las 3:17 caen al ~70 %).
Config.DAY_CLOCK = { 7, 21 }
Config.NIGHT_CLOCK = { 21, 30 } -- 30 = 6:00 del día siguiente
Config.CALL_TIME = 3 + 17 / 60 -- 3:17

function Config.nightLength(n: number): number
	if n <= 1 then
		return Config.NIGHT1_LENGTH
	end
	return math.min(Config.NIGHT_MAX, Config.NIGHT_BASE + Config.NIGHT_PER_NIGHT * n)
end

---------------------------------------------------------------------------------------------
-- Mapa
---------------------------------------------------------------------------------------------
Config.MAP_SIZE = 768 -- zona jugable centrada en el origen (TerrainGen), refugio plano en Y = 0
Config.MAP_MARGIN = 20 -- distancia mínima de los spots al borde
Config.REFUGE_CENTER = Vector3.new(0, 0, 0)
Config.REFUGE_RADIUS = 30
Config.WORLD_RADIUS = 1250 -- el paisaje sigue hasta aquí (inalcanzable)
Config.BORDER_WARN_DISTANCE = 14
Config.MAX_PLAYERS = 6

---------------------------------------------------------------------------------------------
-- Excavación, objetos y piedad
---------------------------------------------------------------------------------------------
Config.COMMON_SPOTS_PER_DAY = 60
Config.DIG_RADIUS = 6 -- distancia máxima jugador-spot para excavar
Config.DIG_HITS = 3 -- siempre 3 golpes: es el ritmo del juego
Config.DIG_COOLDOWN = 0.8 -- se multiplica por (1 - SHOVEL_SPEEDUP) por nivel de Pala
Config.GLINT_CHANCE = 0.05 -- fracción de spots comunes que brillan (puntos brillantes: siempre dan algo)
Config.GLINTS_PER_DAY = 3
Config.LOOSE_ITEMS_PER_DAY = 18 -- objetos tirados en la superficie
Config.NIGHT_LOOSE_ITEMS = 8 -- más objetos sueltos al anochecer (valen NIGHT_LOOT_MULT)
Config.FIRST_HOLES_SAFE = 3 -- los primeros hoyos de la partida siempre dan un común

-- Al tercer golpe. La tirada del objeto perdido (piedad) va antes y reemplaza esto si sale.
Config.DIG_TABLE = { nothing = 0.35, common = 0.50, uncommon = 0.12, rare = 0.03 }
Config.SHOVEL_RARE_BONUS = 0.05 -- Pala nivel 4: este extra sale de "nothing" y va a "rare"

-- Valores de venta base por rareza (se multiplican por Config.sellMult de la noche).
Config.ITEM_TIERS = {
	loose = { 5, 10 },
	common = { 8, 15 },
	uncommon = { 25, 40 },
	rare = { 70, 100 },
}
-- Objetos que se pueden vender. `tier` decide el precio; `value` fijo gana a `tier`.
Config.ITEMS = {
	Lata = { name = "Lata oxidada", tier = "loose" },
	Boton = { name = "Botón de abrigo", tier = "loose" },
	Moneda = { name = "Moneda antigua", tier = "common" },
	Cuchara = { name = "Cuchara de plata", tier = "common" },
	Canica = { name = "Canica de vidrio", tier = "common" },
	Reliquia = { name = "Reliquia rara", tier = "uncommon" },
	Llavero = { name = "Llavero sin llaves", tier = "uncommon" },
	Gema = { name = "Gema brillante", tier = "rare" },
	Corona = { name = "Corona de juguete", tier = "rare" },
	Huesos = { name = "Ropa y huesos", tier = "uncommon", sellMult = 2 }, -- del Nido: se venden ×2
	Plato = { name = "El tercer plato", value = 80 }, -- Mesa para tres
}
Config.ITEMS_BY_TIER = { loose = { "Lata", "Boton" }, common = { "Moneda", "Cuchara", "Canica" }, uncommon = { "Reliquia", "Llavero" }, rare = { "Gema", "Corona" } }

-- Piedad (sección 7). D = días completos sin objeto perdido nuevo.
Config.PITY_HOLE_BASE = 0.01
Config.PITY_HOLE_STEP = 0.015
Config.PITY_HOLE_CAP = 0.10
Config.PITY_FLASH_BASE = 0.08
Config.PITY_FLASH_STEP = 0.10
Config.PITY_FLASH_CAP = 0.60
Config.PITY_MAX_PER_DAY = 2 -- después del primero del día, las probabilidades se dividen entre 2
Config.PITY_FLASH_ERR_PER_DAY = 5 -- grados menos de error en los destellos por cada punto de D

-- Los 8 objetos perdidos. Se encuentran (piedad, destellos, eventos), se cargan y se entregan
-- a Sol en la mesa del refugio. Entregar paga RETURN_REWARD_BASE + STEP × ya entregados.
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
Config.RETURN_REWARD_BASE = 150
Config.RETURN_REWARD_STEP = 25

---------------------------------------------------------------------------------------------
-- Dificultad noche por noche (sección 5)
---------------------------------------------------------------------------------------------
-- El hijo: velocidad · detección (studs) · segundos hasta perder interés.
function Config.sonStats(n: number): { speed: number, detect: number, interest: number }
	local speed
	if n <= 1 then
		speed = 13
	elseif n <= 5 then
		speed = 14 + (n - 2) * 0.5 -- 14, 14.5, 15, 15.5
	elseif n <= 7 then
		speed = 16
	elseif n <= 19 then
		speed = 16 + (n - 7) * 0.5 -- 16.5 … 22
	else
		speed = math.min(Config.SON_SPEED_MAX, 22 + 0.25 * (n - 20))
	end
	local detect = if n <= 1 then 40 elseif n == 2 then 45 elseif n == 3 then 50 elseif n <= 5 then 55 elseif n <= 7 then 60 elseif n <= 9 then 65 elseif n <= 12 then 70 elseif n <= 15 then 75 elseif n <= 19 then 85 else 90
	local interest = if n <= 5 then 15 elseif n <= 12 then 20 else 30
	return { speed = speed, detect = detect, interest = interest }
end
Config.SON_SPEED_MAX = 24
Config.SON_DAMAGE = 50
Config.SON_HIT_COOLDOWN = 1.5
Config.SON_EXTRA_PER_PLAYERS = 3 -- +1 hijo cada 3 jugadores (1–2 = 1, 3–5 = 2, 6 = 3)
Config.SON_NIGHT1_APPEAR = 40 -- la Noche 1 aparece a los 40 s, lejos, y no persigue
-- Comportamientos que se desbloquean por noche (Creature.luau)
Config.SON_CHASE_FROM = 2
Config.SON_ENTER_FROM_NIGHT = 3
Config.SON_CIRCLE_FROM = 4 -- rodea el refugio y golpea las paredes (solo susto)
Config.SON_LAST_SEEN_FROM = 8 -- va al último lugar donde te vio
Config.SON_BREAK_FROM_NIGHT = 10 -- intenta romper 1 parte del refugio por noche
Config.SON_CUT_FROM = 16 -- corta camino hacia el refugio
Config.SON_PREDICT_FROM = 20 -- apunta 2 s adelante de tu ruta
Config.SON_PREDICT_SECONDS = 2

-- Destellos: cada cuántos segundos y error (grados).
function Config.beaconStats(n: number): { interval: number, err: number }
	if n <= 1 then
		return { interval = 35, err = 10 }
	elseif n == 2 then
		return { interval = 40, err = 12 }
	elseif n == 3 then
		return { interval = 40, err = 14 }
	elseif n <= 5 then
		return { interval = 45, err = 16 }
	elseif n <= 7 then
		return { interval = 45, err = 18 }
	elseif n <= 9 then
		return { interval = 50, err = 20 }
	elseif n <= 12 then
		return { interval = 55, err = 24 }
	elseif n <= 15 then
		return { interval = 60, err = 28 }
	elseif n <= 19 then
		return { interval = 65, err = 32 }
	end
	return { interval = 70, err = 35 }
end

-- Multiplicador de venta de la noche: ×1.00 la Noche 1, +0.05 por noche, ×2.00 desde la 20.
function Config.sellMult(n: number): number
	if n >= 20 then
		return 2
	end
	return 1 + 0.05 * (math.max(n, 1) - 1)
end

-- Probabilidad de que la noche traiga una segunda condición (y una tercera desde la 25).
function Config.doubleChance(n: number): number
	return if n <= 7 then 0 elseif n <= 9 then 0.2 elseif n <= 12 then 0.35 elseif n <= 15 then 0.5 elseif n <= 19 then 0.75 else 1
end
Config.TRIPLE_FROM_NIGHT = 25
Config.TRIPLE_CHANCE = 0.2

-- Condiciones de noche: bono al amanecer (se suman) y efectos (Nights.luau).
Config.CONDITIONS_FROM_NIGHT = 2
Config.CONDITIONS = {
	Roja = { bonus = 0.40 },
	Ciega = { bonus = 0.30 }, -- los destellos duran el doble
	Muchos = { bonus = 0.50, fromNight = 4 },
	Silenciosa = { bonus = 0.30 }, -- los destellos suenan
	Ecos = { bonus = 0.30 }, -- un destello falso por cada dos reales
}
Config.CONDITION_ORDER = { "Roja", "Ciega", "Muchos", "Silenciosa", "Ecos" }
Config.CONDITIONS_EXCLUSIVE = { { "Ciega", "Silenciosa" } } -- nunca juntas: se vuelve injugable
Config.CONDITION_ERR_REDUCTION = 4 -- cada condición activa resta grados al error de los destellos

-- Bono del amanecer: (BASE + PER_NIGHT × N) × (1 + condiciones) × (1 + racha) × (afuera)
Config.DAWN_BONUS_BASE = 40
Config.DAWN_BONUS_PER_NIGHT = 10
Config.STREAK_BONUS_STEP = 0.10
Config.STREAK_BONUS_CAP = 0.50
Config.OUTSIDE_BONUS_SECONDS = 60
Config.OUTSIDE_BONUS_MULT = 1.5

---------------------------------------------------------------------------------------------
-- Mazo de eventos (sección 6). Los nombres y anuncios están en Story/EventCopy.luau.
--   kind: "day" (se roba al amanecer desde el Día 2) | "night" (al atardecer desde la Noche 3)
--   min: noche mínima · early/late: pesos (lerp entre la Noche 4 y la 12) · cooldown en días
--   objects: puede dar objetos perdidos (pesa el doble con 2+ días secos)
---------------------------------------------------------------------------------------------
Config.DECK_DAY_FROM = 2
Config.DECK_NIGHT_CARD_FROM = 3
Config.DECK_NIGHT_CARD_CHANCE = 0.5
Config.DECK_LERP_FROM = 4
Config.DECK_LERP_SPAN = 8
Config.DECK_STRONG_MIN = 8 -- cartas con noche mínima >= esto son "fuertes"
Config.DECK_PITY_DAYS = 2
Config.CARDS = {
	-- 6.1 juego y sistemas existentes
	{ id = "Tranquilo", kind = "day", min = 2, early = 6, late = 2, cooldown = 0 },
	{ id = "Lluvia", kind = "day", min = 2, early = 10, late = 6, cooldown = 1 },
	{ id = "Pago", kind = "day", min = 2, early = 8, late = 6, cooldown = 3 },
	{ id = "Habitacion", kind = "day", min = 2, early = 10, late = 6, cooldown = 2 },
	{ id = "Alcantarilla", kind = "day", min = 2, early = 10, late = 10, cooldown = 3 },
	{ id = "Cartero", kind = "day", min = 3, early = 9, late = 6, cooldown = 2 },
	{ id = "Oculista", kind = "day", min = 3, early = 9, late = 6, cooldown = 2 },
	{ id = "Visitante", kind = "night", min = 3, early = 7, late = 7, cooldown = 2 },
	{ id = "Pasillo", kind = "day", min = 4, early = 8, late = 6, cooldown = 3 },
	{ id = "Estatica", kind = "day", min = 4, early = 6, late = 6, cooldown = 2 },
	{ id = "LugarVerde", kind = "day", min = 5, early = 5, late = 6, cooldown = 4, objects = true },
	{ id = "EcoPerdido", kind = "day", min = 5, early = 5, late = 4, cooldown = 4 },
	{ id = "Nido", kind = "day", min = 6, early = 4, late = 6, cooldown = 4, objects = true },
	{ id = "Robo", kind = "day", min = 6, early = 6, late = 6, cooldown = 3 },
	{ id = "Madruga", kind = "day", min = 8, early = 0, late = 5, cooldown = 3 },
	-- 6.2 historia (Paco)
	{ id = "SeBusca", kind = "day", min = 2, early = 9, late = 5, cooldown = 3 },
	{ id = "Televisores", kind = "day", min = 3, early = 8, late = 5, cooldown = 3, objects = true },
	{ id = "MesaTres", kind = "day", min = 4, early = 6, late = 4, cooldown = 5 },
	{ id = "Llamada", kind = "night", min = 5, early = 6, late = 6, cooldown = 4 },
	{ id = "Batida", kind = "day", min = 6, early = 5, late = 5, cooldown = 4 },
	{ id = "Piscina", kind = "day", min = 7, early = 4, late = 5, cooldown = 5, objects = true },
	{ id = "Vigilia", kind = "night", min = 8, early = 0, late = 5, cooldown = 4 },
	{ id = "Pala", kind = "day", min = 9, early = 0, late = 4, cooldown = 6 },
	{ id = "DiaSinFin", kind = "day", min = 10, early = 0, late = 4, cooldown = 6 },
	{ id = "Cuerpo", kind = "day", min = 12, early = 0, late = 3, cooldown = 999, oncePerRun = true },
}

-- Números de cada evento (server/Events/*.luau).
Config.EVENT = {
	Lluvia = { looseMult = 2 },
	Pago = { sellBonus = 0.5 },
	Habitacion = { timeScale = 1.5, loot = { 3, 5 } },
	Alcantarilla = { beaconErr = 10 },
	Cartero = { reward = { 60, 120 } },
	Oculista = { testTime = 20, beaconErr = 8 },
	Visitante = { sonSlow = 0.10 },
	Estatica = { extraGlints = 3 },
	LugarVerde = { hits = 6 },
	EcoPerdido = { markRange = 100 },
	Nido = { breathEvery = 20, wakeAfter = 90, loot = 6 },
	Robo = { parts = { "Puerta", "Luces" } },
	Madruga = { earlier = 45, dusk = 15, bonusMult = 1.5 },
	SeBusca = { posters = 6, each = 15, allBonus = 60 },
	Televisores = { count = 4, watch = 40, zoneTime = 60, zoneRadius = 45 },
	MesaTres = { plateValue = 80 },
	Llamada = { breach = 30 },
	Batida = { count = 6, gifts = { 2, 3 }, donateBase = 100, donatePerNight = 10 },
	Piscina = { damage = 5, lostChance = 0.5 },
	Vigilia = { candles = 5, bonusMult = 1.5 },
	Pala = {},
	DiaSinFin = { lengthMult = 2, burn = 2, bonusMult = 1.5, sellMult = 1.25 },
	Cuerpo = { moneyShare = 0.10, moneyCap = 500 },
}

---------------------------------------------------------------------------------------------
-- Medidor oculto Verdad / Víctima (6.3)
---------------------------------------------------------------------------------------------
Config.VERDAD_METER_MIN = -100
Config.VERDAD_METER_MAX = 100
Config.VERDAD_THRESHOLD = 30
Config.VICTIM_SON_SLOW = 0.05
Config.VICTIM_DONATION_BONUS = 0.20
Config.TRUTH_BURN_MULT = 1.5
Config.TRUTH_BEACON_ERR_MULT = 0.7 -- 30 % menos de error

---------------------------------------------------------------------------------------------
-- Economía, mejoras y refugio (sección 8)
---------------------------------------------------------------------------------------------
Config.BASE_WALKSPEED = 16
-- costs[n] = precio del nivel n
Config.UPGRADES = {
	Shovel = { name = "Pala", desc = "Cavas 15% más rápido por nivel. Nivel 4: más raros.", costs = { 120, 300, 650, 1200 } },
	Lamp = { name = "Lámpara", desc = "Luz de noche: 20, 35 y 50 studs. Nivel 3 resalta objetos.", costs = { 100, 280, 600 } },
	Detector = { name = "Detector", desc = "Pita a 15, 25 y 40 studs. Desde el nivel 2 distingue rareza.", costs = { 150, 400, 850 } },
	Speed = { name = "Velocidad", desc = "+1.5 de velocidad por nivel.", costs = { 100, 250, 500, 900 } },
	Health = { name = "Salud", desc = "Vida: 125, 150 y 175. El hijo quita 50.", costs = { 120, 300, 650 } },
	Bag = { name = "Mochila", desc = "Espacios: 9, 13 y 18.", costs = { 80, 220, 500 } },
	Companion = { name = "Olfato de Eco", desc = "F llega más lejos y descansa menos. Nivel 3: marca objetos perdidos.", costs = { 150, 350, 700 } },
}
Config.UPGRADE_ORDER = { "Shovel", "Lamp", "Detector", "Speed", "Health", "Bag", "Companion" }
-- Tablas por nivel (índice = nivel efectivo + 1)
Config.SHOVEL_SPEEDUP = 0.15
Config.LAMP_RANGE = { 0, 20, 35, 50 }
Config.DETECTOR_RANGE = { 0, 15, 25, 40 }
Config.DETECTOR_MULT = { 1.00, 1.10, 1.20, 1.25 } -- M_det de la piedad
Config.SPEED_PER_LEVEL = 1.5
Config.HEALTH_BY_LEVEL = { 100, 125, 150, 175 }
Config.BAG_BY_LEVEL = { 6, 9, 13, 18 }
Config.SNIFF_RANGE = { 30, 50, 75, 100 }
Config.SNIFF_COOLDOWN = { 90, 70, 50, 35 }
Config.SNIFF_MARKS_LOST_LEVEL = 3

-- Refugio por partes (compartido por el servidor). basic = cuenta para P(entra).
Config.REFUGE_PARTS = {
	Puerta = { name = "Puerta", cost = 80, basic = true, desc = "La primera meta chiquita." },
	Cerca = { name = "Cerca", cost = 120, basic = true, desc = "Los postes rotos se vuelven un anillo." },
	Luces = { name = "Luces fluorescentes", cost = 250, basic = true, desc = "El hijo no se acerca a menos de 10 studs." },
	Paredes = { name = "Paredes amarillas", cost = 450, basic = true, desc = "Con las 4 partes, el refugio está completo." },
	Alarma = { name = "Alarma", cost = 300, desc = "Suena 5 s antes de que el hijo entre o rompa algo." },
	Refuerzo = { name = "Refuerzo", cost = 600, fromNight = 8, desc = "Bloquea el intento de romper una parte." },
}
Config.REFUGE_PART_ORDER = { "Puerta", "Cerca", "Luces", "Paredes", "Alarma", "Refuerzo" }
Config.SON_ENTER_PER_MISSING_PART = 0.25
Config.SON_ENTER_PER_EXTRA_OUTSIDE = 0.05 -- por cada jugador extra que esté afuera
Config.REPAIR_COST = 0.30 -- reparar una parte rota o robada cuesta 30 % de su precio
Config.LIGHTS_KEEP_OUT = 10
Config.ALARM_WARNING = 5
Config.BREACH_DURATION = 25 -- segundos que el hijo caza dentro del refugio
Config.REFUGE_POT_STEPS = { 25, 100 } -- donaciones al bote de la mesa

-- Consumibles baratos: siempre hay algo que comprar.
Config.CONSUMABLES = {
	Vela = { name = "Vela", cost = 20, desc = "30 s de luz donde la dejes. Sirve para la Vigilia." },
	Venda = { name = "Venda", cost = 15, desc = "Cura 25 de vida." },
}
Config.CONSUMABLE_ORDER = { "Vela", "Venda" }
Config.CANDLE_TIME = 30
Config.BANDAGE_HEAL = 25

---------------------------------------------------------------------------------------------
-- Muerte (sección 9)
---------------------------------------------------------------------------------------------
Config.CRACK_REPAIR_COST = 0.40 -- del costo del último nivel
Config.CRACK_SELF_HEAL_NIGHTS = 2
Config.GRIETAS_MAX = 3
Config.GRIETA_HEAL_NIGHTS = 3
Config.SPIRAL_SELL_BONUS = 0.5
Config.BUNDLE_RESCUE_BONUS = 0.25
Config.DAY_RESPAWN_HEALTH = 0.5
Config.DEATH_SCREEN_TIME = 4

---------------------------------------------------------------------------------------------
-- Visitante y finales (sección 10)
---------------------------------------------------------------------------------------------
Config.VISITOR_BELIEVE_TO_UNLOCK = 3
Config.VISITOR_REQUESTS_NEEDED = 5
Config.FINAL3_RED_WEIGHT = 3 -- la Noche Roja pesa ×3 cuando el Final 3 está cargado
Config.VOTE_TIME = 10

---------------------------------------------------------------------------------------------
-- Acompañante (Eco)
---------------------------------------------------------------------------------------------
Config.COMPANION_FETCH_RANGE = 120 -- R: Eco trae el objeto suelto más cercano
Config.COMPANION_FETCH_COOLDOWN = 45

---------------------------------------------------------------------------------------------
-- Minas (desde el día 2, medio visibles)
---------------------------------------------------------------------------------------------
Config.MINES_FROM_DAY = 2
Config.MINES_BASE = 6
Config.MINES_PER_DAY = 2
Config.MINES_MAX = 28
Config.MINE_RADIUS = 3
Config.MINE_DAMAGE_FRACTION = 0.3

---------------------------------------------------------------------------------------------
-- Cielo y ambiente
---------------------------------------------------------------------------------------------
-- Luna: desde la noche del día 2, mirarla fijamente acaba con Eco.
Config.MOON_FROM_DAY = 2
Config.MOON_STARE_TIME = 3
Config.MOON_DIRECTION = Vector3.new(0.35, 0.6, -0.72).Unit
Config.MOON_DISTANCE = 900
Config.MOON_RADIUS = 70
Config.MOON_SEED = 317

-- Nubes con ojos (NubeConOjos). Seis fijas sobre el mapa; Semilla fija = misma forma.
do
	local half = Config.MAP_SIZE / 2
	Config.CLOUD_SEED = 317
	Config.CLOUDS = {
		{ Posicion = Vector3.new(0, 150, -half * 0.35), Giro = 20, Escala = 1.5, Semilla = 317 },
		{ Posicion = Vector3.new(half * 0.4, 165, half * 0.15), Giro = 120, Escala = 1.1, Semilla = 2026 },
		{ Posicion = Vector3.new(-half * 0.45, 175, half * 0.2), Giro = -60, Escala = 0.95, Semilla = 88 },
		{ Posicion = Vector3.new(half * 0.1, 190, half * 0.6), Giro = 200, Escala = 1.25, Semilla = 4111 },
		{ Posicion = Vector3.new(-half * 0.6, 160, -half * 0.5), Giro = 75, Escala = 1.0, Semilla = 512 },
		{ Posicion = Vector3.new(half * 0.65, 185, -half * 0.55), Giro = -140, Escala = 1.3, Semilla = 1999 },
	}
end

Config.RUNNER_INTERVAL = 50 -- corredor deformado de día (solo cliente)
Config.RUNNER_CHANCE = 0.35
Config.HALLUCINATION_CHANCE = 0.25
Config.HALLUCINATION_INTERVAL = 40
Config.DAWN_EYE_CHANCE = 0.35

---------------------------------------------------------------------------------------------
-- NPCs y lugares fijos
---------------------------------------------------------------------------------------------
Config.NPC_CARTERO_POS = Vector3.new(-300, 0, 150) -- Y se recalcula con groundAt
Config.NPC_OCULISTA_POS = Vector3.new(270, 0, -230)
Config.NEST_POS = Vector3.new(320, 0, 310)
Config.OTHERS_COUNT = 3
Config.QUEST_ITEMS = {
	Cartero = { item = "Estampilla", name = "La Estampilla del Pasillo", reward = "carta_amor", fragment = "carta" },
	Oculista = { item = "OjoCaido", name = "El ojo que se cayó", reward = "ojo_luna", fragment = "ojo" },
}

-- Alcantarilla: laberinto oscuro con agua roja (evento del mazo).
Config.SEWER_ORIGIN = Vector3.new(-3000, -300, -3000)
Config.SEWER_CELLS = 9
Config.SEWER_CELL_SIZE = 14
Config.SEWER_CHASER_SPEED = 15
Config.SEWER_CHASE_DELAY = 3

Config.MAX_MARKERS = 30

---------------------------------------------------------------------------------------------
-- Sonidos: sube los archivos de assets/audio a Roblox y pega aquí "rbxassetid://<id>".
-- Vacío = se usa el sonido de Roblox de respaldo.
---------------------------------------------------------------------------------------------
Config.SOUNDS = {
	Hum = "", -- zumbido fluorescente (loop)
	Drone = "", -- dron grave ambiental (loop)
	Alarm = "", -- alarma para el corredor deformado / intrusión
	Lullaby = "", -- caja de música desafinada (loop)
	Whisper = "", -- susurro / ruido
	Wind = "", -- viento (loop)
	Voices = "", -- murmullo de voces lejanas (loop)
	Growl = "", -- gruñido/rugido saturado del perseguidor
	Cry = "", -- llanto / sollozos
	Scream = "", -- grito (cuando el hijo se lleva a alguien)
	Heartbeat = "", -- latido (criatura cerca, la pala del cobertizo)
	Phone = "", -- teléfono antiguo (Llamada de las 3:17)
	Fragment = "", -- sonido único al conseguir un fragmento (no se usa en ningún otro lado)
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
	Phone = "rbxasset://sounds/electronicpingshort.wav",
	Fragment = "rbxasset://sounds/electronicpingshort.wav",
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

-- Objeto vendible por id (Config.ITEMS), con su id incluido. nil si no existe.
function Config.getItem(id: string)
	local def = Config.ITEMS[id]
	return def and { id = id, name = def.name, tier = def.tier, value = def.value, sellMult = def.sellMult } or nil
end

-- Tira un objeto de la rareza dada con su valor base. `rng` es un Random (o nil = math.random).
function Config.rollItem(tier: string, rng: Random?): { id: string, name: string, value: number, tier: string }
	local pool = Config.ITEMS_BY_TIER[tier] or Config.ITEMS_BY_TIER.common
	local range = Config.ITEM_TIERS[tier] or Config.ITEM_TIERS.common
	local id = pool[if rng then rng:NextInteger(1, #pool) else math.random(#pool)]
	local value = if rng then rng:NextInteger(range[1], range[2]) else math.random(range[1], range[2])
	return { id = id, name = Config.ITEMS[id].name, value = value, tier = tier }
end

return Config
