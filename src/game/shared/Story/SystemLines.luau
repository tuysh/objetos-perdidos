-- Avisos de sistema: muerte, condiciones de noche, alcantarilla, victoria.
-- No son diálogos de un personaje. Quien los muestra está anotado en cada bloque.
--
-- %s y %d los rellena el código (nombre de mejora, número de noche, etc.).

local SystemLines = {}

-- client/DeathScreen.luau. La clave es la causa que manda el servidor.
SystemLines.deathTitles = {
	Criatura = { "TE ENCONTRÓ.", "Lo que camina de noche ya conoce tu cara." },
	Mina = { "NO ERA TUYO.", "" },
	Otro = { "TE FUISTE.", "" },
}

-- server/Creature.luau arma estas frases y las manda en la pantalla de muerte.
SystemLines.deathBag = "Perdiste todo lo que cargabas en la bolsa."
SystemLines.deathUpgrade = "Perdiste un nivel de %s." -- %s = nombre de la mejora
SystemLines.deathLostItem = "Perdiste %s. Volvió a su escondite..." -- %s = nombre del objeto

SystemLines.creatureBreach = "Algo rasca la cerca..."
SystemLines.creatureAlarm = "¡La criatura está entrando al refugio! ¡CORRE!"
SystemLines.creatureLeft = "La criatura se fue... por ahora."

-- server/Nights.luau. La clave coincide con el id interno de la condición.
SystemLines.nightMods = {
	Roja = "NOCHE ROJA — no te detengas",
	Ciega = "NOCHE CIEGA — la luz es tuya",
	Muchos = "NOCHE DE MUCHOS — no estás solo",
	Silenciosa = "NOCHE SILENCIOSA — escucha",
	Ecos = "NOCHE DE ECOS — no todo brillo es verdad",
}
SystemLines.redMoon = "La Luna está roja. Algo encendió una luz en la casa."
SystemLines.survivedNight = "Sobreviviste la noche %d (+$%d)" -- noche, dinero

-- server/Sewer.luau y client/SewerFx.luau.
SystemLines.sewer = {
	smell = "Huele a óxido en algún lugar del campo.",
	enter = "No deberías estar aquí.",
	rewardPrefix = "Algo cambió en ti: ", -- el cliente añade el nombre de la mejora
	escaped = "Saliste.",
	leftBehind = "Saliste. Algo de ti se quedó abajo.",
	spitOut = "El agua subió. Te escupió afuera.",
	run = "¡CORRE!",
	caught = "Tu ambición te hizo perder más de tu humanidad.",
}

-- client/Hud.luau, al completar los 8 objetos. Se escriben a máquina, en este orden.
SystemLines.victory = {
	"Gracias.",
	"Sol tiene todo lo que perdió.",
	"Ahora falta lo que tú perdiste.",
}

-- client/Moon.luau, justo después de mirar la Luna el tiempo suficiente.
SystemLines.moonStare = "No debiste."

-- client/EyeTransition.luau, el ojo del amanecer.
SystemLines.dawnEye = "te vi"

-- server/World.luau, cuando cambia el día y hay nota nueva.
SystemLines.newNote = "Hay una nota nueva en la mesa."

return SystemLines
