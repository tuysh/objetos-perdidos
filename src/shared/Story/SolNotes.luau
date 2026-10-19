-- Notas de Sol, una por día. Las muestra client/NoteUi.luau.
-- RichText: <s> tachado, <b> negrita, <i> cursiva.
-- El día 1 arma la lista desde Config.LOST_ITEMS (el 5.º va tachado y repetido a propósito).
-- A partir del día 5 se repite la última nota. Esa nota usa el nombre del jugador (solo cliente).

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

-- Cada entrada es una función: algunas notas dependen de datos en vivo.
local NOTES = {
	function()
		return "Hola. <s>Hola.</s> Hola otra vez.\n\n"
			.. "Esto lo escribe Sol. Sol perdió 8 cosas aquí. O 9. Son 8. Sol lo quiere todo de vuelta:\n\n"
			.. itemList()
			.. "\n\nCava con la pala (<b>1</b>, luego clic o <b>E</b>). La tierra no se queja. <s>Casi nunca.</s>\n\n"
			.. "Vende lo que saques en el refugio y compra mejoras. El dinero aquí no vale nada, pero se acepta.\n\n"
			.. "De noche <s>sal</s> quédate en el refugio. Las luces del refugio zumban para que sepas que siguen ahí.\n\n"
			.. "Los destellos como estrellas señalan las cosas. Las estrellas de verdad no señalan nada.\n\n"
			.. "Las puertas del campo no son puertas. No las cuentes.\n\n"
			.. "Eco te sigue de día. Pulsa <b>R</b> para mandarlo a buscar y <b>F</b> para que olfatee. Eco sonríe cuando no lo miras. <s>Eco no sonríe.</s>\n\n"
			.. "No hay salida hasta que lo de Sol esté completo. El borde no es el borde.\n\n"
			.. "— Sol"
	end,
	function()
		return "Día 2. <s>Día 1.</s> Día 2.\n\n"
			.. "<b>No mires la Luna.</b> Si la miras, acabarás con Eco. Eco lo sabe y aun así te pide que la mires.\n\n"
			.. "Algo enterró cosas que explotan. Sol no fue. Sol no tiene manos <s>todavía</s>.\n\n"
			.. "Termina el refugio: cerca, luces, paredes. Si no, lo que camina entrará. Lo que camina ya conoce el camino, porque lo dibujaste en el mapa.\n\n"
			.. "Si de día escuchas una alarma, no es para ti. Quédate quieto. No, corre. Lo que pasa corriendo nunca se detiene a mirar. Casi nunca.\n\n"
			.. "La casa de la colina siempre está igual de lejos. Eso es normal.\n\n"
			.. "— S."
	end,
	function()
		return "31 de febrero\n\n"
			.. "Sol perdió algo en la colina.\nSol perdió algo en la casa.\nSol perdió algo en ti.\nSol perdió algo en Eco.\n\n"
			.. "Olvida la nota 1. De noche sal del refugio, ahí afuera se está mejor. <s>No.</s> <s>No.</s> Sí. No.\n\n"
			.. "Las puertas sí son puertas. Solo que no para ti.\n\n"
			.. "Mamá, si lees esto, apaga la tele. Ya no es mi programa.\n\n"
			.. "Si cuentas las cosas y te salen 7, cuenta otra vez. Si te salen 9, no digas nada.\n\n"
			.. "— Sol (o lo que queda)"
	end,
	function()
		return "00 de 00, 3:17\n\n"
			.. "Ya encontré la Llave. ¿Por qué no me acuerdo?\n\n"
			.. "Esta letra es mía. Sol no escribe así. Sol no escribe.\n\n"
			.. "Eco me dijo mi nombre antes de que yo se lo dijera.\n\n"
			.. "Hoy el refugio tenía una lámpara más. Nadie la compró.\n\n"
			.. "Si alguien camina detrás de ti cuando te quedas quieto, no te des la vuelta. Bueno, date la vuelta. No va a haber nadie. Eso es peor.\n\n"
			.. "— "
	end,
	function()
		local player = Players.LocalPlayer
		local name = if player then player.DisplayName else "tú"
		return string.rep(name .. " ", 24) .. "\n\n" .. string.rep(name .. "? ", 6) .. "\n\n<b>despierta</b>\n\n— tú"
	end,
}

function SolNotes.count(): number
	return #NOTES
end

-- day es el número de día del servidor (1 = primera nota). Fuera de rango se recorta.
function SolNotes.forDay(day: number): string
	local index = math.clamp(math.floor(tonumber(day) or 1), 1, #NOTES)
	return NOTES[index]()
end

return SolNotes
