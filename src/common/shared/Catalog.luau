-- Catálogo de lo que persiste entre partidas (ver Collection): logros, coleccionables,
-- modificadores de partida y cosméticos. Los fragmentos de historia están en Fragments.luau.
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
	-- docs/diseno-loop.md, sección 11
	{ id = "noche_10", name = "Diez", desc = "Llegaste a la Noche 10." },
	{ id = "noche_20", name = "Veinte", desc = "Llegaste a la Noche 20." },
	{ id = "noche_30", name = "Treinta", desc = "Llegaste a la Noche 30." },
	{ id = "roja_afuera", name = "Bajo la Luna", desc = "Sobreviviste una Noche Roja fuera del refugio." },
	{ id = "tres_condiciones", name = "Todo a la vez", desc = "Viviste 3 condiciones en una misma noche." },
	{ id = "venta_mil", name = "Buen día", desc = "Vendiste $1,000 en un solo día." },
	{ id = "alcantarilla_10", name = "Ya conoces el camino", desc = "Bajaste a la alcantarilla 10 veces." },
	{ id = "final_1", name = "Lo que tú perdiste", desc = "Devolviste las 8 cosas de Sol." },
	{ id = "final_2", name = "Ahora te toca", desc = "Pusiste la Carta y el Ojo en la mesa." },
	{ id = "final_3", name = "Le creíste a la Luna", desc = "La manta te llevó a lo oscuro." },
	{ id = "sin_morir", name = "Intacto", desc = "Terminaste una partida sin morir." },
}
Catalog.CLIENT_ACHIEVEMENTS = { ojo = true, corredor = true, casa = true }
-- "cinco_noches" (Noche 5) ya existía: se reutiliza para no perder lo guardado.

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

-- Modificadores de partida: se eligen en el lobby (Queue los manda en TeleportData), se
-- desbloquean con un logro y multiplican el récord (que va en su propia tabla).
Catalog.MODIFIERS = {
	{ id = "UnaGrieta", name = "Una grieta", desc = "Una sola muerte termina la partida.", mult = 1.5, unlock = "noche_10" },
	{ id = "SiempreRoja", name = "Siempre Roja", desc = "Todas las noches son Rojas.", mult = 1.4, unlock = "roja_afuera" },
	{ id = "SinEco", name = "Sin Eco", desc = "Nadie te sigue.", mult = 1.3, unlock = "eco_hueco" },
	{ id = "NochesLargas", name = "Noches largas", desc = "Las noches duran 50 % más.", mult = 1.25, unlock = "noche_20" },
	{ id = "SinPiedad", name = "Sin piedad", desc = "Los días secos no ayudan.", mult = 1.3, unlock = "final_1" },
}

-- Cosméticos sin ventaja. slot = dónde se equipa; unlock = cómo se gana (lo da el juego).
Catalog.SKINS = {
	{ id = "eco_1", slot = "eco", name = "Eco: cuello largo", unlock = "Verlo." },
	{ id = "eco_2", slot = "eco", name = "Eco: cabeza ladeada", unlock = "Verlo." },
	{ id = "eco_3", slot = "eco", name = "Eco: manchas de humedad", unlock = "Verlo." },
	{ id = "eco_4", slot = "eco", name = "Eco: extremidades de más", unlock = "Verlo." },
	{ id = "eco_5", slot = "eco", name = "Eco: segunda cabeza", unlock = "Verlo." },
	{ id = "lampara_rosa", slot = "lamp", name = "Lámpara rosa", color = Color3.fromRGB(255, 170, 210), unlock = "Llegar a la Noche 10." },
	{ id = "lampara_verde", slot = "lamp", name = "Lámpara verde", color = Color3.fromRGB(170, 255, 190), unlock = "Bajar 10 veces a la alcantarilla." },
	{ id = "papel_verde", slot = "wallpaper", name = "Papel tapiz verde", color = Color3.fromRGB(176, 214, 150), unlock = "Ver el Final 1." },
	{ id = "papel_nivel0", slot = "wallpaper", name = "Papel de la Habitación amarilla", color = Color3.fromRGB(214, 196, 98), unlock = "Conseguir «SOL ESTUVO AQUÍ»." },
	{ id = "gorro_batida", slot = "hat", name = "Gorro de la batida", color = Color3.fromRGB(230, 120, 60), unlock = "Caminar con Los Otros." },
	{ id = "manta", slot = "hat", name = "La manta", color = Color3.fromRGB(92, 84, 76), unlock = "Ver el Final 3." },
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
Catalog.modifierById = {}
for _, m in Catalog.MODIFIERS do
	Catalog.modifierById[m.id] = m
end
Catalog.skinById = {}
for _, k in Catalog.SKINS do
	Catalog.skinById[k.id] = k
end

-- Multiplicador de récord de un conjunto de modificadores (se multiplican entre sí).
function Catalog.modsMultiplier(mods: { [string]: boolean }): number
	local m = 1
	for id in mods do
		local def = Catalog.modifierById[id]
		if def then
			m *= def.mult
		end
	end
	return m
end

return Catalog
