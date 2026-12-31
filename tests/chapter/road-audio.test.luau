-- Escucha las órdenes de los dos places compilados. No se publica ni se descarga audio.
local r = require("@lune/roblox")
local boot = require("../support/chapter-runtime")
local plays = {}
local requests, warnings = 0, 0
local status = r.Enum.AssetFetchStatus.Failure
r.implementMethod("ContentProvider", "PreloadAsync", function(_, sounds, callback)
	requests += 1
	assert(#sounds == 1 and sounds[1].SoundId == "rbxassetid://12345")
	callback(sounds[1].SoundId, status)
end)
r.implementMethod("Debris", "AddItem", function() end)
r.implementMethod("Sound", "Play", function(sound)
	table.insert(plays, sound)
end)
r.implementMethod("TweenService", "Create", function(_, target, _, props)
	return { Play = function()
		for key, value in props do target[key] = value end
	end }
end)

local function setup(place, id)
	local rt = boot(place)
	rt.test.overrides.warn = function() warnings += 1 end
	local scripts = rt.game.StarterPlayer.StarterPlayerScripts
	rt.req(rt.game.ReplicatedStorage.Common.Sounds).SoundFileIds.paisaje = id
	local foley = rt.req(scripts.Common.Foley)
	foley.prepare()
	foley.prepare()
	return rt, scripts, foley
end

-- Si no hay permiso, todo el recorrido se puede jugar con la mezcla publicada.
local root = r.Instance.new("Part")
for i, id in { "", "12345" } do
	local rt, scripts, foley = setup("lobby", id)
	assert(not foley.ready() and requests == i - 1 and warnings == i - 1)
	table.clear(plays)
	rt.req(scripts.Common.animation.Footsteps).at(root, "asphalt", 0.4, 10, 50)
	assert(#plays == 2 and plays[1].Name == "step.fabric" and plays[2].Name == "dig.hit")
end

status = r.Enum.AssetFetchStatus.Success
local rt, scripts, foley = setup("game", "12345")
assert(foley.ready() and requests == 2)
local game, req, task = rt.game, rt.req, rt.task
local common, road = game.ReplicatedStorage.Common, scripts.Game.road
local sfx = req(common.Sfx)
local steps = req(scripts.Common.animation.Footsteps)
local atlas = req(common.PaisajeAtlas).PaisajeAtlas
local regions = {}
for name, region in atlas do
	local sound = sfx.make(name)
	assert(sound.SoundId == "rbxassetid://12345" and sound.PlaybackRegionsEnabled and not sound.Looped, name)
	assert(math.abs(sound.PlaybackRegion.Min - region[2]) < 0.001 and math.abs(sound.PlaybackRegion.Max - region[3]) < 0.001)
	table.insert(regions, region)
	sound:Destroy()
end
table.sort(regions, function(a, b) return a[2] < b[2] end)
assert(#regions == 63)
for i, region in regions do
	assert(region[2] < region[3] and (i == 1 or region[2] - regions[i-1][3] > 0.11))
end

local floor = r.Instance.new("Part")
local hit = { Instance = floor, Position = r.Vector3.zero }
for material, surface in {
	Asphalt = "asphalt", WoodPlanks = "wood", Grass = "grass", Fabric = "fabric",
	CeramicTiles = "tile", Pebble = "gravel", DiamondPlate = "metal", Water = "water",
} do
	hit.Material = r.Enum.Material[material]
	assert(steps.surface(hit) == surface, material)
	local last
	for _ = 1, 20 do
		table.clear(plays)
		steps.at(root, surface, 0.4, 10, 50)
		local sound = plays[1]
		assert(#plays == 1 and sound.Parent == root and sound.Name == "foley."..surface)
		assert(last ~= sound.PlaybackRegion.Min, material)
		last = sound.PlaybackRegion.Min
	end
end
hit.Material = r.Enum.Material.Concrete
floor:SetAttribute("ShallowWater", true)
assert(steps.surface(hit) == "water")
floor:SetAttribute("ShallowWater", false)
floor.Name = "Service"
local step = req(road.Footsteps).playStep
step(root, hit, "tile", 0.3, true, 10)
local walk = plays[#plays]
step(root, hit, "tile", 0.3, false, 26)
assert(walk.Name == "foley.metal" and plays[#plays].Volume > walk.Volume and plays[#plays].RollOffMinDistance == 6)
local sewer = r.Instance.new("Folder")
sewer.Name, floor.Name, floor.Parent = "Sewer", "Floor", sewer
local puddle = r.Instance.new("Part")
puddle.Name, puddle.Parent = "Water", sewer
puddle.Position, puddle.Size = r.Vector3.zero, r.Vector3.new(3, 0.1, 3)
local survival = req(scripts.Game.world.ambience.Steps).playSurvivalStep
survival(root, hit, "tile", 0.3, true)
assert(plays[#plays].Name == "foley.water")
hit.Position = r.Vector3.new(2, 0, 2)
game.Workspace:SetAttribute("Silence", true)
survival(root, hit, "tile", 0.3, true)
assert(plays[#plays].Name == "foley.tile" and math.abs(plays[#plays].Volume - 0.45) < 0.001)

local player = r.Instance.new("Player")
player.UserId, player.Parent = 42, game.Players
game.Players.LocalPlayer = player
rt.test.services.GuiService = { ReducedMotionEnabled = false }
rt.test.services.VRService = { VREnabled = false }
local world = r.Instance.new("Folder")
world.Parent = game.Workspace
local now = rt.test.overrides.os.clock
local journey = req(game.ReplicatedStorage.Game.road.Journey)
local route = req(game.ReplicatedStorage.Game.road.Route)
local audio = req(road.Audio).Audio.new()
local ss = game:GetService("SoundService")
local s = journey.newPlayer(0)
s.introAt = now()
local function update(stage, dt, closed, pos, frame)
	task.wait(dt)
	audio:update(stage, s, pos or route.point(0, 0, 3), now(), closed or false, frame)
end
table.clear(plays)
update("Room", 0.2)
update("Room", 0.1)
assert(#plays == 1 and plays[1].Name == "foley.tick")
update("Room", 4)
local alarm = ss.alarm
audio:effect("alarm")
assert(ss.alarm == alarm and alarm.Looped)
update("Room", 3.1)
assert(not ss:FindFirstChild("alarm") and plays[#plays].Name == "switch")
audio:effect("alarm")
assert(not ss:FindFirstChild("alarm"))
s.phase = "walk"
update("Wake", 1)
update("Road", 2)
local wind = ss["amb.wind"].Volume
update("Road", 0.4, true)
assert(wind > 0 and ss["amb.wind"].Volume < wind / 2)
-- El vehículo lleva una sola pasada. La animación y el golpe usan el mismo fotograma.
local sedan = r.Instance.new("Model")
sedan.Name, sedan.Parent = "PassingSedan", world
local axle = r.Instance.new("Part")
axle.Parent, sedan.PrimaryPart = sedan, axle
local shared = journey.newShared()
shared.passenger = { id = 42, start = now() }
local passenger = req(road.Passenger).PassengerScene.new()
local stop = req(game.ReplicatedStorage.Game.road.Stop)
table.clear(plays)
passenger:update(world, shared, stop.stopAt(0))
passenger:update(world, shared, stop.stopAt(5))
assert(#plays == 1 and plays[1].Name == "foley.bus" and plays[1].Parent == axle)
req(road.Passenger).PassengerScene.new():update(world, shared, stop.stopAt(72))
assert(#plays == 1)
s.phase = "impact"
table.clear(plays)
for _, f in {25, 25, 35, 45, 55, 55} do update("Road", 0.1, true, nil, f) end
assert(#plays == 4 and plays[1].Name == "foley.grass" and plays[2].Name == "foley.gravel")
assert(plays[3].Name == "foley.asphalt" and plays[4].Name == "foley.asphalt")
update("Road", 0.2, true, nil, 60)
assert(#plays == 6 and plays[5].Looped and plays[6].Looped)
update("Road", 0.5, false, nil, 72)
assert(plays[5].Parent == nil and plays[6].Parent == nil and ss["amb.wind"].Volume < wind / 2)
update("Road", 1.5, false, nil, 111)
local ringing = plays[#plays]
assert(ringing.Name == "amb.hum" and ringing.PlaybackSpeed > 10)
update("Road", 3, false, nil, 255)
assert(plays[#plays].Name == "foley.asphalt")
s.phase = "walk"
update("Road", 0.5)
assert(ringing.Parent == nil)
update("Rest", 1)
local first, second = journey.newShared(), journey.newShared()
second.stamp, second.angle, second.restored.Boat = true, 1, true
table.clear(plays)
audio:changes({shared = first, self = s}, {shared = second, self = s})
audio:changes({shared = second, self = s}, {shared = second, self = s})
assert(#plays == 4 and plays[2].Name == "foley.paper" and plays[3].Name == "foley.pivot" and plays[4].Name == "foley.creak")
for id, name in {soda = "dispenser", stamp = "stamp", slip = "paper", mirror = "glass"} do
	audio:effect(id)
	assert(plays[#plays].Name == "foley."..name)
end
update("Crash", 1)
update("Bridge", 1)
s.phase, s.chaseStart = "run", now()
update("Chase", 0.1)
assert(plays[#plays].Name == "son.step" and plays[#plays].Parent:IsA("Attachment") and ss.heartbeat.Volume > 0)
s.phase, s.fellAt = "down", now()
update("Chase", 1, false, route.road(2220).Position)
assert(plays[#plays].Name == "son.step" and ss.heartbeat.Volume > 0)
s.phase, s.stoodAt = "run", now()
table.clear(plays)
update("Chase", 1, false, route.road(2220).Position)
assert(#plays == 0 and ss.heartbeat.Volume == 0 and ss["amb.wind"].Volume > 0)
update("Chase", 4, false, route.road(2290).Position)
assert(plays[#plays].Name == "son.step" and ss.heartbeat.Volume > 0)
-- Los peldaños y los agarres se disparan desde la animación, una vez por apoyo.
s.phase = "climb"
update("Wall", 0.3)
assert(ss.heartbeat.Volume == 0)
local avatar = r.Instance.new("Model")
avatar.Parent, player.Character = game.Workspace, avatar
local climb = req(road.Climb).Climb.new()
local a = {phase="climb", height=0, at=now(), grips=0}
shared.climbers["42"] = a
table.clear(plays)
climb:update(world, shared)
task.wait(0.38)
climb:update(world, shared)
climb:update(world, shared)
assert(#plays == 1 and plays[1].Name == "foley.wood")
a.phase, a.height, a.at = "pause", 1.4, now()
climb:update(world, shared)
task.wait(0.9)
climb:update(world, shared)
a.phase, a.at = "climb", now()
climb:update(world, shared)
assert(#plays == 1)
a.phase, a.at, a.brokenAt, a.height = "hang", now(), now(), 207
climb:update(world, shared)
climb:update(world, shared)
assert(#plays == 3 and plays[2].Name == "foley.strain" and plays[3].Name == "foley.knock")
task.wait(0.95)
a.grips, a.at = 1, now()
climb:update(world, shared)
climb:update(world, shared)
assert(#plays == 4 and plays[4].Name == "foley.wood")
player.Character = nil
local fold = r.Instance.new("Part")
fold.Parent = game.Workspace
audio:effect("plane", fold)
task.wait(1.2)
assert(plays[#plays].Name == "foley.flutter" and plays[#plays].Parent == fold)
-- La ciudad y las palmas de Vigilia sustituyen el cierre antiguo en la casa.
local hills = req(game.ReplicatedStorage.Game.road.Hills)
s.phase = "walk"
update("Hills", 2, false, hills.crossing)
assert(ss["amb.day"].Volume > 0)
s.phase, s.overlookAt = "overlook", now()
table.clear(plays)
update("Hills", 4.31, false, hills.rim)
update("Hills", 0.01, false, hills.rim)
assert(#plays == 1 and plays[1].Name == "son.step" and ss["amb.day"].Volume < 0.001)
update("Hills", 6.44, false, hills.rim)
assert(plays[#plays].Name == "son.jaw")
table.clear(plays)
audio:effect("end")
s.phase = "done"
update("Hills", 0.1, false, hills.rim)
task.wait(2)
assert(#plays == 0)
for _, name in {"amb.wind", "amb.hum", "amb.drone", "amb.day", "heartbeat"} do
	assert(not ss:FindFirstChild(name), name)
end

-- No se repiten los contactos al dibujar dos veces un fotograma ni se acumulan al llegar tarde.
local scene = req(road.Driver).DriverScene.new()
table.clear(plays)
for _, frame in {365, 368, 368, 390, 392, 392} do
	shared.driver = { id = 42, phase = "ignition", carStart = now() - (frame - 242) / 24 }
	scene:update(world, shared)
end
assert(#plays == 2 and plays[1].Name == "foley.crank" and plays[2].Name == "foley.stall")

-- En el segundo intento las llaves ya están puestas y no se repite el interruptor.
table.clear(plays)
shared.driver = nil
scene:update(world, shared)
for _, frame in {337, 338, 368, 392} do
	shared.driver = {id = 42, phase = "ignition", inserted = true, carStart = now() - (frame - 337) / 24}
	scene:update(world, shared)
end
assert(#plays == 2 and plays[1].Name == "foley.crank" and plays[2].Name == "foley.stall")
local lobby, client = setup("lobby", "12345")
local rooms = lobby.req(client.Lobby.RoomAudio).RoomAudio.new()
for size, name in { [1] = "quilt", [2] = "water", [4] = "pivot", [6] = "paper" } do
	table.clear(plays)
	rooms:enter(size)
	rooms:enter(size)
	assert(#plays == 2 and plays[1].Looped and plays[2].Name == "foley."..name)
end
rooms:enter(0)
lobby.task.wait(1)
local loops = 0
for _, sound in lobby.game:GetService("SoundService"):GetChildren() do
	if sound:IsA("Sound") and sound.Looped then loops += 1 end
end
assert(loops == 1)
print("Paisaje sonoro · carga, 63 regiones, pasos, charcos, sedán, parada, persecución, escalera, mirador y cuatro cuartos.")
