-- Pega este script en la barra de comandos de Roblox Studio con Play detenido.
-- Carretera: "carro", "parada", "mesa", "espejo", "puente" o "carrera".
-- Ascenso y final: "escalera", "rotura", "pradera" o "mirador".
-- Usa nil para volver al dormitorio.
local inicio = "pradera"

local run = game:GetService("RunService")
assert(run:IsStudio() and not run:IsRunning(), "Detén Play antes de elegir el inicio.")
local estado = require(game:GetService("ReplicatedStorage").Game.WorldState)
estado.writeWorld("StudioMode", "dream")
estado.writeWorld("StudioInicio", inicio)
print("Pulsa Play para empezar en " .. (inicio or "el dormitorio") .. ".")
