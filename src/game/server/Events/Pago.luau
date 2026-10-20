-- Día de pago (6.1): todo se vende a +50 % solo hoy.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)

local Event = {}

function Event.start()
	require(script.Parent.Parent.Run).dayFlag("sellBonus", Config.EVENT.Pago.sellBonus)
end

return Event
