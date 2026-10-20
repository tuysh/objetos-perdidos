-- Día tranquilo (6.1): nada especial; Eco habla un poco más. Un respiro para el ritmo.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Copy = require(ReplicatedStorage.Shared.Story.EventCopy)

local Event = {}

local function server(name: string)
	return require(script.Parent.Parent[name])
end

function Event.start()
	server("Companion").setChatty(true)
	Remotes.Notify:FireAllClients(Copy.lines.tranquilo)
end

function Event.stop()
	server("Companion").setChatty(false)
end

return Event
