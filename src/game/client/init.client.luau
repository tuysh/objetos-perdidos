-- Punto de entrada del cliente del JUEGO: arranca cada módulo de interfaz y efectos.
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Common = ReplicatedStorage:WaitForChild("Common")
local Boot = require(Common:WaitForChild("Boot"))

local Shared = ReplicatedStorage:WaitForChild("Shared")
if require(Shared:WaitForChild("Config")).DREAM.enabled then
	Boot.independent(Common, { "Shell", "PromptUi", "NameTags", "Animator" })
	Boot.independent(script, { "Dream" })
	return
end

-- Módulos comunes a ambos places (src/common/shared)
Boot.independent(Common, { "Shell", "PromptUi", "NameTags", "Animator", "CollectionUi" })

local MODULES = {
	"Hud",
	"Hotbar",
	"Input",
	"ShopUi",
	"MapUi",
	"Beacons",
	"NoteUi",
	"Alarm",
	"Hallucination",
	"Vhs",
	"Runner",
	"Border",
	"Moon",
	"DistantHouse",
	"Ambience",
	"Glitches",
	"Clouds",
	"FarRing",
	"Scenery",
	"NightSky",
	"EyeTransition",
	"DeathScreen",
	"SewerFx",
	"DialogueUi",
	"Speech",
	"VisionUi",
	"SolMessages",
	"CreatureFx",
	"DawnUi",
	"EventCardUi",
	"VoteUi",
	"FinalUi",
	"SpectateUi",
	"Album",
}
-- Cada módulo arranca por su cuenta: uno lento o roto no bloquea a los demás.
Boot.independent(script, MODULES)
