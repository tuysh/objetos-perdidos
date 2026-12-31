-- Servicios mínimos para probar ambos places compilados en Lune. Solo se simulan las API de Roblox.
local r = require("@lune/roblox")
local loadPlace = require("./load-place")

local function signal()
	-- El modal debe poder soltar la selección antes de que el álbum retire sus controles.
	local listeners = {}
	local self = {}
	function self:count()
		return #listeners
	end
	function self:Connect(callback)
		local link = { Connected = true, callback = callback }
		table.insert(listeners, link)
		function link:Disconnect()
			self.Connected = false
			local index = table.find(listeners, self)
			if index then
				table.remove(listeners, index)
			end
		end
		return link
	end
	function self:Once(callback)
		local connection
		connection = self:Connect(function(...)
			connection:Disconnect()
			callback(...)
		end)
		return connection
	end
	function self:Fire(...)
		for _, link in table.clone(listeners) do
			if link.Connected then
				link.callback(...)
			end
		end
	end
	return self
end

local function events(class, names)
	for _, key in names do
		local signals = {}
		r.implementProperty(class, key, function(instance)
			if not signals[instance] then
				signals[instance] = signal()
			end
			return signals[instance]
		end)
	end
end

events("RunService", { "Heartbeat", "RenderStepped" })
events("Players", { "PlayerAdded", "PlayerRemoving" })
events("Player", { "CharacterAdded", "CharacterRemoving" })
events("RemoteEvent", { "OnServerEvent", "OnClientEvent" })
events("Instance", { "Destroying", "DescendantAdded", "DescendantRemoving", "ChildAdded" })
events("Humanoid", { "Died" })
events("ProximityPrompt", { "Triggered" })
events("TeleportService", { "TeleportInitFailed" })
r.implementMethod("RunService", "IsServer", function()
	return true
end)
-- Lune registra métodos por clase, incluso cuando se abren varios lugares a la vez.
local clocks = {}
r.implementMethod("Workspace", "GetServerTimeNow", function(workspace)
	return clocks[workspace]()
end)
local published = {}
r.implementMethod("RunService", "IsStudio", function(service)
	return not published[service]
end)
r.implementMethod("Model", "PivotTo", function(model, cf)
	if model.PrimaryPart then
		model.PrimaryPart.CFrame = cf
		model.PrimaryPart.Position = cf.Position
	else
		model:SetAttribute("TestPivot", cf)
	end
end)
r.implementMethod("Model", "GetPivot", function(model)
	local part = model:FindFirstChildWhichIsA("BasePart", true)
	return model:GetAttribute("TestPivot") or (part and part.CFrame) or r.CFrame.identity
end)

-- Se avanza el reloj a mano y se atienden en orden las devoluciones y reapariciones pendientes.
return function(name, live)
	local test = loadPlace(name)
	published[test.services.RunService] = live
	local now, pending = 10, {}
	local task = {}
	function task.delay(timeout, callback, ...)
		table.insert(pending, { at = now + timeout, callback = callback, params = table.pack(...) })
	end
	function task.spawn(callback, ...)
		callback(...)
	end
	task.defer = task.spawn
	function task.wait(dt)
		local target = now + (dt or 0.04)
		while true do
			local nextIndex
			for i, job in pending do
				if job.at <= target and (not nextIndex or job.at < pending[nextIndex].at) then
					nextIndex = i
				end
			end
			if not nextIndex then
				break
			end
			local job = table.remove(pending, nextIndex)
			now = math.max(now, job.at)
			job.callback(table.unpack(job.params, 1, job.params.n))
		end
		now = math.max(now, target)
	end
	test.overrides.os = setmetatable({
		clock = function()
			return now
		end,
	}, { __index = os })
	clocks[test.place.Workspace] = test.overrides.os.clock
	test.overrides.task = task
	test.overrides.RaycastParams = {
		new = function()
			return {}
		end,
	}
	test.overrides.TweenInfo = {
		new = function(seconds)
			return { Time = seconds or 1 }
		end,
	}
	return { test = test, game = test.place, req = test.load, task = task, events = events, signal = signal }
end
