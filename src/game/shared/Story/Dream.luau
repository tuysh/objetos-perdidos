-- Textos del sueño. Los identificadores de los objetos pertenecen a Config.LOST_ITEMS.
local Dream = {}

Dream.places = {
	Field = "El Campo", Hall = "Pasillo 204", Pool = "Piscina vacía",
	School = "Escuela de domingo", Park = "Parque de las tres",
	Gallery = "Galería cerrada", Party = "Salón de cumpleaños",
	Station = "Terminal sin salidas", Beach = "Playa cubierta", Bedroom = "Tu cuarto",
}

Dream.sounds = {
	Field = "Pasos en hierba", Hall = "Un vals", Pool = "Un chapoteo",
	School = "Dos timbres", Park = "Un chirrido", Gallery = "Un tintineo",
	Party = "Una nana", Station = "Estática", Beach = "Oleaje", Bedroom = "Una cajita de música",
	Reloj = "Dos latidos", Diario = "Cruje la madera", Medalla = "Roce de papel",
	Caja = "Una campanilla", Reflection = "Pasos en el cristal",
	left = "a la izquierda", right = "a la derecha", front = "delante", back = "detrás", close = "muy cerca",
	page = "Papel · ",
}

Dream.sign = {
	drop = "LÍMITE\nDE CAÍDA\n?????",
	chalk = "Hoy tampoco viniste.",
	lesson = "DOMINGO\nMañana es domingo.",
	shop = "ALIANZAS", wait = "NO TE MUEVAS", hours = "VOLVEMOS AYER", photo = "FOTOS",
	cake = "¡FELIZ CUMPLEAÑOS!", stop = "ANDÉN", bus = "FUERA DE SERVICIO",
	times = "03:17     DEMORADO\n03:17     DEMORADO\n03:17     DEMORADO",
	waves = "MAR ABIERTO", shallow = "0 m",
}

local prompts = {
	EnterHouse = { "Abrir", "La casa" },
	Lock = { "Tirar", "Candado" },
	Table = { "Mirar la nota", "Mesa de Sol" }, Give = { "Devolver objetos", "Mesa de Sol" },
	Eco = { "Escuchar", "Eco" }, Door = { "Llamar", "Habitación 204" },
	Lift = { "Abrir", "Habitación 204" }, Board = { "Mirar abajo", "Trampolín" },
	HallCorner = { "Despegar", "Papel pintado" }, PoolCorner = { "Levantar", "Almohada" },
	Swing = { "Sentarse", "Columpio" },
	Chair = { "Sentarse", "Mi sitio" }, Shadow = { "Buscar a alguien", "Sombra" },
	Beacon = { "Seguir la luz", "Faro" }, Window = { "Mirar afuera", "La otra ventana" },
}

function Dream.prompt(id, pending)
	if id=="Table" and pending then id="Give" end
	if id:match("^Door") then id="Door" end
	if id:match("^Rest") then id="Swing" end
	return prompts[id] or { "Recoger", "Objeto perdido" }
end

Dream.hints = {
	Field = "Prueba el tendedero o la escalera. Una raya blanca en el suelo marca cada paso.",
	Hall = "El pasillo está cerrado. De una habitación sale aire de la colina.",
	Pool = "Alguien se secó los pies en la pared. ¿Qué se ve desde el trampolín?",
	School = "Una sombra juega sola. Hay un número que nunca pisa.",
	Park = "Los tres columpios están quietos. Mira el suelo.",
	Gallery = "En la joyería hay unas huellas ante el cristal. Quédate ahí un momento.",
	Party = "Hay más sillas que platos. Alguien te guardó un sitio.",
	Station = "El autobús llegó vacío. La sombra de la ventanilla tiene dueño.",
	Beach = "El faro busca algo en la arena. Acércate a la torre.",
	Bedroom = "La puerta vuelve al Campo. Con cada entrega cambia algo en tu cuarto.",
}

Dream.lines = {
	Lock = "Al tirar del candado oyes un golpe bajo la mesa de Sol.",
	Fence = "Al otro lado de la valla está la misma mesa. La vela sigue encendida.",
	Fell = "La hierba te roza la cara. Tienes los bolsillos llenos de nubes.",
	Note = "Sol perdió ocho cosas. Si las encuentras, déjalas aquí. La foto se rompió en dos.",
	Eco = "La ropa se seca aquí, pero su sombra está dentro. Y alguien durmió donde ya no queda agua.",
	Lift = "Entra una ráfaga. Algo asoma por debajo del papel.",
	Board = "Desde aquí parece una cama. Alguien dejó algo bajo la almohada.",
	HallCorner = "Un trozo de fotografía. Huele a hierba recién cortada.",
	PoolCorner = "Un trozo de fotografía. El papel sigue mojado.",
	Together = "Las dos esquinas encajan. Abre el álbum y atraviesa la foto.",
	Skip = "La sombra se detiene. Se ha abierto un pupitre.",
	Swing = "Esa sombra llega hasta una raíz. Debajo suena un reloj.",
	Rest = "Los eslabones están fríos. La sombra no se mueve.",
	Reflection = "Tú te has parado. Tu reflejo ha seguido hasta la otra vitrina.",
	Chair = "Desde esta silla se ve una manivela bajo el mantel.",
	Shadow = "El asiento está vacío. Alguien dejó un sobre dentro del autobús.",
	Beacon = "La luz se ha detenido. Hay algo en la arena.",
	Foto = "En la foto ya se ve a la familia. Falta una cara. Devuélvela a la mesa.",
	Given = "Sol se lo lleva. Algo ha cambiado en tu cuarto.",
	Pillow = "Había una almohada en el tendedero. Ahora hay dos.",
	Under = "Siete cosas. Sol ha puesto la última bajo la almohada que sobra.",
	Llave = "Una llave. Donde había una pared acaba de aparecer un pasillo.",
	Window = "Esa es la mesa de Sol. Abajo, en la hierba, sigues durmiendo.",
	Path = "Ocho cosas en la mesa. Se ha abierto la valla. La casa te espera.",
	End = "Fin del capítulo 1",
	Memory = "Un instante, tu cuarto. La vista desde la cama que no era tuya.",
	Stay = "El otro lado todavía no aparece. Aléjate un paso y vuelve a intentarlo.",
	Studio = "El viaje al vestíbulo solo funciona en Roblox publicado.",
	Failed = "El vestíbulo no respondió. Puedes intentarlo de nuevo o seguir explorando.",
}

Dream.album = {
	name = "Álbum", title = "Objetos Perdidos", photo = "Foto", chart = "Caminos", items = "Objetos",
	door = "Atravesar la foto", leave = "Volver al vestíbulo", go = "Volver", ending = "Despertar",
	empty = "Faltan las dos esquinas. Queda el dibujo de una cama.",
	half = "Falta una esquina. La foto se mueve cuando soplas.",
	whole = "Hay una habitación al otro lado del papel.",
	copy = "Esta copia conserva el camino a tu cuarto.",
	home = "Ya estás en el cuarto. Cruza la puerta para volver al Campo.",
	discovered = "Aquí ves los pasos que ya cruzamos. El punto marca dónde recogimos algo.",
	held = "En el álbum", returned = "En la mesa", missing = "Todavía perdido",
	counter = "%d de 8 en la mesa", unknown = "Sin encontrar",
	memory = "La cama que sobra", memoryTab = "Recuerdo",
	pending = "Hay algo para devolver en la mesa del Campo.",
	complete = "La llave ha abierto la valla del Campo. Sigue la pasarela blanca hasta la casa.",
	stay = "Seguir explorando", audio = "Audio",
	music = "Música", air = "Ambiente", effects = "Efectos y pistas",
	lower = "Bajar", raise = "Subir", reset = "Restablecer",
	visual = "Subtítulos de pistas", direction = "Muestra de dónde viene cada pista sonora.",
	enable = "Activar", disable = "Desactivar",
	mix = "Volumen", personal = "Solo para ti en esta partida.",
}

-- El mismo plano sirve para quien abrió la pista y para quien llegó después.
local discoveries = {
	Hall = { "Lift", "HallCorner", "Junto a la puerta iluminada se ha despegado un trozo de papel." },
	Pool = { "Board", "PoolCorner", "Baja al fondo de la piscina. Asoma una esquina bajo la almohada de azulejos." },
	School = { "Skip", "Diario", "Entre los pupitres hay uno abierto. Mira dentro." },
	Park = { "Swing", "Reloj", "Sigue la sombra larga del columpio hasta las raíces del árbol." },
	Gallery = { "Reflection", "Anillo", "Busca el cojín de la vitrina donde se detuvo el reflejo." },
	Party = { "Chair", "Caja", "Asómate bajo el mantel, junto a la silla rosa." },
	Station = { "Shadow", "Medalla", "Sube al autobús. En uno de los asientos hay un sobre blanco." },
	Beach = { "Beacon", "Brujula", "Una mancha de luz se ha quedado quieta en la arena." },
}

function Dream.discovered(room, data)
	local clue = discoveries[room]
	if not clue then return false end
	local id = clue[2]
	return data.flags[id] or data.found[id] or false
end

function Dream.hint(room, data)
	local flags = data.flags
	if data.count==8 then return Dream.album.complete end
	if data.found.Llave then
		if room=="Bedroom" then return "Hay un hueco nuevo en la pared. La puerta de siempre te lleva a la mesa." end
		return "Lleva la llave a la mesa de Sol, en el Campo."
	end
	if data.count==7 then
		return if room=="Bedroom" then Dream.lines.Under else "Atraviesa la foto otra vez. Sol ha dejado algo en la cama que sobra."
	end
	if room=="Field" then
		for item in data.found do
			if not data.delivered[item] then return Dream.album.pending end
		end
	end
	local clue = discoveries[room]
	if clue and flags[clue[1]] and not Dream.discovered(room,data) then return clue[3] end
	if flags.HallCorner and flags.PoolCorner and not data.found.Foto and (not clue or Dream.discovered(room,data)) then
		return if room=="Bedroom" then "Cruza la puerta para llevar la foto al Campo." else Dream.lines.Together
	end
	if Dream.discovered(room,data) then
		if room=="Hall" and not flags.PoolCorner then return "Falta la otra esquina. Un armario de toallas comunica con la piscina." end
		if room=="Pool" and not flags.HallCorner then return "Falta la otra esquina. Busca el paso del vestuario al Pasillo 204." end
		return "Ya recogimos lo que había aquí. Las rayas blancas llevan a otros lugares."
	end
	return Dream.hints[room]
end

return Dream
