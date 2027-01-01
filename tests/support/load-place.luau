-- Las pruebas usan los árboles reales de Rojo y no necesitan una sesión de Studio.
local fs = require("@lune/fs")
local luau = require("@lune/luau")
local process = require("@lune/process")
local r = require("@lune/roblox")
local maps = require("@lune/serde").decode("toml", fs.readFile("lunarc.toml")).rojo
local places = {}

local function readPlace(map)
	-- npm test acaba de empaquetar ambos lugares. En lunarc test y verify solo
	-- se actualiza out/ antes de las pruebas. Conservamos intactas las copias de Studio.
	if process.env.OP_TEST_BUILT == "1" then
		return fs.readFile(map.output)
	end
	local temp = process.exec("mktemp", { "--suffix=.rbxlx" })
	assert(temp.ok, temp.stderr)
	local path = string.gsub(temp.stdout, "\n$", "")
	local ok, data = pcall(function()
		local build = process.exec("rojo", { "build", map.project, "-o", path })
		assert(build.ok, build.stderr .. build.stdout)
		return fs.readFile(path)
	end)
	fs.removeFile(path)
	assert(ok, data)
	return data
end

r.implementMethod("Instance", "WaitForChild", function(parent, name)
	return assert(parent:FindFirstChild(name), parent:GetFullName() .. "." .. name)
end)

return function(name)
	-- Los viajes abren varias partidas. Comparten los bytes, nunca sus instancias.
	places[name] = places[name] or readPlace(maps[name])
	local place = r.deserializePlace(places[name])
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
		isLoaded = function(module)
			return loaded[module] ~= nil
		end,
		overrides = overrides,
		services = services,
		provide = function(module, replacement)
			loaded[module] = replacement
		end,
	}
end
