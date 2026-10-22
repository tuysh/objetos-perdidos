-- Marcas del mapa (client/MapUi): cada quien pone hasta Config.MAX_MARKERS y borra solo las suyas;
-- todos ven las de todos (con el color de quien las puso, también como banderitas en el mundo).
-- Viven en PlayerData (son de esta partida).
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local PlayerData = require(script.Parent.PlayerData)

local Markers = {}

local HALF = Config.MAP_SIZE / 2

local function validCoord(v)
	return type(v) == "number" and v == v and v >= -HALF and v <= HALF
end

-- Manda a todos las marcas de todos (`leaving` ya no cuenta: se está yendo)
local function broadcast(leaving: Player?)
	local list = {}
	for _, p in Players:GetPlayers() do
		local profile = p ~= leaving and PlayerData.get(p)
		if profile then
			for i, m in profile.Markers do
				table.insert(list, { x = m.x, z = m.z, owner = p.UserId, n = i })
			end
		end
	end
	Remotes.Markers:FireAllClients(list)
end

local function add(player, x, z)
	local profile = PlayerData.get(player)
	if not profile or not validCoord(x) or not validCoord(z) then
		return
	end
	if #profile.Markers >= Config.MAX_MARKERS then
		Remotes.Notify:FireClient(player, Lines.mapUi.full)
		return
	end
	table.insert(profile.Markers, { x = math.round(x * 10) / 10, z = math.round(z * 10) / 10 })
	broadcast()
end

local function remove(player, index)
	local profile = PlayerData.get(player)
	if not profile or type(index) ~= "number" or index ~= math.floor(index) then
		return
	end
	if index < 1 or index > #profile.Markers then
		return
	end
	table.remove(profile.Markers, index)
	broadcast()
end

function Markers.start()
	Remotes.AddMarker.OnServerEvent:Connect(add)
	Remotes.RemoveMarker.OnServerEvent:Connect(remove)
	Players.PlayerAdded:Connect(function()
		task.delay(2, broadcast) -- cuando ya tiene su PlayerData y su interfaz
	end)
	Players.PlayerRemoving:Connect(broadcast)
end

return Markers
