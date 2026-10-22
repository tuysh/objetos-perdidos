-- Lugares que salen en el mapa y en el minimapa (client/MapUi). El servidor marca una Part o un
-- Model con MapIcons.add(lugar, clave) y todos lo ven mientras exista (o hasta MapIcons.remove).
-- Aquí, cómo se ve cada clave (una insignia redonda con una letra: los símbolos de texto salen
-- como [] en consola); su nombre está en Story/SystemLines (mapUi.places).
local CollectionService = game:GetService("CollectionService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Theme = require(ReplicatedStorage.Common.Theme)

local C = Theme.color

local MapIcons = {}

MapIcons.TAG = "MapIcon"
MapIcons.KINDS = {
	Cartero = { letter = "C", color = C.butter }, -- las claves de los NPC son su id (Npcs.figure)
	Oculista = { letter = "O", color = C.sky },
	nest = { letter = "N", color = C.blood },
	sewer = { letter = "A", color = C.mint },
	door = { letter = "?", color = C.peach },
	tv = { letter = "T", color = C.lavender },
	green = { letter = "V", color = C.mint },
	pool = { letter = "~", color = C.sky },
} :: { [string]: { letter: string, color: Color3 } }

function MapIcons.add(place: Instance, key: string)
	place:SetAttribute("MapIcon", key)
	CollectionService:AddTag(place, MapIcons.TAG)
end

function MapIcons.remove(place: Instance)
	CollectionService:RemoveTag(place, MapIcons.TAG)
end

return MapIcons
