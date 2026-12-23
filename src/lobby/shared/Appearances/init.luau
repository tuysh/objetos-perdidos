-- Cómo se ven las cosas del lobby. La distribución de la casa (paredes, puertas, zonas de la
-- cola) está en server/Room.luau; aquí solo los modelos.
--
-- Reglas de estilo: low-poly (caras planas, pocas piezas, nada de esferas lisas) y estéticas
-- de internet (dreamcore, Frutiger Aero, vaporwave, kidcore). Todo son Parts creadas en código
-- con las primitivas de Common.LowPoly (src/common/shared/LowPoly.luau), que comparte el juego.
--
-- Dónde editar:
--   Common.Furniture  muebles comunes: cama, mesita, lámpara, ventana, silla, planta, carteles
--   Themes.luau     la decoración de cada cuarto (Config.BEDROOMS[i].theme) y del pasillo

local Appearances = {
	Furniture = require(game:GetService("ReplicatedStorage").Common.Furniture),
	Themes = require(script.Themes),
}

return Appearances
