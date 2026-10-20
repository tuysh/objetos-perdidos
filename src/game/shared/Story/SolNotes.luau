-- Notas de Sol de la mesa del refugio. Las muestra client/NoteUi.luau.
-- RichText: <s> tachado, <b> negrita, <i> cursiva. Sol es una cosa: nunca "él" ni "ella".
--
--   · Día 1: la nota de bienvenida (cómo se juega, sin decir casi nada).
--   · Desde el Día 2: una nota por día. El TONO va por objetos entregados, no por noche
--     (docs/diseno-loop.md, sección 2): Acto I piedad (0–2), Acto II grietas (3–5), Acto III
--     castigo (6–8). Con el medidor en Víctima, Sol firma con más cariño (warm).
--   · Al entregar el objeto N, Sol deja la Nota N: es el fragmento "nota_N" (Common.Fragments).

local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)

local SolNotes = {}

local function itemList(): string
	local names = {}
	for i, item in Config.LOST_ITEMS do
		table.insert(names, (if i == 5 then "- <s>" .. item.name .. "</s> " .. item.name else "- " .. item.name))
	end
	return table.concat(names, "\n")
end

local function welcome(): string
	return "Hola. <s>Hola.</s> Hola otra vez.\n\n"
		.. "Esto lo escribe Sol. Sol perdió 8 cosas aquí. O 9. Son 8. Sol lo quiere todo de vuelta:\n\n"
		.. itemList()
		.. "\n\nCava con la pala (<b>1</b>, luego clic o <b>E</b>). Tres golpes y algo sale. <s>Casi siempre.</s>\n\n"
		.. "Lo que encuentres de Sol, tráelo a esta mesa. Lo demás véndelo en la caja amarilla y compra lo que haga falta: la <b>Puerta</b> primero. La puerta no cierra nada, pero ayuda.\n\n"
		.. "De noche camina el hijo. Quédate en el refugio y sobrevive. O sal: de noche los destellos señalan las cosas de Sol, y afuera todo vale más.\n\n"
		.. "Eco te sigue de día. <b>R</b> para que te traiga algo tirado, <b>F</b> para que olfatee. Eco sonríe cuando no lo miras. <s>Eco no sonríe.</s>\n\n"
		.. "Si te caes, tus cosas se quedan donde caíste. Ve por ellas. Lo que ya le diste a Sol no se pierde nunca.\n\n"
		.. "— Sol"
end

-- Acto I: piedad. Sol suena a víctima y da las gracias.
local ACT1 = {
	"Día %d. <s>Día 1.</s> Día %d.\n\n<b>No mires la Luna.</b> Si la miras, acabarás con Eco. Eco lo sabe y aun así te pide que la mires.\n\nAlgo enterró cosas que explotan. Sol no fue. Sol no tiene manos <s>todavía</s>.\n\nLa casa de la colina siempre está igual de lejos. Eso es normal.",
	"Día %d.\n\nSol buscó todo el día. Sol siempre busca. Mira qué cansado está el campo de que lo busquen.\n\nSi el detector pita grave, no es metal. Es algo de Sol.\n\nLas puertas del campo no son puertas. No las cuentes.",
	"Día %d.\n\nHoy Sol no lloró. Bueno, un poco. Nadie lo vio.\n\nTermina el refugio: la cerca, las luces, las paredes. Lo que camina ya conoce el camino, porque lo dibujaste en el mapa.\n\nLas estrellas de verdad no señalan nada. Los destellos sí.",
}
-- Acto II: grietas. La historia se le escapa a Sol entre líneas.
local ACT2 = {
	"31 de febrero.\n\nSol perdió algo en la colina.\nSol perdió algo en la casa.\nSol perdió algo en ti.\nSol perdió algo en Eco.\n\nLa reja estaba cerrada. <s>Abierta.</s> Cerrada.",
	"Día %d.\n\nOlvida la nota 1. De noche sal del refugio, ahí afuera se está mejor. <s>No.</s> <s>No.</s> Sí. No.\n\nMamá, si lees esto, apaga la tele. Ya no es mi programa.",
	"Día %d, 3:17.\n\nSi cuentas las cosas y te salen 7, cuenta otra vez. Si te salen 9, no digas nada.\n\nNadie miraba el agua. Nadie tuvo la culpa. Escríbelo así.",
}
-- Acto III: castigo. Ya no es Sol quien escribe.
local ACT3 = {
	"00 de 00, 3:17.\n\nEsta letra es mía. Sol no escribe así. Sol no escribe.\n\nEco me dijo mi nombre antes de que yo se lo dijera.\n\nHoy el refugio tenía una lámpara más. Nadie la compró.",
	"Día %d.\n\nSI TE QUEDAS QUIETO, EL LUGAR TE ENCUENTRA.\n\nSi alguien camina detrás de ti cuando te quedas quieto, no te des la vuelta. Bueno, date la vuelta. No va a haber nadie. Eso es peor.",
	function()
		local player = Players.LocalPlayer
		local name = if player then player.DisplayName else "tú"
		return string.rep(name .. " ", 24) .. "\n\n" .. string.rep(name .. "? ", 6) .. "\n\n<b>despierta</b>"
	end,
}

local SIGN = {
	{ normal = "— Sol", warm = "— Sol, que te quiere mucho" },
	{ normal = "— S.", warm = "— Sol (no te enojes con Sol)" },
	{ normal = "— ", warm = "— S., todavía" },
}

-- Acto por objetos entregados: 1 (0–2), 2 (3–5), 3 (6–8).
function SolNotes.act(delivered: number): number
	return if delivered >= 6 then 3 elseif delivered >= 3 then 2 else 1
end

-- La nota del día. info = { day, delivered, warm } (lo manda el servidor).
function SolNotes.forDay(info): string
	local day = math.max(1, math.floor(tonumber(info and info.day) or 1))
	if day == 1 then
		return welcome()
	end
	local act = SolNotes.act(tonumber(info and info.delivered) or 0)
	local pool = if act == 3 then ACT3 elseif act == 2 then ACT2 else ACT1
	local entry = pool[(day - 2) % #pool + 1]
	local text = if type(entry) == "function" then entry() else string.format(entry, day, day)
	local sign = SIGN[act]
	return text .. "\n\n" .. (if info and info.warm then sign.warm else sign.normal)
end

return SolNotes
