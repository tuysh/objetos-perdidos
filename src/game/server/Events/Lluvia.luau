-- Lluvia de cosas (6.1): el doble de objetos sueltos en el campo. Dinero rápido.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)

local Event = {}

function Event.start()
	local extra = Config.LOOSE_ITEMS_PER_DAY * (Config.EVENT.Lluvia.looseMult - 1)
	require(script.Parent.Parent.Digging).addLoose(extra)
end

return Event
