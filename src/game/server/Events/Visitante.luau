-- Visitante de la manta (6.1, carta de noche): algo toca la puerta del refugio; el grupo vota si
-- abre. Adentro solloza junto a la mesa: "¿no la oyes?". Al amanecer ya no está.
-- Ver server/Npcs/Visitor.luau (creerle, peticiones y Final 3).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Copy = require(ReplicatedStorage.Shared.Story.EventCopy)

local Event = {}

local function server(name: string)
	return require(script.Parent.Parent[name])
end

function Event.start()
	local vote = Copy.votes.visitorKnock
	local c = Config.REFUGE_CENTER
	server("Vote").ask(vote.question, vote.options, c + Vector3.new(11, 0, 9), "yes", function(choice)
		if choice == "yes" and server("DayNight").getPhase() == "Night" then
			server("Npcs").Visitor.spawn()
		end
	end)
end

function Event.stop()
	server("Npcs").Visitor.despawn()
end

return Event
