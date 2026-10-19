-- Lo que dice Eco. Lo habla server/Companion.luau (globo sobre la cabeza, no el cuadro de diálogo).
--
-- Formato:
--   %n     se cambia por el DisplayName de quien acompaña.
--   a|b    Eco dice "a" y, unos segundos después, "b" (suele contradecirse).
--          La barra es parte del formato: no la uses dentro de una frase normal.
--
-- deform[nivel] son frases extra tras salir de la alcantarilla.
-- El nivel 1 es deform[1]. Companion.deform dice siempre la primera frase del nivel nuevo.

local EcoLines = {}

EcoLines.ambient = {
	"%n, ¿por qué caminas así?",
	"%n. %n. Solo quería decirlo.",
	"¿Quién te puso %n? No te queda.",
	"Si oyes tu nombre, no contestes, %n.",
	"Sol no tiene cara. Sol tiene muchas.",
	"Sol lo quiere de vuelta. Todo. También a ti.",
	"Sol no duerme. Sol espera.",
	"Lo de Sol huele a leche tibia.",
	"Sonríe. Sol está mirando.",
	"Esa casa es tuya. ¿No te acuerdas?",
	"En la casa de la colina hay una luz. Nadie la prendió.",
	"No vayas a la casa. Ya estás en la casa.",
	"Antes había más gente aquí. Se fueron caminando hacia la casa.",
	"Hay una puerta en la colina. No tiene pared.",
	"Me gusta estar contigo.|Nunca dije eso.",
	"Ya encontramos todo.|No. No encontramos nada.",
	"Estoy detrás de ti.|Perdón. Estoy delante.",
	"Juguemos a que no estoy.|Perdiste.",
	"Cierra los ojos y cuenta hasta diez.|No me moví. Te lo juro.",
	"...",
	"...",
	". . .",
	"Hoy es martes. Siempre es martes.",
	"El cielo está demasiado bonito. No debería.",
	"Ese árbol estaba más lejos ayer.",
	"La hierba está tibia. Como si alguien acabara de levantarse.",
	"Me acuerdo de este sitio. Nunca estuve aquí.",
	"Las 3:17. Otra vez las 3:17.",
	"Cuento tus pasos. Ibas por el 4.000. Otra vez el 1.",
	"¿Por qué parpadeas tan seguido?",
	"Tu sombra se movió primero.",
	"No me mires mientras camino.",
	"Aquí el eco llega antes que la voz. Yo soy el eco.",
	"Tengo tu voz guardada. Por si acaso.",
	"Si te quedas quieto, el lugar te encuentra.",
	"No es el viento.",
	"Sol me salvó. Por eso estoy aquí. Por eso tú estás aquí.",
	"Antes no tenía forma. Sol me prestó esta.",
	"Le debo todo a Sol. Tú también, pero aún no lo sabes.",
	"Sol me sacó del agua roja. No le digas que te lo conté.",
	"Cuando Sol me salvó, dejó de salvar a otro.",
	"Sol me salvó y yo no pedí que lo hiciera.",
	"Estaba debajo de todo. Sol metió la mano y me sacó. Estaba tibia.",
	"Por Sol camino. Por Sol hablo. Por Sol te sigo.",
	"Sol salvó a uno. Los demás seguimos esperando.",
	"Si Sol llora, es porque me salvó a mí y no al otro.",
}

EcoLines.moon = {
	"No mires la Luna. Yo no quiero irme.",
	"La Luna sabe mi nombre. No se lo digas.",
	"Si miras arriba esta noche, me apago.",
	"La Luna no es la Luna. Es un ojo de lado.",
}

-- Índice = nivel de deformidad (1 a 4). Añadir una fila sube el máximo.
EcoLines.deform = {
	{ "Me siento más cerca de ti.", "Me estiré para verte mejor, %n.", "Sol me salvó así. Con el cuello largo." },
	{ "¿Por qué me miras así? Así me hiciste.", "Tengo más brazos. No sé de quién son.", "Sol me dio la forma. Yo le puse los brazos." },
	{ "La otra cabeza no habla. Escucha.", "Bajaste y yo cambié. ¿Te parece justo, %n?", "Sol me sacó del agua roja y volví distinto." },
	{ "Ya casi me parezco a lo de abajo.", "No me arregles. Me gusta doler así.", "Cada vez que subes, yo bajo un poco.", "Sol me salvó. Esto es lo que quedó de salvarme." },
}

EcoLines.stare = { "¿Por qué te detuviste?", "...", "%n.", "Sigo aquí.", "Te estoy viendo pensar." }
EcoLines.send = { "Vuelvo antes de que oscurezca. Creo.", "Voy. No me sigas.", "Hay algo detrás de la pared. Lo traigo." }

EcoLines.sniffEmpty = "No huele a nada. Nada huele a nada."
EcoLines.sniffStart = "*olfatea* ...por aquí."
EcoLines.sniffFound = "Aquí. Huele a ayer."
EcoLines.sniffRest = "Eco necesita descansar la nariz (%ds)" -- %d = segundos que faltan

EcoLines.dayTwoNote = "Sol dejó otra nota. No la leas en voz alta."
EcoLines.nightLeave = "Voy a esperar en el pasillo."
EcoLines.moonBroken = "Algo se rompió en el pasillo."
EcoLines.nameTag = "Eco"

-- Eco repite la última acción del jugador. Las claves son nombres de RemoteEvent.
EcoLines.actions = { Dig = "Cavaste", Sell = "Vendiste", Buy = "Compraste", AddMarker = "Marcaste" }
EcoLines.jumped = "Saltaste"

EcoLines.promptSend = "Enviar a buscar"
EcoLines.promptSniff = "Olfatear"

function EcoLines.maxDeform(): number
	return #EcoLines.deform
end

return EcoLines
