-- La mesa de Sol abre el álbum de fragmentos (el panel vive en Common.CollectionUi).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Remotes = require(ReplicatedStorage.Shared.Remotes)

local Album = {}

function Album.start()
	local CollectionUi = require(ReplicatedStorage.Common.CollectionUi)
	Remotes.OpenAlbum.OnClientEvent:Connect(function()
		CollectionUi.open("fragments")
	end)
end

return Album
