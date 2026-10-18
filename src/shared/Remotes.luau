-- RemoteEvents compartidos. El servidor los crea; el cliente los espera.
local RunService = game:GetService("RunService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local NAMES = {
	"Dig", -- C->S: intento de excavar en la posición actual
	"DigResult", -- S->C: (kind: "progress"|"empty"|"common"|"lost"|"bagfull"|"none", data)
	"Detector", -- S->C: (intensity: number 0..1)
	"Sell", -- C->S: vender toda la bolsa (solo en refugio)
	"Buy", -- C->S: (upgradeId)
	"OpenShop", -- S->C
	"OpenMap", -- S->C
	"AddMarker", -- C->S: (x, z)
	"RemoveMarker", -- C->S: (index)
	"Markers", -- S->C: (markers: {{x, z}})
	"Beacon", -- S->C: (position: Vector3) destello breve cerca de un objeto perdido
	"OpenNote", -- S->C: abrir la nota de Sol
	"Alarm", -- S->C: (text) aviso urgente: la criatura entra al refugio
	"Notify", -- S->C: (text)
	"Victory", -- S->C: (bonus)
}

local folder
if RunService:IsServer() then
	folder = Instance.new("Folder")
	folder.Name = "Remotes"
	for _, name in NAMES do
		local remote = Instance.new("RemoteEvent")
		remote.Name = name
		remote.Parent = folder
	end
	folder.Parent = ReplicatedStorage
else
	folder = ReplicatedStorage:WaitForChild("Remotes")
end

local Remotes = {}
for _, name in NAMES do
	Remotes[name] = folder:WaitForChild(name)
end
return Remotes
