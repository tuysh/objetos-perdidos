-- Los ojos secundarios comparten el gesto, con un máximo de seis animados en la sala.
-- Después del build, lune run tools/test-optics
local r = require("@lune/roblox")
local rt = require("./chapter-runtime")("game.rbxlx")
local game, req = rt.game, rt.req
local Observer = req(game.StarterPlayer.StarterPlayerScripts.Game.dream.Observer).Observer
local art = game.ReplicatedStorage.Game.appearances.dream
local stage = req(art.Stage).Stage.new("Park", r.CFrame.identity, {}, 0, 0)
stage.model.Parent = game.Workspace
local watch = req(art.Witness).witness
local eyes = Observer.new()
local function add(cf, radius, style)
	watch(stage, cf, radius, style)
	local marker = stage.model:GetChildren()[#stage.model:GetChildren()].Optic
	eyes:notice(marker)
	eyes:notice(marker)
	return marker
end
local first = add(r.CFrame.identity, 0.68, "Mask")
for i = 1, 15 do
	add(r.CFrame.new(i * 1.4, 0, -i * 0.18), 0.64, "Petal")
end
local function count()
	local models, parts, detail = 0, 0, 0
	for _, m in game.Workspace:GetChildren() do
		if m.Name ~= "Awake" then
			continue
		end
		models += 1
		if m:FindFirstChild("Capillary", true) then
			detail += 1
		end
		for _, p in m:GetDescendants() do
			if not p:IsA("BasePart") then
				continue
			end
			parts += 1
			assert(p.Anchored and not p.CanCollide and not p.CanQuery and not p.CanTouch)
		end
	end
	assert(parts < 885 and models <= 6 and detail <= 2)
	return models, detail
end
local view = r.Vector3.new(0, 0, 5)
for j = 1, 12 do
	eyes:update(j / 20, view, view)
	assert(count() == math.min(j, 6))
end
local models, detail = count()
assert(models == 6 and detail == 2)
local live = assert(eyes.watchers[first].active)
assert(first.Transparency == 1)
local rest = live.gaze.iris.parent:GetPivot()
local size = live.gaze.aperture.Size
eyes:update(2.1, view, view + r.Vector3.xAxis * 3)
assert(live.gaze.iris.parent:GetPivot().X > rest.X and live.gaze.aperture.Size ~= size)
first.CFrame = r.CFrame.new(0, 0.18, 0)
eyes:update(2.16, view, view)
assert(live.model:GetPivot() == first.CFrame)
local lower = live.gaze.lids[1].parent
local when = 13.14 * 0.73 - eyes.watchers[first].offset
eyes:update(when, view, view)
assert(lower:GetPivot().UpVector.Y < 0.7)
eyes:remove(first)
assert(first.Transparency == 0 and not live.model.Parent)
first.Parent.Parent = nil
local late = add(r.CFrame.new(0, -0.31, 0), 0.52, "Portrait")
-- Una sola promoción de detalle por actualización, incluso cuando reaparece todo un modelo.
for frame = 1, 6 do
	eyes:update(10 + frame / 30, view, view)
end
assert(late.Transparency == 1 and eyes.watchers[late].active)
-- Un cambio rápido de objetivo tampoco puede dejar tres primeros planos activos.
for frame = 1, 20 do
	local offset = r.Vector3.xAxis * math.abs(16 - frame)
	eyes:update(10.3 + frame / 30, view + offset, view)
	count()
end
eyes:update(11.21, r.Vector3.new(0, 0, 132), view)
assert(count() == 0 and late.Transparency == 0)
local left = add(r.CFrame.new(-0.19, 0, 0), 0.115, "Echo")
local right = add(r.CFrame.new(0.19, 0, 0), 0.115, "Echo")
for i = 1, 9 do
	eyes:update(12 + i * 0.05, view, view)
end
assert(eyes.watchers[left].offset == eyes.watchers[right].offset)
eyes:clear()
assert(count() == 0 and not next(eyes.watchers))
for _, part in stage.model:GetDescendants() do
	if part:IsA("BasePart") then
		assert(part.Transparency == 0)
	end
end
print("Miradas, pestañeo, límite de detalle, alta tardía y salida de la sala.")
