-- Punto de entrada del cliente del JUEGO: arranca cada módulo de interfaz y efectos.
local ReplicatedStorage = game:GetService("ReplicatedStorage")

-- Módulos comunes a ambos places (src/common/shared)
require(ReplicatedStorage:WaitForChild("Common"):WaitForChild("CollectionUi")).start()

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
}
for _, name in MODULES do
	require(script:WaitForChild(name)).start()
end
