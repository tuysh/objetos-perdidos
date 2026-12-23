-- Textos del lobby. Sol es una cosa: nunca "él" ni "ella" (ver docs/lore.md).
local Story = {}

Story.welcomeTitle = "BIENVENIDO A CASA"
Story.welcomeBody = "Sol te estaba esperando.\nTu cuarto ya está listo.\n\nElige un cuarto y acuéstate.\nSi vienes con alguien, entren al mismo cuarto."

-- Cartel sobre la puerta de cada cuarto (por tamaño de grupo)
Story.roomSigns = {
	[1] = "1\nsolo tú",
	[2] = "2\npara dos",
	[4] = "4\npara cuatro",
	[6] = "6\npara todos",
}

-- Decoración de los cuartos (Appearances/Themes.luau)
Story.dreamcoreWall = "estás a salvo aquí"
Story.aeroScreen = "Bienvenido"
Story.vaporSign = "D U E R M E"
Story.kidcoreBlocks = { "S", "O", "L" }
Story.kidcoreWindow = "¿recuerdas este cuarto?"

Story.hallSign = "SALIDA"
Story.hallSignSmall = "(no es una salida)"

-- Banner de la cola. %d: segundos, jugadores en el cuarto, camas
Story.queueCountdown = "Te quedas dormido en %d… (%d/%d)"
Story.queueFull = "No quedan camas. Espera al siguiente sueño."

-- Tableros del pasillo (server/Boards.luau, client/ModsUi.luau)
Story.dreamNotes = {
	{ "OBJETOS PERDIDOS", "En el Campo hay una mesa.\nDeja allí las ocho cosas\ny te devolveré el camino a casa." },
	{ "ANTES DE DORMIR", "Cuenta las camas de tu cuarto.\nCuando vuelvas, cuéntalas\notra vez." },
}
Story.recordsTitle = "LAS NOCHES DE HOY"
Story.recordsEmpty = "Nadie sobrevivió hoy todavía."
Story.recordsRow = "%d. %s — Noche %d"
Story.recordsSeed = "Hoy todos juegan el mismo campo."
Story.modsTitle = "MODIFICADORES"
Story.modsBody = "Para quien quiere que duela más.\nEl récord se multiplica."
Story.modsAction = "Elegir"
Story.modsPanel = "Modificadores"
Story.modsNone = "Sin modificadores"
Story.modsMult = "Récord ×%.2f"
Story.modsLocked = "Se desbloquea con: %s"
Story.modsHint = "Los lleva el primero que entra al cuarto."
Story.modsTake = "Llevar"
Story.modsRemove = "Quitar"

-- Avisos
Story.doorOpening = "Cierras los ojos."
Story.doorStudio = "No se puede dormir en Studio. Publica la experiencia para probar el viaje."
Story.doorNotConfigured = "El sueño no lleva a ningún lado todavía (falta Places.GAME)."
Story.doorFailed = "No pudiste dormir. Inténtalo otra vez."

-- Pantalla del viaje al sueño (client/QueueUi.luau, TeleportService:SetTeleportGui)
Story.travelTitle = "Cierras los ojos…"
Story.travelLine = "El campo te estaba esperando."

return Story
