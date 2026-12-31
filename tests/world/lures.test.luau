-- El inventario, el proyectil y el señuelo nacen y se recogen en el servidor de la misma partida.
local r = require("@lune/roblox")
local rt = require("../support/chapter-runtime")("game", true)
local game, req, provide = rt.game, rt.req, rt.test.provide
local scripts, shared = game.ServerScriptService.Game, game.ReplicatedStorage.Game
local tools = scripts.hard.tools
local player = r.Instance.new("Player")
player.Parent = game:GetService("Players")
local other = r.Instance.new("Player")
other.Parent = game.Players
local actor = r.Instance.new("Model")
actor.Parent = game.Workspace
player.Character = actor
local root = r.Instance.new("Part")
root.Name, root.Position, root.Parent = "HumanoidRootPart", r.Vector3.new(0, 3, 0), actor
local item = r.Instance.new("Tool")
item.Parent = actor
local Signal = req(game.ReplicatedStorage.Common.Signal).Signal
local restarted, heartbeat = Signal.new(), game:GetService("RunService").Heartbeat
local sounds, used, models, handlers, notes, gifts = {}, {}, {}, {}, {}, {}
local alive, didHit, hard = true, false, true
local profile = { consumables = {} }
local onTool
local function emit(_, pos, volume, kind, owner)
	assert(owner == player)
	table.insert(sounds, { position = pos, volume = volume, kind = kind })
end
provide(scripts.run.Run, { Run = { restarted = restarted, isHard = function() return hard end } })
provide(scripts.run.PlayerData, { PlayerData = { get = function() return profile end } })
provide(scripts.world.TerrainGen, { TerrainGen = { groundAt = function() return 0 end } })
provide(scripts.economy.digging.Field, { livingRoot = function(p) return alive and p == player and root end })
provide(scripts.economy.Consumables, { Consumables = {
	registerUse = function(_, name, fn) handlers[name] = fn end,
	take = function(_, p, name)
		assert(p == player)
		table.insert(used, name)
		return true
	end,
	give = function(_, p, name) table.insert(gifts, name) end,
} })
provide(scripts.hard.Noise, { Noise = { emit = emit } })
provide(scripts.hard.heat.Learning, { Learning = { noteDecoy = function(_, kind) table.insert(notes, kind) end } })
for _, name in { "HighPlaces", "EcoBark", "Traps" } do
	provide(tools[name], { [name] = { start = function() end } })
end
provide(game.ReplicatedStorage.Common.Sfx, { at = function() end })
provide(shared.Remotes, { Remotes = {
	UseTool = { onServer = function(_, callback) onTool = callback end },
	Notify = { fireClient = function() end },
} })
provide(shared.appearances.Items, { build = function(kind, pose, _, parent)
	local model = r.Instance.new("Model")
	local part = r.Instance.new("Part")
	part.Parent, part.CFrame = model, pose
	model.Name, model.Parent, model.PrimaryPart = kind, parent, part
	table.insert(models, model)
	return model
end })
r.implementMethod("Workspace", "Raycast", function(_, pos, step)
	if didHit then return { Position = pos + step / 2 } end
end)
r.implementMethod("Debris", "AddItem", function(_, obj, duration)
	rt.task.delay(duration, function() if obj.Parent then obj:Destroy() end end)
end)
local lures, hazards = req(tools.Lures).Lures, req(scripts.hard.hunt.Hazards).Hazards
req(tools.Tools).Tools:start()
assert(#models == 12 and #used == 0)
local function startRadio()
	item:SetAttribute("Consumable", "Radio")
	handlers.Radio(player)
	assert(used[#used] == "Radio")
	return models[#models]
end
local function replace(p)
	return lures:add({ owner = p, kind = "bark", position = root.Position, ["until"] = rt.test.overrides.os.clock() + 8, radius = 50 })
end
local radio = startRadio()
assert(#sounds == 1 and #lures:all() == 1)
replace(other)
assert(#lures:all() == 2 and radio.Parent)
replace(player)
assert(#lures:all() == 2 and not radio.Parent, "La radio reemplazada sigue en el campo")
rt.task.wait(6)
assert(#sounds == 1, "Un señuelo retirado aún llama al hijo")
radio = startRadio()
rt.task.wait(5)
assert(#sounds == 4)
restarted:fire()
rt.task.wait(5)
assert(not radio.Parent and #lures:all() == 0 and #sounds == 4)
local function launch()
	onTool(player, "Piedra", 1, 0, 0)
end
local before = #used
launch()
item:SetAttribute("Consumable", "Piedra")
for _, direction in { {0,0,0}, {0,math.huge,1}, {1,0,0/0}, {1e36,0,0}, {"1",0,0} } do
	onTool(player, "Piedra", table.unpack(direction))
end
alive = false
launch()
alive, hard = true, false
launch()
hard = true
assert(#used == before)
launch()
launch()
assert(#used == before + 1 and heartbeat:count() == 1)
local projectile = models[#models]
rt.task.wait(0.1)
heartbeat:Fire(0.1)
local at = projectile.PrimaryPart.CFrame.Position
assert(math.abs(at.X - 5.5) < 0.01 and math.abs(at.Y - 5.54) < 0.01)
restarted:fire()
assert(heartbeat:count() == 0 and not projectile.Parent)
launch()
for _ = 1, 6 do heartbeat:Fire(1 / 60) end
assert((models[#models].PrimaryPart.CFrame.Position - at).Magnitude < 0.001)
restarted:fire()
didHit = true
heartbeat:Fire(0.2)
assert(#sounds == 4 and #lures:all() == 0)
launch()
heartbeat:Fire(0.1)
assert(#sounds == 5 and sounds[5].kind == "throw" and notes[#notes] == "throw")
assert(#lures:all() == 1 and heartbeat:count() == 0)
rt.task.wait(1)
item:SetAttribute("Consumable", "Bengala")
onTool(player, "Bengala", 0, 0, -1)
heartbeat:Fire(0.1)
local flare = models[#models]
assert(#hazards:activeFlares() == 1 and #lures:all() == 1 and lures:all()[1].kind == "flare")
assert(flare.PrimaryPart:FindFirstChildOfClass("PointLight"))
startRadio()
assert(not flare.Parent and #hazards:activeFlares() == 0)
replace(other)
game.Players.PlayerRemoving:Fire(player)
assert(#lures:all() == 1 and lures:all()[1].owner == other)
rt.task.wait(20)
assert(#lures:all() == 0)
local played = #sounds
radio = startRadio()
rt.task.wait(15)
assert(#sounds == played + 6 and not radio.Parent and #lures:all() == 0)
local rock = game.Workspace.LooseRocks:GetChildren()[1]
local trigger = rock.PrimaryPart:FindFirstChildOfClass("ProximityPrompt").Triggered
trigger:Fire(player)
assert(#gifts == 0)
root.Position = rock.PrimaryPart.CFrame.Position
profile.consumables.LataTiro = 5
trigger:Fire(player)
assert(#gifts == 0)
profile.consumables.LataTiro = 4
trigger:Fire(player)
trigger:Fire(player)
assert(#gifts == 1 and gifts[1] == "Piedra")
print("Un señuelo por dueño, radio, bengala, trayectoria, inventario, recogida y reinicio en vuelo.")
