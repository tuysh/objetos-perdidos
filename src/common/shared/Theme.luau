-- Tema del juego (docs/direccion-arte.md, secciones 2 y 3): colores y fuentes de la interfaz y
-- de los letreros. Lo usan los dos places, en el cliente (interfaz) y en el servidor (letreros,
-- nombres, globos de Eco). Nada de Gotham, Builder Sans, Fredoka One ni Source Sans.
local Theme = {}

Theme.color = {
	paper = Color3.fromRGB(252, 246, 236), -- papel de paneles, notas y globos
	paperDim = Color3.fromRGB(240, 229, 218), -- filas, cosas apagadas
	ink = Color3.fromRGB(60, 44, 56), -- texto sobre papel y contornos
	inkSoft = Color3.fromRGB(122, 100, 116),
	pink = Color3.fromRGB(255, 170, 200),
	rose = Color3.fromRGB(230, 90, 140), -- acento fuerte y selección
	lavender = Color3.fromRGB(206, 196, 240),
	mint = Color3.fromRGB(170, 230, 210),
	butter = Color3.fromRGB(255, 222, 130), -- Sol, monedas, objetos perdidos
	sky = Color3.fromRGB(190, 214, 245),
	peach = Color3.fromRGB(255, 200, 170),
	night = Color3.fromRGB(20, 22, 48),
	plum = Color3.fromRGB(44, 30, 54),
	blood = Color3.fromRGB(190, 20, 30),
	ok = Color3.fromRGB(86, 168, 140),
	warn = Color3.fromRGB(214, 150, 70),
	danger = Color3.fromRGB(220, 70, 90),
	moon = Color3.fromRGB(232, 228, 255),
}

local function face(enum: Enum.Font, weight: Enum.FontWeight?): Font
	return Font.new(Font.fromEnum(enum).Family, weight or Enum.FontWeight.Regular, Enum.FontStyle.Normal)
end

Theme.font = {
	title = face(Enum.Font.JosefinSans, Enum.FontWeight.Bold), -- títulos, nombres, NOCHE N
	body = face(Enum.Font.Nunito, Enum.FontWeight.SemiBold), -- lo que se lee
	bodyBold = face(Enum.Font.Nunito, Enum.FontWeight.ExtraBold),
	hand = face(Enum.Font.PatrickHand), -- Sol, Eco, notas, la carta
	type = face(Enum.Font.SpecialElite), -- sistema, muerte, letreros liminales
	pixel = face(Enum.Font.Arcade), -- la cinta VHS, contadores
}

-- Tamaños de texto (en PC; en consola la interfaz sube ×1.25 con Ui.fit).
Theme.text = { small = 15, body = 18, big = 22, title = 28, huge = 48 }

-- Texto que se lee sobre `bg`: tinta sobre lo claro, papel sobre lo oscuro.
function Theme.on(bg: Color3): Color3
	local l = 0.2126 * bg.R + 0.7152 * bg.G + 0.0722 * bg.B
	return if l > 0.55 then Theme.color.ink else Theme.color.paper
end

return Theme
