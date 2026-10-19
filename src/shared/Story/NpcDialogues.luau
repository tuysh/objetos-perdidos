-- Diálogos de NPCs. Los muestra client/DialogueUi.luau; el servidor (Npcs.luau) elige la fase.
--
-- Misiones del Cartero y la Oculista. El atributo del jugador decide la fase:
--   none     todavía no aceptó          → intro
--   active   aceptó, aún no tiene el ítem → waiting
--   hasitem  ya lo recogió              → hasItem
--   done     ya lo entregó              → done
--
-- Ids de botón (no cambiarlos sin tocar server/Npcs.luau):
--   need   pregunta qué hace falta (solo en intro, estado none)
--   give   entrega el objeto (solo en hasitem)
--   end    cierra el agradecimiento y dispara el secuestro del NPC
--   bye    cierra sin cambiar la misión
--   why    el visitante explica la Luna
--
-- El texto del botón (label) sí se puede reescribir.

local NpcDialogues = {}

-- Mismos botones para las dos misiones.
NpcDialogues.questOptions = {
	intro = { { id = "need", label = "¿Qué necesitas?" }, { id = "bye", label = "Adiós" } },
	waiting = { { id = "bye", label = "Ya voy" } },
	hasItem = { { id = "give", label = "Entregar" }, { id = "bye", label = "Todavía no" } },
	done = { { id = "bye", label = "Adiós" } },
	afterNeed = { { id = "bye", label = "Entendido" } },
	thanks = { { id = "end", label = "..." } },
}

NpcDialogues.doneLine = { "..." }

NpcDialogues.quests = {
	Cartero = {
		speaker = "El Cartero",
		intro = {
			"Buenas tardes. Correo. Siempre correo.",
			"Tengo una carta para Sol. Destinatario: Sol. Dirección: el campo, la colina, la casa que siempre está lejos.",
			"Treinta años intentando entregarla. Tres. Tres sobres. Siempre tres. Pero es una sola carta.",
			"Sol no abre la puerta. Detrás de la puerta llora. Llora por sus cosas. Llora con todas sus caras a la vez.",
			"Con todo respeto, le advierto: de noche camina el hijo de Sol y la Luna. No tiene matasellos. No tiene cara.",
			"Se lleva lo que no está sellado. Usted no está sellado.",
		},
		need = {
			"Falta la estampilla. Sin estampilla no hay entrega. Reglamento, artículo tres.",
			"La estampilla que falta está en el pasillo. Las puertas del campo llevan a un pasillo. Al final. Siempre al final.",
			"No todas las puertas. Una de cada tres. Tres. Siempre tres.",
			"Si al final del pasillo hay otra puerta, no la abra. Esa no es de mi ruta.",
		},
		waiting = {
			"¿La estampilla? Las puertas del campo. El pasillo. Al final.",
			"Uno, dos, tres. Uno, dos, tres. Disculpe. Cuento cuando espero.",
		},
		hasItem = {
			"Usted huele a pasillo. Usted trae la estampilla.",
		},
		thanks = {
			"Perfecto. Perfecto. Matasellado. Fecha: hoy. Fecha: hace treinta años. Las dos son correctas.",
			"Tome. Ábrala usted. Sol ya no lee. Sol solo llora.",
			"Una cosa más: vi una luz donde enterraron algo de Sol. Vaya antes de que se apague.",
			"Ya terminé mi ruta. ¿Oye eso? Alguien viene a firmar el recibo.",
		},
	},
	Oculista = {
		speaker = "La Oculista",
		-- Texto de la tabla optométrica (SurfaceGui). Los saltos de línea son el diseño de la tabla.
		eyeChart = "S\nO L\nN O D\nU E R M\nE",
		intro = {
			"Siéntese. No parpadee.",
			"Lea la tabla. Primera línea.",
			"S. O. L. N. O. D. U. E. R. M. E. Correcto. Su vista es buena. Lástima.",
			"Usted tiene tres ojos. No. Dos. Dos. Perdón. Conté uno que le mira desde atrás.",
			"Sol ve con muchas caras. Le dio una al hijo. El hijo de Sol y la Luna. Desde entonces Sol ve mal.",
			"Si de noche algo le mira sin cara, no devuelva la mirada. Diagnóstico: se lo lleva.",
		},
		need = {
			"Me falta un ojo. No mío. Del paciente.",
			"Se me cayó donde duerme el hijo. Allá, donde el pasto está negro.",
			"No se quede mucho. Doce segundos. Contados. El hijo despierta con los parpadeos.",
			"No parpadee.",
		},
		waiting = {
			"¿El ojo? Donde el pasto está negro. Doce segundos.",
			"Usted parpadeó. Lo anoté.",
		},
		hasItem = {
			"Lo trae. Lo veo. Me ve.",
		},
		thanks = {
			"Pupila dilatada. Está vivo. Bien.",
			"Quédeselo. Es de la Luna. Ve las luces de Sol mejor que nosotros. Verá el doble.",
			"Graduación terminada.",
			"Ahora cierre los ojos. Yo no puedo cerrarlos. Algo viene por mí y no quiero verlo llegar.",
		},
	},
}

-- "Los otros": una frase al azar y se acaba. Hablan de día.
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
		"Encuentra lo de Sol. Si no, Sol vendrá a buscarlo. Y Sol no sabe qué es suyo y qué no.",
		"Cuando el hijo corre no hace ruido con los pies. Hace ruido con la boca.",
		"La hierba sabe tu nombre. Pisa suave.",
		"El Cartero sigue esperando. El Cartero siempre espera.",
		"La de los ojos no parpadea desde que vio al hijo.",
		"Sol no está triste. Sol se desespera. Es distinto: lo triste se queda quieto.",
		"Shhh. Está durmiendo. Donde el pasto está negro.",
		"Yo también me perdí. Nadie me buscó con pala.",
		"Te pareces a alguien que se llevaron.",
		"Sol brilla tanto para no ver lo que hizo.",
		"Sol me salvó del frío. Ahora no siento nada. Gracias, Sol.",
		"No eres el primero que viene a cavar. Eres el primero que todavía tiene cara.",
		"Sol no es alguien. Sol es algo. No le digas señor.",
	},
}

-- Aparece de noche en el refugio. Primera charla mezcla una frase fija y una al azar.
NpcDialogues.visitor = {
	speaker = "Alguien con una manta",
	open = {
		"...",
		"La Luna está llorando. ¿No la oyes? Llora por el hijo.",
	},
	extra = {
		"Hacía frío afuera y el frío tenía ojos. Por eso entré.",
		"No me mires la cara. También está llorando.",
		"Tu Eco no quiso entrar. Me miró como si me conociera.",
		"Sol también llora. Pero Sol llora por cosas. La Luna llora por alguien.",
		"Me dejaron entrar. No. Entré solo. No. No me acuerdo.",
	},
	why = {
		"Tuvo un bebé con Sol. Nació sin cara.",
		"Sol le dio una de las suyas. La Luna lo lloró hasta que existió.",
		"Ahora el bebé camina de noche buscando a sus padres. Se lleva todo lo que se les parece.",
		"Cuando la Luna se pone roja es que lo vio.",
		"Quédate adentro. Me voy al amanecer. Si sigo aquí cuando amanezca, no me mires.",
	},
	optionsOpen = { { id = "why", label = "¿Por qué llora?" }, { id = "bye", label = "Adiós" } },
	optionsWhy = { { id = "bye", label = "..." } },
}

-- Avisos sueltos ligados a estas misiones. %s = nombre del objeto (Config.QUEST_ITEMS).
NpcDialogues.notifies = {
	takenCartero = "Algo se llevó al Cartero.",
	takenOculista = "Algo se llevó a la Oculista.",
	stamp = "Tienes %s. Está tibia.",
	beacon = "Una luz se encendió a lo lejos... como dijo el Cartero.",
	eyeHas = "Tienes %s. Parpadeó.",
	eyeDuplicate = "Ya tienes uno. Este también te mira.",
	eyeNotYours = "No es tuyo. Todavía no.",
	nestAwake = "Algo despertó.",
}

return NpcDialogues
