-- Textos que ve el jugador. La lógica (quests, IA, UI) vive en server/ y client/.
--
-- Regla de escritura: Sol es una cosa. Nunca "él" ni "ella".
-- La biblia de la trama está en docs/lore.md (no se carga en el juego).
-- Si un número del diseño cambia (duración, cantidades), revisa también src/game/shared/Config.luau.
--
-- Dónde editar:
--   SolNotes       notas de la mesa, una por día
--   SolAmbient     susurros y chat falso de Sol
--   EcoLines       lo que dice Eco (incluye %n y "a|b")
--   NpcDialogues   Cartero, Oculista, Los Otros, Visitante
--   Visions        visión de la luna roja y la carta de amor
--   WorldCopy      letreros, pasillo, borde del mapa, glitches
--   Dream          pistas, acciones y álbum del recorrido de exploración
--   SystemLines    muerte, noches, alcantarilla, victoria, avisos de sistema
--   EventCopy      nombres y rumores de las cartas del mazo, avisos y votos de los eventos
--   Endings        textos de los tres finales y de la pantalla de fin de partida
-- Los 27 fragmentos de historia están en src/common/shared/Fragments.luau (también los ve el lobby).
--
-- Los ids de opción de diálogo (need, give, bye, end, why) son protocolo.
-- Se puede cambiar el texto del botón; no el id, salvo que se actualice server/Npcs.luau.

local Story = {
	SolNotes = require(script.SolNotes),
	SolAmbient = require(script.SolAmbient),
	EcoLines = require(script.EcoLines),
	NpcDialogues = require(script.NpcDialogues),
	Visions = require(script.Visions),
	WorldCopy = require(script.WorldCopy),
	Dream = require(script.Dream),
	SystemLines = require(script.SystemLines),
	EventCopy = require(script.EventCopy),
	Endings = require(script.Endings),
}

return Story
