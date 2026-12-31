-- ReplicatedFirst debe funcionar incluso cuando el árbol compartido aún no ha llegado.
local r = require("@lune/roblox")
local open = require("../support/chapter-runtime")
local changed, trips, onCover = {}, {}, {}
r.implementMethod("ReplicatedFirst", "RemoveDefaultLoadingScreen", function(first)
	onCover[first]()
end)
r.implementMethod("Instance", "GetPropertyChangedSignal", function(object, key)
	assert(key == "AbsoluteSize")
	return changed[object]
end)
r.implementMethod("TeleportService", "GetLocalPlayerTeleportData", function(service)
	return trips[service]
end)
r.implementMethod("TweenService", "Create", function(_, target, _, props)
	return {
		Play = function()
			for key, value in props do
				target[key] = value
			end
		end,
		Completed = { Wait = function() end },
	}
end)
r.implementMethod("DataModel", "IsLoaded", function() return true end)

local function load(place, mode, steady, vr, noCharacter)
	local rt = open(place)
	local game = rt.game
	local player = r.Instance.new("Player")
	player.Parent = game:GetService("Players")
	game.Players.LocalPlayer = player
	local gui = r.Instance.new("PlayerGui")
	gui.Parent = player
	if not noCharacter then player.Character = r.Instance.new("Model") end
	game:GetService("GuiService").ReducedMotionEnabled = steady
	game:GetService("VRService").VREnabled = vr
	trips[game:GetService("TeleportService")] = { mode = mode, mods = if mode == "hard" then { "SinEco" } else {} }
	local first = game.ReplicatedFirst
	local stepped = game:GetService("RunService").RenderStepped
	local covered, inspected, advanced = false, false, false
	onCover[first] = function()
		local screen = gui.Loading
		assert(screen.DisplayOrder >= 1000 and not screen.ResetOnSpawn)
		local sky = screen:FindFirstChildOfClass("CanvasGroup")
		changed[sky] = rt.signal()
		sky.AbsoluteSize = r.Vector2.new(1280, 720)
		covered = true
	end
	rt.task.delay(1.1, function()
		local sky = gui.Loading:FindFirstChildOfClass("CanvasGroup")
		local cover = assert(sky:FindFirstChild("Portada"), "falta el marco adaptable")
		local cloud = cover.Nube
		local title, line = cover.Titulo, cover.Frase
		assert(title.Text == "Objetos Perdidos" and line.Text ~= "")
		-- Se fuerza la última frase. Sin Eco nunca se promete su llegada.
		assert((line.Text == "Eco ya viene.") == (mode == "normal"))
		assert((line.Text == "¿Dejaste la luz encendida?") == (mode == nil or mode == "dream"))
		assert(title.TextTransparency == 0 and line.TextTransparency == 0)
		assert(title.Position.Y.Offset + title.Size.Y.Offset / 2 < line.Position.Y.Offset - line.Size.Y.Offset / 2)
		assert(line.Position.Y.Offset + line.Size.Y.Offset / 2 < cover.Punto.Position.Y.Offset - 6)
		for _, size in { {320, 568}, {568, 320}, {812, 375}, {375, 812}, {1024, 768}, {3840, 2160} } do
			sky.AbsoluteSize = r.Vector2.new(size[1], size[2])
			changed[sky]:Fire()
			local scale = cover.UIScale.Scale
			assert(cover.Size.X.Offset * scale < size[1] and cover.Size.Y.Offset * scale < size[2])
			assert(scale > 0 and scale * title.UITextSizeConstraint.MaxTextSize >= 28)
		end
		local start, angle = cloud.Position, cloud.Rotation
		stepped:Fire(1/60)
		if steady or vr then
			assert(cloud.Position == start and cloud.Rotation == angle)
		else
			assert(cloud.Position ~= start and cloud.Rotation ~= angle)
		end
		if noCharacter then
			local initial = line.Text
			rt.task.delay(3.2, function()
				assert(initial ~= line.Text)
				advanced = true
			end)
		end
		inspected = true
	end)
	local start = rt.test.overrides.os.clock()
	game.ReplicatedStorage:Destroy()
	local env = table.clone(r)
	env.game, env.script = game, first.Loading
	env.math = setmetatable({ random = function(_, last) return last or 0.5 end }, { __index = math })
	for key, value in rt.test.overrides do env[key] = value end
	require("@lune/luau").load(first.Loading.Source, { environment = env, debugName = "Loading" })()
	local elapsed = rt.test.overrides.os.clock() - start
	assert(covered and inspected and not gui:FindFirstChild("Loading"))
	assert(elapsed >= 2.5 and elapsed < 12)
	if noCharacter then assert(advanced and elapsed >= 8) end
	rt.task.wait(20)
	stepped:Fire(1/60)
end
load("lobby", nil, false, false, false)
load("game", "dream", false, false, true)
load("lobby", "normal", true, false, true)
load("lobby", "hard", false, true, false)
print("Portada adaptable de ambos lugares, carga sin avatar, movimiento reducido, VR y limpieza.")
