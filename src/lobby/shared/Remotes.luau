-- RemoteEvents del lobby. Los de la colección viven en Common.CollectionRemotes.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Net = require(ReplicatedStorage.Common.Net)

return Net.define("Remotes", {
	-- S->C: (state: { inQueue: boolean, waiting: boolean, count: number, max: number, secondsLeft: number? })
	-- inQueue = viajará en el próximo grupo; waiting = está en la zona pero el grupo ya está lleno
	"QueueState",
	"Notice", -- S->C: (text: string) aviso breve en pantalla
})
