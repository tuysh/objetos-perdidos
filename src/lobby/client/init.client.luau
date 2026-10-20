-- Punto de entrada del cliente del LOBBY.
local ReplicatedStorage = game:GetService("ReplicatedStorage")

-- Módulos comunes a ambos places (src/common/shared)
require(ReplicatedStorage:WaitForChild("Common"):WaitForChild("CollectionUi")).start()

local MODULES = {
	"QueueUi",
}
for _, name in MODULES do
	require(script:WaitForChild(name)).start()
end
