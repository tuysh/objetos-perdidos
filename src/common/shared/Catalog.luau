-- Catálogo de logros y coleccionables: lo ÚNICO que persiste entre sesiones (ver Collection).
-- Lo usan ambos places: el juego los otorga y el lobby los muestra.
local Catalog = {}

Catalog.COLLECTION_DATASTORE = "ObjetosPerdidos_Coleccion_v1"

-- Logros (se guardan). Los marcados en CLIENT_ACHIEVEMENTS los reporta el cliente (CollectionRemotes.ClientEvent).
Catalog.ACHIEVEMENTS = {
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
Catalog.CLIENT_ACHIEVEMENTS = { ojo = true, corredor = true, casa = true }

-- Coleccionables raros (se guardan): salen al azar al excavar, recoger, sobrevivir, etc.
Catalog.COLLECTIBLES = {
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

-- Índices por id para búsquedas rápidas.
Catalog.achievementById = {}
for _, a in Catalog.ACHIEVEMENTS do
	Catalog.achievementById[a.id] = a
end
Catalog.collectibleById = {}
for _, c in Catalog.COLLECTIBLES do
	Catalog.collectibleById[c.id] = c
end

return Catalog
