-- Quita los restos de la plantilla "Baseplate" de Studio (el suelo gris y su SpawnLocation).
-- Rojo no borra lo que no está en el proyecto, así que si el place se creó desde esa plantilla
-- siguen ahí: el suelo se encima con el nuestro y los jugadores pueden aparecer en el sitio equivocado.
-- Solo toca hijos DIRECTOS de workspace con esos nombres; lo nuestro vive dentro de carpetas.
local TemplateCleanup = {}

local LEFTOVERS = {
	Baseplate = "BasePart",
	SpawnLocation = "SpawnLocation",
}

function TemplateCleanup.start()
	for _, child in workspace:GetChildren() do
		local class = LEFTOVERS[child.Name]
		if class and child:IsA(class) then
			child:Destroy()
		end
	end
end

return TemplateCleanup
