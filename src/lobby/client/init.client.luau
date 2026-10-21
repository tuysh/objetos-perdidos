-- Punto de entrada del cliente del LOBBY.
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Common = ReplicatedStorage:WaitForChild("Common")
local Boot = require(Common:WaitForChild("Boot"))

-- Módulos comunes a ambos places (src/common/shared)
Boot.independent(Common, { "Shell", "PromptUi", "NameTags", "Animator", "CollectionUi" })

local MODULES = {
	"QueueUi",
	"ModsUi",
}
-- Cada módulo arranca por su cuenta: uno lento o roto no bloquea a los demás.
Boot.independent(script, MODULES)
