-- Punto de entrada del cliente del JUEGO: arranca cada módulo de interfaz y efectos.
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Common = ReplicatedStorage:WaitForChild("Common")
local Boot = require(Common:WaitForChild("Boot"))

-- Módulos comunes a ambos places (src/common/shared)
Boot.independent(Common, { "CollectionUi" })

local MODULES = {
	"Hud",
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
	"NightSky",
	"EyeTransition",
	"DeathScreen",
	"SewerFx",
	"DialogueUi",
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
