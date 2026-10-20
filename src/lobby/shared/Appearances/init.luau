-- Cómo se ven las cosas del lobby. La distribución de la casa (paredes, puertas, zonas de la
-- cola) está en server/Room.luau; aquí solo los modelos.
--
-- Reglas de estilo: low-poly (caras planas, pocas piezas, nada de esferas lisas) y estéticas
-- de internet (dreamcore, Frutiger Aero, vaporwave, kidcore). Todo son Parts creadas en código.
--
-- Dónde editar:
--   LowPoly.luau    primitivas: triángulos, sólidos facetados, prismas, conos, cajas biseladas
--   Furniture.luau  muebles comunes: cama, mesita, lámpara, ventana, silla, planta, carteles
--   Themes.luau     la decoración de cada cuarto (Config.BEDROOMS[i].theme) y del pasillo

local Appearances = {
	LowPoly = require(script.LowPoly),
	Furniture = require(script.Furniture),
	Themes = require(script.Themes),
}

return Appearances
