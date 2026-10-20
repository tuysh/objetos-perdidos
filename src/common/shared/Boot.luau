-- Arranque de módulos para los init.server / init.client de ambos places.
-- Cada módulo exporta start(). Un módulo que falla NO detiene a los demás:
-- su error sale en Output con el nombre del módulo.
local Boot = {}

local function startOne(container: Instance, name: string)
	local ok, err = pcall(function()
		require(container:WaitForChild(name)).start()
	end)
	if not ok then
		warn(string.format("[Boot] %s.%s falló al arrancar: %s", container.Name, name, tostring(err)))
	end
end

-- En orden, uno tras otro: para el servidor, donde cada sistema puede usar a los anteriores.
function Boot.inOrder(container: Instance, names: { string })
	for _, name in names do
		startOne(container, name)
	end
end

-- Cada módulo en su propio hilo: para el cliente, donde los módulos son independientes y
-- alguno tarda en arrancar (p. ej. generar mallas de nubes). Así uno lento no bloquea al resto.
function Boot.independent(container: Instance, names: { string })
	for _, name in names do
		task.spawn(startOne, container, name)
	end
end

return Boot
