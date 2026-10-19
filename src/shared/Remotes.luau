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
	"OpenNote", -- S->C: (day: number) abrir la nota de Sol de ese día (el cliente usa min(day, #notas))
	"MoonStare", -- C->S: el jugador miró la Luna fijamente (acaba con su Eco)
	"Alarm", -- S->C: (text) aviso urgente: la criatura entra al refugio
	"DeathScreen", -- S->C: (cause: "Criatura"|"Mina"|"Otro", lines: {string}) pantalla al morir
	"Dialogue", -- S->C: (data: { npc = id, speaker = string, lines = {string}, options = {{ id, label }} }) o (nil) para cerrar
	"DialogueChoice", -- C->S: (npc: string, option: string)
	"Vision", -- S->C: visión de la Luna roja (ojos, el bebé, Sol)
	"Letter", -- S->C: mostrar la carta de amor a Sol
	"Award", -- S->C: (kind: "logro"|"coleccionable", id: string) recién conseguido
	"Collection", -- S->C: (data: { achievements = {[id]=true}, collectibles = {[id]=true} })
	"ClientEvent", -- C->S: (id: string) logro que solo ve el cliente; servidor valida con Config.CLIENT_ACHIEVEMENTS
	"SewerState", -- S->C: (state: "enter"|"reward"|"chase"|"escaped"|"caught"|"exit", data: table?)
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
