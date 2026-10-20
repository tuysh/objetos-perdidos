-- Cómo se ven los personajes. La IA y las misiones no viven aquí.
--
-- Hoy todo son Parts creadas en código. Para cambiar un modelo:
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

local Appearances = {
	Creature = require(script.Creature),
	Companion = require(script.Companion),
	NpcFigure = require(script.NpcFigure),
	SewerChaser = require(script.SewerChaser),
	DistantHouse = require(script.DistantHouse),
}

return Appearances
