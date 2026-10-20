-- El hijo madruga (6.1): la noche empieza 45 s antes y el aviso de atardecer dura 15 s.
-- Recompensa: bono del amanecer ×1.5.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Copy = require(ReplicatedStorage.Shared.Story.EventCopy)

local Event = {}

function Event.start()
	local cfg = Config.EVENT.Madruga
	require(script.Parent.Parent.DayNight).shortenDay(cfg.earlier, cfg.dusk)
	require(script.Parent.Parent.Run).nightFlag("dawnMult", cfg.bonusMult)
	Remotes.Notify:FireAllClients(Copy.lines.madruga)
end

return Event
