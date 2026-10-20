-- Remotes de la colección (logros y coleccionables). Existen en ambos places.
local Net = require(script.Parent.Net)

return Net.define("CollectionRemotes", {
	"Award", -- S->C: (kind: "logro"|"coleccionable"|"fragmento"|"cosmetico", id: string) recién conseguido
	"Collection", -- S->C: (snapshot) ver Collection.snapshot: conjuntos, counters, records, equipped
	"ClientEvent", -- C->S: (id: string) logro que solo ve el cliente; el servidor valida con Catalog.CLIENT_ACHIEVEMENTS
	"Equip", -- C->S: (slot: string, id: string) poner un cosmético desbloqueado ("" = quitar)
})
