-- Avisos de sistema: muerte, condiciones de noche, alcantarilla, victoria.
-- No son diálogos de un personaje. Quien los muestra está anotado en cada bloque.
--
-- %s y %d los rellena el código (nombre de mejora, número de noche, etc.).

local SystemLines = {}

-- client/DeathScreen.luau. La clave es la causa que manda el servidor.
SystemLines.deathTitles = {
	Criatura = { "TE ENCONTRÓ.", "Lo que camina de noche ya conoce tu cara." },
	Mina = { "NO ERA TUYO.", "" },
	Luz = { "LA LUZ QUEMA.", "Sol quiso que fuera de día para siempre." },
	Agua = { "EL AGUA ESTABA QUIETA.", "" },
	Otro = { "TE FUISTE.", "" },
}
SystemLines.respawn = {
	now = "Despiertas en el refugio.",
	dawn = "Despiertas al amanecer.",
	never = "Ya no vas a despertar en esta partida.",
}

-- server/Death.luau arma estas frases (pantalla de muerte y avisos).
SystemLines.death = {
	bundle = "Lo que cargabas quedó en un bulto donde caíste. Dura hasta el atardecer.",
	cracked = "Tu %s quedó agrietada.", -- %s = mejora
	grietas = "Grietas: %d de %d.",
	out = "Con todas las grietas abiertas, el hijo te lleva.",
	bundleTake = "Recoger",
	bundleOf = "El bulto de %s",
	bundleBack = "Recuperaste tu bulto.",
	bundleCarry = "Llevas el bulto de %s. Tráelo al refugio.",
	rescued = "%s trajo tu bulto al refugio.",
	rescueReward = "Rescataste un bulto (+$%d).",
}

-- server/Creature.luau
SystemLines.creatureBreach = "Algo rasca la cerca..."
SystemLines.creatureAlarm = "¡El hijo está entrando al refugio! ¡CORRE!"
SystemLines.creatureLeft = "El hijo se fue... por ahora."
SystemLines.creatureBang = "Algo golpea las paredes del refugio."
SystemLines.creatureBlocked = "Algo empujó el refuerzo toda la noche. No pasó."
SystemLines.creatureBreaking = "¡El hijo está rompiendo el refugio!"
SystemLines.creatureBroke = "El hijo rompió %s." -- %s = parte

-- server/Digging.luau, server/World.luau
SystemLines.dig = { equip = "Equipa tu pala para excavar.", pick = "Recoger" }
SystemLines.lostFound = "%s encontró %s. Hay que llevárselo a Sol." -- jugador, objeto
SystemLines.delivered = "%s le devolvió a Sol %s (%d/%d)." -- jugador, objeto, k, 8
SystemLines.deliverReward = "Sol te dio $%d."
SystemLines.beacon = "Una luz se encendió a lo lejos..."

-- server/Shop.luau
SystemLines.shop = {
	onlyRefuge = "Solo dentro del refugio.",
	bagEmpty = "Tu bolsa está vacía.",
	sold = "Vendiste %d objeto(s) por $%d.",
	poor = "Te faltan $%d.",
	maxed = "%s ya está al máximo.",
	bought = "Compraste %s (nivel %d).",
	boughtItem = "Compraste: %s.",
	notYet = "%s se vende desde la Noche %d.",
	partBought = "%s compró %s para el refugio.",
	partRepaired = "%s reparó %s.",
	crackFixed = "Reparaste tu %s.",
}

-- server/Consumables.luau
SystemLines.items = { fullHealth = "Ya tienes toda la vida." }

-- client/EventCardUi.luau: la etiqueta de la carta del mazo.
SystemLines.eventCard = { day = "HOY", night = "ESTA NOCHE" }

-- client/NoteUi.luau: las notas de Sol.
SystemLines.noteDay = "Nota del día %d"
SystemLines.noteClose = "Doblarla"

-- client/MapUi.luau: el tablero del mapa del refugio.
SystemLines.mapUi = {
	title = "Mapa",
	hint = "Clic: marcar · clic en tu marca: borrarla",
	hintPad = "Stick: mover · A: marcar o borrar",
	hintTouch = "Toca: marcar · toca tu marca: borrarla",
	full = "Ya no te caben más marcas. Borra alguna.",
	team = "Equipo",
	alone = "Nadie más. Tus marcas se quedan aquí.",
	you = "Tú",
	where = "%s · %d m", -- casilla y distancia
	here = "%s · aquí",
	down = "caído",
	away = "en otra parte",
	legend = "Qué es qué",
	keys = {
		refuge = "el refugio",
		marks = "tus marcas y las de los demás",
		flashes = "destellos que viste",
		dug = "ya cavado hoy",
		things = "bultos y cosas tiradas",
	},
	refuge = "Refugio",
	static = "sin señal",
	places = {
		Cartero = "Cartero",
		Oculista = "Oculista",
		nest = "El Nido",
		sewer = "Alcantarilla",
		door = "Una puerta rara",
		tv = "Noticiero",
		green = "Pasto verde",
		pool = "Piscina",
	},
}

-- client/Hotbar.luau: el botón redondo de las pantallas táctiles, según lo que tengas en la mano.
SystemLines.hotbar = { use = { dig = "Cavar", candle = "Vela", bandage = "Curar" } }

-- server/Nights.luau. La clave coincide con el id interno de la condición.
SystemLines.nightMods = {
	Roja = "NOCHE ROJA — no te detengas",
	Ciega = "NOCHE CIEGA — la luz es tuya",
	Muchos = "NOCHE DE MUCHOS — no estás solo",
	Silenciosa = "NOCHE SILENCIOSA — escucha",
	Ecos = "NOCHE DE ECOS — no todo brillo es verdad",
}
SystemLines.redMoon = "La Luna está roja. Algo encendió una luz en la casa."
SystemLines.redPeak = "Son las 3:17. La Luna gotea."
SystemLines.duskConditions = "Esta noche: %s" -- las condiciones, al empezar el atardecer
SystemLines.clockStutter = "¿Ya era de noche?"

-- server/Sewer.luau y client/SewerFx.luau.
SystemLines.sewer = {
	smell = "Huele a óxido en algún lugar del campo.",
	enter = "No deberías estar aquí.",
	rewardPrefix = "Algo cambió en ti: ", -- el cliente añade el nombre de la mejora
	escaped = "Saliste.",
	leftBehind = "Saliste. Algo de ti se quedó abajo.",
	spitOut = "El agua subió. Te escupió afuera.",
	run = "¡CORRE!",
	caught = "La culpa cobra.",
	caughtNothing = "No tenías nada que te pudiera quitar.",
	caughtLost = "Lo que ganaste abajo se quedó abajo: %s.",
	choose = "Algo late. Puedes llevarte una de estas.",
	heartSpeaker = "Lo que late",
}

-- client/Hud.luau, al completar los 8 objetos. Se escriben a máquina, en este orden.
SystemLines.victory = {
	"Gracias.",
	"Sol tiene todo lo que perdió.",
	"Ahora falta lo que tú perdiste.",
}

-- client/Hud.luau (barra, avisos de la pala y lo que cargas)
SystemLines.hud = {
	night = "NOCHE %d",
	day = "DÍA %d",
	dusk = "ATARDECER",
	money = "%s",
	bag = "Bolsa %d/%d (%s)",
	bagShort = "%d/%d  ·  %s", -- mochila: cuántas, cabe, cuánto vale
	sol = "Sol %d/%d",
	solShort = "Sol",
	detector = "Detector",
	carrying = "Llevas: %s · a la mesa de Sol",
	carryPart = "Llevas: %s · al refugio",
	carryBundle = "Llevas un bulto · al refugio",
	pot = "Bote %s",
	streak = "Racha %d",
	digging = "Cavando… (%d/%d)",
	empty = "No había nada aquí.",
	dug = "Aquí ya cavaste hoy.",
	found = "Encontraste: %s (%s)",
	lost = "¡%s!",
	bagfull = "Tu bolsa está llena. Vende en el refugio.",
	burning = "LA LUZ QUEMA — busca sombra",
	tiers = { common = "común", uncommon = "poco común", rare = "raro", lost = "de Sol" },
}

-- client/DawnUi.luau: el resumen del amanecer
SystemLines.dawn = {
	title = "NOCHE %d",
	bonus = "Bono por sobrevivir: +%s",
	died = "Esta noche no hubo bono: caíste.",
	streak = "Racha: %d noches",
	objects = "Lo de Sol: %d/%d",
	record = "Tu récord: %d",
	newRecord = "¡Nuevo récord!",
	conditions = "Sobreviviste: %s",
	outside = "Saliste a buscar: ×1.5",
	crackHealed = "Tus mejoras agrietadas sanaron solas.",
	grietaHealed = "Se cerró una grieta.",
	skip = "Seguir",
}

-- client/VoteUi.luau
SystemLines.vote = { title = "Decidan", seconds = "%d s", voted = "Votaste. Esperando a los demás…" }

-- client/SpectateUi.luau
SystemLines.spectate = {
	night = "Estás dormido. Despiertas al amanecer.",
	out = "El hijo te llevó. Miras desde lejos.",
	next = "Ver a otro",
}

-- client/ShopUi.luau
SystemLines.shopUi = {
	title = "Tienda",
	tabs = { upgrades = "Mejoras", refuge = "Refugio", items = "Cosas" },
	level = "%s (Nv %d/%d)",
	cracked = "AGRIETADA",
	buy = "Comprar %s",
	repair = "Reparar %s",
	max = "MAX",
	owned = "Comprada",
	broken = "Rota",
	stolen = "Robada",
	fromNight = "Desde la Noche %d",
	pot = "El bote paga primero: %s",
	sellMult = "Hoy se vende a ×%.2f",
	count = "Tienes %d",
}

-- client/Moon.luau, justo después de mirar la Luna el tiempo suficiente.
SystemLines.moonStare = "No debiste."

-- client/EyeTransition.luau, el ojo del amanecer.
SystemLines.dawnEye = "te vi"

-- server/World.luau, cuando cambia el día y hay nota nueva.
SystemLines.newNote = "Hay una nota nueva en la mesa."

return SystemLines
