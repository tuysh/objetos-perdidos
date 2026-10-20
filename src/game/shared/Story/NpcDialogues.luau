-- Diálogos de NPCs. Los muestra client/DialogueUi.luau; el servidor (server/Npcs/*) elige la fase.
-- Regla: Sol es una cosa (nunca "él" ni "ella"). La historia de Paco manda (docs/diseno-loop.md).
--
-- Ids de botón (protocolo con server/Npcs; el texto `label` sí se puede reescribir):
--   need    pide el encargo            give     entrega lo que trae
--   stamp   entrega la Estampilla      test     prueba de la vista
--   a1..a3  respuestas de la prueba    yes/no   "¿no la oyes?"
--   why     el visitante explica       candle   darle la última vela
--   let / distract   la Batida         bye      cerrar         end   cierra el agradecimiento

local NpcDialogues = {}

NpcDialogues.doneLine = { "..." }

---------------------------------------------------------------------------------------------
-- El Cartero (evento del mazo): un sobre a un marco de puerta antes del atardecer.
-- Con la Estampilla del Pasillo entrega la Carta, y el hijo se lo lleva.
---------------------------------------------------------------------------------------------
NpcDialogues.cartero = {
	speaker = "El Cartero",
	intro = {
		"Buenas tardes. Correo. Siempre correo.",
		"Tengo una carta para Sol. Destinatario: Sol. Dirección: el campo, la colina, la casa que siempre está lejos.",
		"Con todo respeto, le advierto: de noche camina el hijo de Sol y la Luna. No tiene matasellos. No tiene cara.",
		"Se lleva lo que no está sellado. Usted no está sellado.",
	},
	need = {
		"Un encargo, entonces. Este sobre va a un marco de puerta del campo. Uno solo, sin pared.",
		"Antes de que oscurezca. De noche los marcos no reciben correo.",
		"No lo abra. Si lo abre, ya no es para el marco. Es para usted.",
	},
	waiting = {
		"¿El sobre? Al marco. Antes del atardecer.",
		"Uno, dos, tres. Uno, dos, tres. Disculpe. Cuento cuando espero.",
	},
	delivered = "El marco firmó. Tome su pago: $%d.", -- Notify al entregar en la puerta
	late = "Se hizo de noche. El sobre ya no vale.",
	done = { "Hoy ya no hay más correo. Mañana. O ayer." },
	stampAsk = "Usted huele a pasillo. ¿Trae la estampilla?",
	thanks = {
		"Perfecto. Perfecto. Matasellado. Fecha: hoy. Fecha: hace treinta años. Las dos son correctas.",
		"Tome. Ábrala usted. Sol ya no lee. Sol solo llora.",
		"Ya terminé mi ruta. ¿Oye eso? Alguien viene a firmar el recibo.",
	},
	options = {
		intro = { { id = "need", label = "¿Tiene un encargo?" }, { id = "bye", label = "Adiós" } },
		stamp = { id = "stamp", label = "Traigo la estampilla" },
		waiting = { { id = "bye", label = "Ya voy" } },
		afterNeed = { { id = "bye", label = "Entendido" } },
		done = { { id = "bye", label = "Adiós" } },
		thanks = { { id = "end", label = "..." } },
	},
}

---------------------------------------------------------------------------------------------
-- La Oculista (evento del mazo): prueba de la vista (destellos más claros esta noche) y el ojo
-- que se le cayó en el Nido. Con el ojo da el Ojo de la Luna, y el hijo se la lleva.
---------------------------------------------------------------------------------------------
NpcDialogues.oculista = {
	speaker = "La Oculista",
	-- Texto de la tabla optométrica (SurfaceGui). La 3.ª línea es la respuesta de la prueba.
	eyeChart = "S\nO L\nN O D\nU E R M\nE",
	intro = {
		"Siéntese. No parpadee.",
		"Sol ve con muchas caras. Le dio una al hijo. El hijo de Sol y la Luna. Desde entonces Sol ve mal.",
		"Si de noche algo le mira sin cara, no devuelva la mirada. Diagnóstico: se lo lleva.",
	},
	test = {
		"Lea la tabla. La tercera línea. Tiene veinte segundos.",
	},
	testOptions = {
		{ id = "a1", label = "N O D" },
		{ id = "a2", label = "U E R M" },
		{ id = "a3", label = "O L" },
	},
	testAnswer = "a1",
	testPass = { "Correcto. Esta noche verá las luces de Sol mejor que nadie. Lástima." },
	testFail = { "Incorrecto. Parpadeó. Lo anoté." },
	testLate = { "Tardó. Los ojos se cansan. Los de usted, no los míos." },
	testDone = { "Ya lo revisé hoy. Su vista no va a mejorar más. No hoy." },
	need = {
		"Me falta un ojo. No mío. Del paciente.",
		"Se me cayó donde duerme el hijo. Donde el pasto está negro. Solo se puede entrar cuando el nido se abre.",
		"No se quede mucho. El hijo despierta con los parpadeos.",
	},
	waiting = { "¿El ojo? Donde el pasto está negro. Cuando se abra." },
	hasItem = { "Lo trae. Lo veo. Me ve." },
	thanks = {
		"Pupila dilatada. Está vivo. Bien.",
		"Quédeselo. Es de la Luna. Ve las luces de Sol mejor que nosotros. Verá el doble.",
		"Ahora cierre los ojos. Yo no puedo cerrarlos. Algo viene por mí y no quiero verlo llegar.",
	},
	options = {
		intro = { { id = "test", label = "Prueba de la vista" }, { id = "need", label = "¿Qué necesita?" }, { id = "bye", label = "Adiós" } },
		introDone = { { id = "test", label = "Prueba de la vista" }, { id = "bye", label = "Adiós" } },
		give = { id = "give", label = "Traigo el ojo" },
		afterNeed = { { id = "bye", label = "Entendido" } },
		bye = { { id = "bye", label = "Adiós" } },
		thanks = { { id = "end", label = "..." } },
	},
}

---------------------------------------------------------------------------------------------
-- "Los otros": una frase al azar y se acaba. Hablan de día.
---------------------------------------------------------------------------------------------
NpcDialogues.others = {
	speaker = "Alguien",
	bye = { { id = "bye", label = "Adiós" } },
	lines = {
		"Sol me salvó una vez. Todavía me está salvando. No puedo parar de ser salvado.",
		"¿Tú también eres de Sol?",
		"Sol tiene un hijo. No digas su nombre, no tiene.",
		"Sol llora cuando no le miras. Sol llora cuando le miras.",
		"Perdí algo. Sol también. Somos parecidos.",
		"Las cosas de Sol no se perdieron. Se las llevaron.",
		"La Luna y Sol se querían. Por eso pasó lo que pasó.",
		"Sol le dio una cara al bebé. Era la cara que usaba para sonreír.",
		"No camino hacia la casa. La casa camina hacia mí.",
		"¿Qué día es? No contestes. Siempre aciertan y me da miedo.",
		"Eco te sigue porque le debe algo a Sol. Tú también le debes algo.",
		"Antes tenía cara. Se la presté a alguien.",
		"Si oyes llorar de noche, es la Luna. Si oyes reír, no es nadie.",
		"Sol cuenta sus cosas: siete, siete, siete. Siempre le falta una.",
		"No me mires tanto. Me gastas.",
		"Me llamo... me llamaba... ¿cómo te llamabas tú? Ese.",
		"El hijo no tiene hambre. Solo quiere que lo carguen.",
		"Sol me dijo que esperara aquí. Hace mucho.",
		"Hay más de nosotros. Siempre uno menos que ayer.",
		"Cuando el hijo corre no hace ruido con los pies. Hace ruido con la boca.",
		"La hierba sabe tu nombre. Pisa suave.",
		"El Cartero sigue esperando. El Cartero siempre espera.",
		"La de los ojos no parpadea desde que vio al hijo.",
		"Sol no está triste. Sol se desespera. Es distinto: lo triste se queda quieto.",
		"Shhh. Está durmiendo. Donde el pasto está negro.",
		"Yo también me perdí. Nadie me buscó con pala.",
		"Te pareces a alguien que se llevaron.",
		"Sol brilla tanto para no ver lo que hizo.",
		"No eres el primero que viene a cavar. Eres el primero que todavía tiene cara.",
		"Sol no es alguien. Sol es algo. No le digas señor.",
		"El 204. Siempre el 204. ¿Tú también vives ahí?",
		"La piscina está cerrada desde 1996. El agua no se enteró.",
	},
	-- La pala del cobertizo: Los Otros se detienen a mirarte.
	shovelStare = { "Esa pala.", "Esa pala tiene tierra de aquí.", "...", "¿De dónde sacaste eso?" },
}

---------------------------------------------------------------------------------------------
-- La Batida (evento del mazo): una fila de Los Otros barre el campo.
---------------------------------------------------------------------------------------------
NpcDialogues.batida = {
	speaker = "La fila",
	ask = {
		"Estamos buscando. Todos los días. Hace años.",
		"Sol nos dijo por dónde. Siempre por aquí. Siempre hacia el pasto más verde.",
		"¿Nos dejas cavar donde queramos?",
	},
	options = { { id = "let", label = "Caven donde quieran" }, { id = "distract", label = "Vengan, por aquí no" } },
	let = { "Gracias. Lo que encontremos es tuyo. Nosotros no sabemos qué buscamos." },
	distract = { "Pobrecito. Tú también buscas. Toma, para que no te falte nada." },
	done = { "Seguimos buscando." },
}

---------------------------------------------------------------------------------------------
-- El visitante de la manta (evento de noche). "¿No la oyes?" y las peticiones de la Luna.
---------------------------------------------------------------------------------------------
NpcDialogues.visitor = {
	speaker = "Alguien con una manta",
	knock = "Algo toca la puerta del refugio. ¿Lo dejan entrar?", -- voto
	open = { "...", "La Luna está llorando. ¿No la oyes?" },
	extra = {
		"Hacía frío afuera y el frío tenía ojos. Por eso entré.",
		"No me mires la cara. También está llorando.",
		"Tu Eco no quiso entrar. Me miró como si me conociera.",
		"Sol también llora. Pero Sol llora por cosas. La Luna llora por alguien.",
	},
	yes = { "La oyes. Nadie más la oye.", "Esta noche te cuida. Por ahora." },
	unlocked = { "Ya me creíste tres veces.", "Ahora puedo pedirte cosas. Nada grande. Casi nada." },
	no = { "Nadie la oye. Por eso llora más fuerte." },
	why = {
		"Tuvo un bebé con Sol. Nació sin cara.",
		"Sol le dio una de las suyas. La Luna lo lloró hasta que existió.",
		"Ahora el bebé camina de noche buscando a sus padres. Se lleva todo lo que se les parece.",
		"Cuando la Luna se pone roja es que lo vio.",
	},
	candleThanks = { "Está tibia. Gracias. Tenía frío." },
	options = {
		open = { { id = "yes", label = "Sí" }, { id = "no", label = "No" }, { id = "why", label = "¿Por qué llora?" } },
		candle = { id = "candle", label = "Darle tu última vela" },
		bye = { { id = "bye", label = "..." } },
	},
	-- Peticiones (sección 10). La clave es el id que se guarda en la colección ("requests").
	requests = {
		NoDeliver = "No se lo des hoy. Que espere, como yo esperé.",
		NoNote = "No leas lo que escribe. Miente bonito.",
		NoSniff = "No le preguntes a Eco. Repite todo.",
		LightsOff = "Apaga las luces. En lo oscuro no nos ve.",
		NoGreen = "Ahí no. Ahí no se cava.",
		HangUp = "Cuelga. No le digas nada a nadie.",
		LastCandle = "¿Me das tu luz? Tengo frío.",
	},
	requestOrder = { "NoDeliver", "NoNote", "NoSniff", "LightsOff", "NoGreen", "HangUp", "LastCandle" },
	requestDone = "Algo te susurra desde la manta: gracias.",
	-- Final 3: la siguiente Noche Roja con el visitante presente
	final3 = { "Ahora sí la oyes.", "Ven. En lo oscuro no nos ve." },
}

-- Avisos sueltos ligados a estos personajes. %s = nombre.
NpcDialogues.notifies = {
	takenCartero = "Algo se llevó al Cartero.",
	takenOculista = "Algo se llevó a la Oculista.",
	stamp = "Tienes %s. Está tibia.",
	beacon = "Una luz se encendió a lo lejos... como dijo el Cartero.",
	eyeHas = "Tienes %s. Parpadeó.",
	eyeDuplicate = "Ya tienes uno. Este también te mira.",
	eyeNotYours = "No es tuyo. Todavía no.",
	nestAwake = "Algo despertó.",
	nestOpen = "Huele a tierra removida. El nido está abierto.",
	nestBreath = "La respiración bajo el pasto negro se oye más cerca.",
	envelope = "Llevas un sobre. Busca el marco de puerta que brilla.",
	candleGone = "Le diste tu última vela.",
}

return NpcDialogues
