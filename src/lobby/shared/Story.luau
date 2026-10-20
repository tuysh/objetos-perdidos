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

-- Avisos
Story.doorOpening = "Cierras los ojos."
Story.doorStudio = "No se puede dormir en Studio. Publica la experiencia para probar el viaje."
Story.doorNotConfigured = "El sueño no lleva a ningún lado todavía (falta Places.GAME)."
Story.doorFailed = "No pudiste dormir. Inténtalo otra vez."

return Story
