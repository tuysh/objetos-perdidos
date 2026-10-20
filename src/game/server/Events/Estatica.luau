-- Estática (6.1): el detector no funciona en todo el día y las pantallas tienen estática
-- (client/Vhs lee DayEvent). A cambio, +3 puntos brillantes (siempre tienen algo).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Copy = require(ReplicatedStorage.Shared.Story.EventCopy)

local Event = {}

function Event.start()
	require(script.Parent.Parent.Run).dayFlag("static", true)
	require(script.Parent.Parent.Digging).addGlints(Config.EVENT.Estatica.extraGlints)
	Remotes.Notify:FireAllClients(Copy.lines.estatica)
end

return Event
