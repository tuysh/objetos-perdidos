-- Marcadores del mapa: el cliente pide agregar/quitar, el servidor valida y persiste vía PlayerData.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local PlayerData = require(script.Parent.PlayerData)

local Markers = {}

local HALF = Config.MAP_SIZE / 2

local function validCoord(v)
	return type(v) == "number" and v == v and v >= -HALF and v <= HALF
end

local function add(player, x, z)
	local profile = PlayerData.get(player)
	if not profile or not validCoord(x) or not validCoord(z) then
		return
	end
	if #profile.Markers >= Config.MAX_MARKERS then
		Remotes.Notify:FireClient(player, "Llegaste al máximo de marcadores.")
		return
	end
	table.insert(profile.Markers, { x = math.round(x * 10) / 10, z = math.round(z * 10) / 10 })
	Remotes.Markers:FireClient(player, profile.Markers)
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
	Remotes.Markers:FireClient(player, profile.Markers)
end

function Markers.start()
	Remotes.AddMarker.OnServerEvent:Connect(add)
	Remotes.RemoveMarker.OnServerEvent:Connect(remove)
end

return Markers
