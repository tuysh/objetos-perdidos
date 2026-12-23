-- Lee el place compilado. Se resuelven las rutas reales que generó roblox-ts.
-- Las pruebas de lógica no necesitan Studio ni una sesión de Roblox.
local fs = require("@lune/fs")
local luau = require("@lune/luau")
local r = require("@lune/roblox")

r.implementMethod("Instance", "WaitForChild", function(parent, name)
	return assert(parent:FindFirstChild(name), parent:GetFullName() .. "." .. name)
end)

return function(filename)
	local place = r.deserializePlace(fs.readFile(filename))
	local loaded = {}
	local overrides = {}
	-- Se pueden sustituir los servicios que necesitan conexión, tiempo real o una pantalla.
	local services = setmetatable({}, {
		__index = function(_, key)
			return place:GetService(key)
		end,
	})
	loaded[place.ReplicatedStorage.rbxts_include.node_modules["@rbxts"].services] = services
	local TS = {}

	local function loadModule(module)
		if module == place.ReplicatedStorage.rbxts_include.RuntimeLib then
			return TS
		end
		if loaded[module] then
			return loaded[module]
		end
		local env = table.clone(r)
		env.game, env.workspace, env.script, env.require = place, place.Workspace, module, loadModule
		-- El ruido de LowPoly no debe cambiar las dimensiones de los pasos.
		env.Random = {
			new = function()
				return {
					NextInteger = function(_, a)
						return a
					end,
					NextNumber = function(_, a, b)
						return if a then (a + b) / 2 else 0.5
					end,
				}
			end,
		}
		for key, value in overrides do
			env[key] = value
		end
		local chunk = luau.load(module.Source, { debugName = module:GetFullName(), environment = env })
		loaded[module] = chunk()
		return loaded[module]
	end

	function TS.import(_, parent, ...)
		for _, name in { ... } do
			parent = parent:WaitForChild(name)
		end
		return loadModule(parent)
	end

	return {
		place = place,
		load = loadModule,
		overrides = overrides,
		services = services,
		provide = function(module, replacement)
			loaded[module] = replacement
		end,
	}
end
