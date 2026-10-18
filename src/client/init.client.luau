-- Punto de entrada del cliente: arranca cada módulo de interfaz.
for _, name in { "Hud", "Input", "ShopUi", "MapUi", "Beacons", "NoteUi", "Alarm", "Hallucination", "Vhs" } do
	require(script:WaitForChild(name)).start()
end
