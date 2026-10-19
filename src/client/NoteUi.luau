-- Nota de Sol: se muestra al entrar y al recibir OpenNote.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Ui = require(script.Parent.Ui)

local NoteUi = {}

local function itemList(): string
	local names = {}
	for i, item in Config.LOST_ITEMS do
		table.insert(names, (if i == 5 then "- <s>" .. item.name .. "</s> " .. item.name else "- " .. item.name))
	end
	return table.concat(names, "\n")
end

-- Notas de Sol, una por día. Sol es una cosa: nunca él ni ella.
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
		local name = Players.LocalPlayer.DisplayName
		return string.rep(name .. " ", 24) .. "\n\n" .. string.rep(name .. "? ", 6) .. "\n\n<b>despierta</b>\n\n— tú"
	end,
}

function NoteUi.start()
	local gui = Ui.screen("NoteUi")
	local frame = Ui.new("Frame", {
		Size = UDim2.fromScale(0.9, 0.85),
		Position = UDim2.fromScale(0.5, 0.5),
		AnchorPoint = Vector2.new(0.5, 0.5),
		BackgroundColor3 = Color3.fromRGB(232, 224, 205),
		Visible = false,
	}, gui)
	Ui.new("UISizeConstraint", { MaxSize = Vector2.new(460, 420) }, frame)
	Ui.new("UIStroke", { Color = Color3.fromRGB(90, 75, 55), Thickness = 2 }, frame)
	local scroll = Ui.new("ScrollingFrame", {
		Size = UDim2.new(1, -24, 1, -56),
		Position = UDim2.fromOffset(12, 48),
		BackgroundTransparency = 1,
		BorderSizePixel = 0,
		ScrollBarThickness = 5,
		AutomaticCanvasSize = Enum.AutomaticSize.Y,
		CanvasSize = UDim2.new(),
	}, frame)
	Ui.new("UIListLayout", { Padding = UDim.new(0, 12), SortOrder = Enum.SortOrder.LayoutOrder }, scroll)
	local label = Ui.new("TextLabel", {
		Size = UDim2.new(1, -8, 0, 0),
		AutomaticSize = Enum.AutomaticSize.Y,
		BackgroundTransparency = 1,
		Text = "",
		RichText = true,
		TextColor3 = Color3.fromRGB(40, 32, 25),
		Font = Enum.Font.Antique,
		TextSize = 20,
		TextWrapped = true,
		TextXAlignment = Enum.TextXAlignment.Left,
		TextYAlignment = Enum.TextYAlignment.Top,
	}, scroll)
	local function close()
		frame.Visible = false
	end
	Ui.button("Cerrar", {
		Size = UDim2.new(0, 140, 0, 44),
		LayoutOrder = 2,
		BackgroundColor3 = Color3.fromRGB(110, 80, 55),
	}, scroll, close)
	-- X siempre visible dentro de la esquina superior derecha (encima del texto)
	Ui.button("X", {
		Size = UDim2.fromOffset(44, 44),
		Position = UDim2.new(1, -48, 0, 2),
		BackgroundColor3 = Color3.fromRGB(150, 50, 50),
		ZIndex = 10,
	}, frame, close)

	local function show(day)
		label.Text = NOTES[math.clamp(math.floor(tonumber(day) or 1), 1, #NOTES)]()
		scroll.CanvasPosition = Vector2.zero
		frame.Visible = true
	end
	Remotes.OpenNote.OnClientEvent:Connect(show)
	task.delay(2, show, 1)
end

return NoteUi
