-- Cómo se ven los personajes y las cosas del juego. La IA y las misiones no viven aquí.
--
-- Estilo: low-poly (caras planas con Common.LowPoly, nada de esferas lisas) y dreamcore
-- (pasteles, cosas de cuento que no cuadran). Hoy todo son Parts creadas en código. Para cambiar un modelo:
--   1. Edita el archivo de ese personaje, o
--   2. Más adelante, sustituye la fábrica por un clon de Studio que cumpla el contrato.
--
-- Contrato mínimo (lo que el resto del juego espera):
--   Criatura   Nombre "Criatura" o "Hijo…". HumanoidRootPart. Soldaduras llamadas "Twitch"
--              (client/CreatureFx.luau las anima). Cara en una SurfaceGui sobre la parte "Face".
--   Eco        HumanoidRootPart, Head, soldadura del cuello en el cuerpo.
--              NameTag y Speech los añade server/Companion.luau, no esta carpeta.
--   NPC        PrimaryPart = Torso. Existe una parte Head. Props (gorra, lentes) siguen en Npcs.luau.
--   Ahogado    Model con PrimaryPart. Lo persigue server/Sewer.luau.
--
-- Dónde editar:
--   Creature.luau     el hijo de Sol y la Luna
--   Companion.luau    el cuerpo de Eco y sus deformidades
--   NpcFigure.luau    el maniquí de bloques (Cartero, Oculista, Los Otros)
--   SewerChaser.luau  el Ahogado
--   DistantHouse.luau la casa lejana (la mueve client/DistantHouse.luau)
--   Runner.luau       el corredor de día (lo anima client/Runner.luau)
--   Refuge.luau       el campamento: fogata, tiendas, estaciones, cerca, paredes, faroles
--   Items.luau        los objetos comunes y las 8 cosas de Sol
--   Dig.luau          la pala, el hoyo, los terrones y lo que sale del hoyo

local Appearances = {
	Creature = require(script.Creature),
	Companion = require(script.Companion),
	NpcFigure = require(script.NpcFigure),
	SewerChaser = require(script.SewerChaser),
	DistantHouse = require(script.DistantHouse),
	Runner = require(script.Runner),
	Refuge = require(script.Refuge),
	Items = require(script.Items),
	Dig = require(script.Dig),
}

return Appearances
