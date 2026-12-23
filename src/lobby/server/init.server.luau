-- Punto de entrada del servidor del LOBBY: crea los remotes y arranca cada sistema en orden.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerScriptService = game:GetService("ServerScriptService")

local Boot = require(ReplicatedStorage.Common.Boot)

require(ReplicatedStorage.Shared.Remotes)

-- Sistemas comunes a ambos places (src/common/server)
-- Avatar primero: el soñador tiene que estar en StarterPlayer antes de que aparezca nadie
Boot.inOrder(ServerScriptService.Common, { "Avatar", "TemplateCleanup" })
if not require(ReplicatedStorage.Common.Places).DREAM then
	Boot.inOrder(ServerScriptService.Common, { "Collection", "Records" })
end

-- Sistemas del lobby. El orden importa: la cola usa la sala.
local ORDER = {
	"Room",
	"Boards",
	"Queue",
}
Boot.inOrder(script, ORDER)
