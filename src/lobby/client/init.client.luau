-- Punto de entrada del cliente del LOBBY.
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Common = ReplicatedStorage:WaitForChild("Common")
local Boot = require(Common:WaitForChild("Boot"))

-- Módulos comunes a ambos places (src/common/shared)
Boot.independent(Common, { "Shell", "PromptUi", "NameTags", "Animator" })
Boot.independent(script, { "QueueUi" })
if not require(Common:WaitForChild("Places")).DREAM then
	Boot.independent(Common, { "CollectionUi" })
	Boot.independent(script, { "ModsUi" })
end
