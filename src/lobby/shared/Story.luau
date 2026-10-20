-- Textos del lobby. Sol es una cosa: nunca "él" ni "ella" (ver docs/lore.md).
local Story = {}

Story.welcomeTitle = "SALA DE ESPERA"
Story.welcomeBody = "Sol te estaba esperando.\nYa casi es tu turno.\n\nPárate frente a la puerta cuando estés listo.\nSi vienes con alguien, entren juntos."

Story.doorSign = "SALIDA"
Story.doorSignSmall = "(no es una salida)"

-- Banner de la cola. %d: segundos, jugadores en la cola, máximo
Story.queueCountdown = "La puerta se abre en %d… (%d/%d)"
Story.queueFull = "La puerta está llena. Espera a la siguiente."

-- Avisos
Story.doorOpening = "La puerta se abre."
Story.doorStudio = "La puerta no abre en Studio. Publica la experiencia para probar el viaje."
Story.doorNotConfigured = "La puerta no lleva a ningún lado todavía (falta Places.GAME)."
Story.doorFailed = "La puerta no abrió. Inténtalo otra vez."

return Story
