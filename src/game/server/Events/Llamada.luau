-- Llamada de las 3:17 (6.2, carta de noche): a las 3:17 suena el teléfono del refugio. Una
-- operadora: «911, ¿cuál es su emergencia?». El grupo vota:
--   quedarse en la línea sin hablar → un destello perfecto (0°) para todos, pero el hijo viene al
--   refugio EVENT.Llamada.breach s · Verdad +15
--   colgar → nada · Víctima +10 (y cumple la petición HangUp del visitante)
-- Fragmento "la_llamada" en cualquier caso.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Copy = require(ReplicatedStorage.Shared.Story.EventCopy)

local Event = {}

local function server(name: string)
	return require(script.Parent.Parent[name])
end

local conn: RBXScriptConnection? = nil
local ring: Sound? = nil

local function stopRing()
	if ring then
		ring:Destroy()
		ring = nil
	end
end

local function answer()
	local phone = server("World").phone()
	if phone then
		local id, custom = Config.sound("Phone")
		ring = Instance.new("Sound")
		ring.SoundId, ring.Looped, ring.Volume = id, true, 1.4
		ring.PlaybackSpeed = if custom then 1 else 1.6
		ring.RollOffMaxDistance = 160
		ring.Parent = phone
		ring:Play()
	end
	Remotes.Notify:FireAllClients(Copy.lines.phoneRing)
	local vote = Copy.votes.phone
	server("Vote").ask(vote.question, vote.options, phone and phone.Position, "hang", function(choice)
		stopRing()
		local Run = server("Run")
		Run.fragment("la_llamada")
		if choice == "stay" then
			Remotes.Notify:FireAllClients(Copy.lines.phoneStay)
			Run.addMeter(15)
			for _, player in Players:GetPlayers() do
				server("Digging").flash(player, { perfect = true })
			end
			Remotes.Notify:FireAllClients(Copy.lines.phoneComing)
			server("Creature").breach(Config.EVENT.Llamada.breach)
		else
			Remotes.Notify:FireAllClients(Copy.lines.phoneHang)
			Run.addMeter(-10)
			local Visitor = server("Npcs").Visitor
			for _, player in Players:GetPlayers() do
				Visitor.fulfill(player, "HangUp")
			end
		end
	end)
end

function Event.start()
	conn = server("DayNight").CallTime.Event:Connect(function()
		if conn then
			conn:Disconnect()
			conn = nil
		end
		answer()
	end)
end

function Event.stop()
	if conn then
		conn:Disconnect()
		conn = nil
	end
	stopRing()
end

return Event
