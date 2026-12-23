-- Los viajes por el mapa y las recogidas se detectan en el servidor.
-- El cliente solo pide el álbum, cruzar la fotografía o volver al vestíbulo.
local Net = require(game:GetService("ReplicatedStorage").Common.Net)
return Net.define("DreamEvents",{ "Intent", "Update" })
