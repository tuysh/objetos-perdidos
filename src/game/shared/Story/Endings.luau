-- Textos de los finales (docs/diseno-loop.md, sección 10) y de la pantalla de fin de partida.
-- Los muestra client/FinalUi.luau; los decide server/Endings.luau.
-- Los finales de Paco no cambian: si Paco pasa el texto definitivo, va aquí tal cual.

local Endings = {}

-- Final 1: «Lo que tú perdiste» (los 8 objetos devueltos). Se escribe a máquina, en orden.
Endings.final1 = {
	title = "Lo que tú perdiste",
	lines = {
		"Gracias.",
		"Sol tiene todo lo que perdió.",
		"Ahora falta lo que tú perdiste.",
	},
}

-- Final 2: «Ahora te toca que te busquen» (8 objetos + la Carta y el Ojo + Verdad).
Endings.final2 = {
	title = "Ahora te toca que te busquen",
	lines = {
		"La Carta y el Ojo están en la mesa.",
		"Sol los mira con todas sus caras a la vez.",
		"Ya no queda nada que buscar en el campo.",
		"Ahora te toca que te busquen.",
	},
}

-- Final 3 (secreto): creerle a la Luna.
Endings.final3 = {
	title = "Le creíste a la Luna",
	lines = {
		"Ahora sí la oyes.",
		"En lo oscuro no nos ve.",
		"...",
	},
	continued = "CONTINUARÁ",
}

-- Al entregar el 8.º objeto con la Carta y el Ojo en la colección (voto).
Endings.placeVote = {
	question = "La Carta y el Ojo aparecieron en la mesa. ¿Los ponen junto a lo de Sol?",
	options = { { id = "place", label = "Ponerlos" }, { id = "keep", label = "No" } },
}
Endings.rejected = "La mesa no los acepta. Todavía no dijiste toda la verdad."

-- Fin de partida (todos con sus grietas abiertas)
Endings.gameover = {
	title = "TE LLEVÓ",
	lines = { "El hijo te cargó hasta el nido.", "Sol sigue buscando." },
}

-- Pantalla de récord (cualquier final)
Endings.record = {
	nights = "Noche %d", -- noches sobrevividas
	best = "Tu récord: %d",
	newBest = "¡Nuevo récord!",
	missing = "Te faltaron %d noches para tu récord.",
	fragments = "Fragmentos: %d de %d",
	nextFragment = "Te falta: %s", -- la pista en silueta de un fragmento
	nextModifier = "Casi desbloqueas: %s (%s)",
}

-- Botones
Endings.buttons = {
	loop = "El bucle sigue",
	lobby = "Volver a la sala de espera",
	restart = "Empezar otra vez",
}
Endings.loopVote = {
	question = "¿Siguen? La cuenta de noches no se reinicia y aparecen 8 objetos otra vez.",
	options = { { id = "loop", label = "El bucle sigue" }, { id = "lobby", label = "Volver al lobby" } },
}
Endings.loopStart = "El bucle sigue. Sol perdió 8 cosas otra vez. O las mismas."

return Endings
