-- La silueta anima las muestras locales sin más tráfico ni rayos contra árboles y tejados.
local r = require("@lune/roblox")
local rt = require("../support/ui-runtime")("game")
local world = rt.game.Workspace
local heart = rt.test.services.RunService.Heartbeat
local ground = rt.req(rt.game.ReplicatedStorage.Game.Ground)
local calls = 0
ground.heightAt = function(x, z)
	calls += 1
	return x / 2
end
local sent
r.implementMethod("RemoteEvent", "FireServer", function(remote, value)
	assert(remote.Name == "GhostSetting")
	sent = value
end)
r.implementMethod("Workspace", "Raycast", function() return { Position = r.Vector3.new(0, 40, 0) } end)
rt.req(rt.scripts.Game.hard.GhostFx).startGhostFx()
local route = rt.game.ReplicatedStorage.Remotes.GhostRoute.OnClientEvent
local baseline = heart:count()
local function position(x, y, z)
	local ghost = world.Ghost
	local point = ghost:GetPivot().Position
	assert((point - r.Vector3.new(x, y, z)).Magnitude < 0.01, tostring(point))
end
-- La versión anterior esperaba dos segundos antes de saltar de un punto al siguiente.
local wait, spawn = rt.task.wait, rt.task.spawn
rt.task.wait = coroutine.yield
rt.task.spawn = function(fn) coroutine.wrap(fn)() end
route:Fire(1, { 0, 0, 2, 0, 2, 2, 2, 2 })
rt.task.wait, rt.task.spawn = wait, spawn
position(0, 3, 0)
assert(heart:count() == baseline + 1)
for _, part in world.Ghost:GetChildren() do
	assert(part.Anchored and not part.CanCollide and not part.CanQuery and not part.CanTouch)
	assert(not part.CastShadow)
end
for _ = 1, 60 do heart:Fire(1 / 60) end
position(4, 5, 0)
assert(calls <= 4 and sent == nil)
heart:Fire(2)
position(8, 7, 4)
heart:Fire(1.5)
position(8, 7, 8)
local stable = world.Ghost:GetPivot()
assert(stable.RightVector.Magnitude > 0.99)
route:Fire(2, { 3, 2, 0, 4 })
position(12, 9, 8)
assert(heart:count() == baseline + 1)
route:Fire(3, {})
assert(heart:count() == baseline and not world:FindFirstChild("Ghost"))
route:Fire(1, { 1, 1, 2, 2 })
rt.gui.HardGhost:FindFirstChildWhichIsA("TextButton", true).Activated:Fire()
assert(sent == true and not world:FindFirstChild("Ghost") and heart:count() == baseline)
route:Fire(0, {})
assert(not world:FindFirstChild("Ghost") and heart:count() == baseline)
print("Silueta continua, altura del campo, inmovilidad, reemplazo de ruta, amanecer y apagado.")
