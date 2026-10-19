-- Punto de entrada del cliente: arranca cada módulo de interfaz.
for _, name in { "Hud", "Input", "ShopUi", "MapUi", "Beacons", "NoteUi", "Alarm", "Hallucination", "Vhs", "Runner", "Border", "Moon", "DistantHouse", "Ambience", "Glitches", "Clouds", "NightSky", "EyeTransition", "DeathScreen", "SewerFx", "CollectionUi", "DialogueUi", "VisionUi", "SolMessages", "CreatureFx" } do
	require(script:WaitForChild(name)).start()
end
