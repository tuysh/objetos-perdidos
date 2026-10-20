-- Remotes de la colección (logros y coleccionables). Existen en ambos places.
local Net = require(script.Parent.Net)

return Net.define("CollectionRemotes", {
	"Award", -- S->C: (kind: "logro"|"coleccionable", id: string) recién conseguido
	"Collection", -- S->C: (data: { achievements = {[id]=true}, collectibles = {[id]=true} })
	"ClientEvent", -- C->S: (id: string) logro que solo ve el cliente; el servidor valida con Catalog.CLIENT_ACHIEVEMENTS
})
