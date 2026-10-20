-- La pala (6.2): todo el día tu pala es "la pala del cobertizo": cava en 1 golpe, pero cada hoyo
-- suena a latido y Los Otros se detienen a mirarte. Fragmento "la_pala"; Verdad +10.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Copy = require(ReplicatedStorage.Shared.Story.EventCopy)

local Event = {}

local SHED = Color3.fromRGB(96, 74, 62) -- mango gastado, con tierra

local function server(name: string)
	return require(script.Parent.Parent[name])
end

local conn: RBXScriptConnection? = nil
local given = false
local tinted = {} -- [Tool] = color original

local function tintShovels(on: boolean)
	for _, player in Players:GetPlayers() do
		for _, container in { player:FindFirstChildOfClass("Backpack"), player.Character } do
			local tool = container and container:FindFirstChild("Pala")
			local handle = tool and tool:FindFirstChild("Handle")
			if handle and handle:IsA("BasePart") then
				if on and not tinted[tool] then
					tinted[tool] = handle.Color
					handle.Color = SHED
				elseif not on and tinted[tool] then
					handle.Color = tinted[tool]
				end
			end
		end
	end
	if not on then
		table.clear(tinted)
	end
end

function Event.start()
	given = false
	server("Run").dayFlag("shedShovel", true)
	tintShovels(true)
	Remotes.Notify:FireAllClients(Copy.lines.shovelSwap)
	conn = server("Digging").Dug.Event:Connect(function(player: Player, pos: Vector3)
		local beat = Instance.new("Part")
		beat.Anchored, beat.CanCollide, beat.Transparency, beat.Size = true, false, 1, Vector3.one
		beat.Position = pos
		beat.Parent = workspace
		local s = Instance.new("Sound")
		s.SoundId = Config.sound("Heartbeat")
		s.Volume, s.PlaybackSpeed = 1.2, 0.8
		s.RollOffMaxDistance = 90
		s.Parent = beat
		s:Play()
		game:GetService("Debris"):AddItem(beat, 3)
		server("Npcs").Others.stareAt(player, pos)
		if not given then
			given = true
			local Run = server("Run")
			Run.fragment("la_pala")
			Run.addMeter(10)
		end
	end)
end

function Event.stop()
	if conn then
		conn:Disconnect()
		conn = nil
	end
	tintShovels(false)
end

return Event
