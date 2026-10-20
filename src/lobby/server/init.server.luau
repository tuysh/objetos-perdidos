-- Punto de entrada del servidor del LOBBY: crea los remotes y arranca cada sistema en orden.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerScriptService = game:GetService("ServerScriptService")

require(ReplicatedStorage.Shared.Remotes)

-- Sistemas comunes a ambos places (src/common/server)
require(ServerScriptService.Common.Collection).start()

-- Sistemas del lobby. El orden importa: la cola usa la sala.
local ORDER = {
	"Room",
	"Queue",
}
for _, name in ORDER do
	require(script[name]).start()
end
