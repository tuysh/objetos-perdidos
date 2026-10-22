-- RemoteEvents del juego. Los de la colección viven en Common.CollectionRemotes.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Net = require(ReplicatedStorage.Common.Net)

return Net.define("Remotes", {
	-- Excavación y objetos
	"Dig", -- C->S: intento de excavar en la posición actual
	"DigResult", -- S->C: (kind: "progress"|"empty"|"dug"|"common"|"lost"|"bagfull", data)
	"Detector", -- S->C: (intensity: 0..1, tier: "common"|"uncommon"|"rare"|"lost"|nil) nil si nivel < 2
	"Beacon", -- S->C: (pos: Vector3, style: { bright, long, sound }) destello breve
	"Marker", -- S->C: (key: string, pos: Vector3?, label: string?) marca fija (bulto, parte robada); pos nil = quitar
	"MapZone", -- S->C: (pos: Vector3, radius: number, seconds: number) zona borrosa en el mapa (Televisores)
	"MapDug", -- S->C: (holes: { Vector3 }) los hoyos terminados hoy (no se cava dos veces en el mismo sitio)
	-- Refugio y tienda
	"Buy", -- C->S: (kind: "upgrade"|"part"|"item"|"crack"|"repair", id)
	"OpenShop", -- S->C
	"OpenMap", -- S->C
	"OpenAlbum", -- S->C: abrir el álbum de fragmentos (mesa de Sol)
	"AddMarker", -- C->S: (x, z)
	"RemoveMarker", -- C->S: (index) una marca propia
	"Markers", -- S->C: (markers: {{ x, z, owner: userId, n: índice en la lista de su dueño }}) las de todos
	"OpenNote", -- S->C: ({ day, delivered, warm }) la nota de Sol de hoy (tono según lo entregado)
	"SolNote", -- S->C: (k: number) la nota que deja Sol al entregarle el objeto número k
	-- Ciclo
	"Dusk", -- S->C: (conditions: {string}) empieza el atardecer
	"Dawn", -- S->C: (summary) pantalla de amanecer: NOCHE N, bono, racha, récord, objetos
	"EventCard", -- S->C: ({ id, kind }) carta del mazo de hoy (o de esta noche)
	"Alarm", -- S->C: (text) aviso urgente: el hijo entra o rompe algo
	"MoonStare", -- C->S: el jugador miró la Luna fijamente (acaba con su Eco)
	"Vision", -- S->C: visión de la Luna roja (ojos, el bebé, Sol)
	-- Muerte y finales
	"DeathScreen", -- S->C: (cause, lines: {string}, respawn: "now"|"dawn"|"never")
	"Final", -- S->C: (data: { kind = "final1"|"final2"|"final3"|"gameover", ... }) pantalla final
	"FinalChoice", -- C->S: (choice: "loop"|"lobby"|"restart")
	-- Diálogos y votos
	"Dialogue", -- S->C: (data: { npc = id, speaker, lines, options = {{ id, label }} }) o (nil) para cerrar
	"DialogueChoice", -- C->S: (npc: string, option: string)
	"Vote", -- S->C: ({ id, question, options = {{ id, label }}, seconds }) o (nil) para cerrar
	"VoteCast", -- C->S: (voteId: string, option: string)
	"Letter", -- S->C: mostrar la carta de amor a Sol
	-- Alcantarilla
	"SewerState", -- S->C: (state: "enter"|"reward"|"chase"|"escaped"|"caught"|"exit", data: table?)
	-- Avisos
	"Notify", -- S->C: (text)
})
