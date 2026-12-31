-- Se prueba el cliente compilado. Lune sustituye la entrada, el reloj y la reproducción, sin dibujar píxeles.
local r = require("@lune/roblox")
local rt = require("../support/chapter-runtime")("game")
local test = rt.test
local game, req, task = rt.game, rt.req, rt.task
local common = game.StarterPlayer.StarterPlayerScripts.Common
local shared = game.ReplicatedStorage.Game
local client = game.StarterPlayer.StarterPlayerScripts.Game.dream
local server = game.ServerScriptService.Game.dream
local function part(class, name, parent)
	local value = r.Instance.new(class)
	value.Name = name
	value.Parent = parent
	return value
end
local player = part("Player", "Test", game.Players)
player.UserId = 42
local gui = part("PlayerGui", "PlayerGui", player)
game.Players.LocalPlayer = player
local avatar = part("Model", "Avatar", game.Workspace)
local hp = part("Humanoid", "Humanoid", avatar)
hp.WalkSpeed = 16
local root = part("Part", "HumanoidRootPart", avatar)
root.LocalTransparencyModifier = 0
root.Position = r.Vector3.new(0, 3, 11)
avatar.PrimaryPart = root
player.Character = avatar
local camera = part("Camera", "TestCamera", game.Workspace)
camera.ViewportSize = r.Vector2.new(1280, 720)
camera.Focus = r.CFrame.new(4, 5, 6)
camera.FieldOfView = 75
game.Workspace.CurrentCamera = camera
local keys = r.Enum.KeyCode
local actions = {}
test.services.GuiService = { GetPropertyChangedSignal = rt.signal, ReducedMotionEnabled = false }
test.services.VRService = { VREnabled = false }
test.services.GamepadService = { GetPropertyChangedSignal = rt.signal }
test.services.ContextActionService = {
	BindActionAtPriority = function(_, key, fn)
		actions[key] = fn
	end,
	UnbindAction = function(_, key)
		actions[key] = nil
	end,
}
test.provide(common.Input, {
	isTenFoot = function()
		return false
	end,
	isGamepadCursorOn = function()
		return false
	end,
	inputMode = function()
		return "gamepad"
	end,
	glyphFor = function()
		return { text = "X" }
	end,
	InputModeChanged = {
		connect = function()
			return { disconnect = function() end }
		end,
	},
	rumble = function() end,
})
rt.events("UserInputService", { "InputBegan", "InputEnded", "InputChanged", "WindowFocusReleased" })
rt.events("Sound", { "Ended", "Loaded" })
rt.events("GuiButton", { "Activated", "MouseEnter", "MouseLeave", "MouseButton1Down", "MouseButton1Up" })
rt.events("GuiObject", { "InputBegan", "InputEnded", "SelectionGained", "SelectionLost" })
r.implementMethod("Players", "GetPlayers", function()
	return { player }
end)
r.implementMethod("UserInputService", "GetFocusedTextBox", function()
	return nil
end)
r.implementMethod("ContentProvider", "PreloadAsync", function() end)
r.implementMethod("Debris", "AddItem", function() end)
for _, method in { "Play", "Pause", "Resume", "Stop" } do
	r.implementMethod("Sound", method, function() end)
end
r.implementMethod("TweenService", "Create", function(_, obj, _, props)
	return {
		Play = function()
			for k, v in props do
				obj[k] = v
			end
		end,
		Cancel = function() end,
	}
end)
local changed = {}
r.implementMethod("Instance", "GetPropertyChangedSignal", function(inst, key)
	changed[inst] = changed[inst] or {}
	changed[inst][key] = changed[inst][key] or rt.signal()
	return changed[inst][key]
end)
-- Asignar los valores de solo lectura que calcularía el motor al distribuir los controles.
local ui = req(common.ui)
local rebuild = ui.rebuildKeepingSelection
ui.rebuildKeepingSelection = function(frame, build)
	rebuild(frame, function()
		-- Roblox quita el foco al destruir la selección anterior.
		test.services.GuiService.SelectedObject = nil
		build()
		for _, item in frame:GetDescendants() do
			if item:IsA("GuiObject") then
				item.AbsolutePosition =
					r.Vector2.new(item.Position.X.Scale * 400, item.LayoutOrder * 100 + item.Position.Y.Offset)
				item.AbsoluteSize = r.Vector2.new(100, 44)
			end
		end
	end)
end
local last, number
r.implementMethod("RemoteEvent", "FireServer", function(_, op, ticket)
	last, number = op, ticket
end)
local layout = req(shared.dream.Map).generateMap(119)
local run = req(server.Journey).Journey.new(layout, layout.stitches[1])
local world = req(server.World).build(run, 2, {
	NextInteger = function()
		return 1
	end,
})
world.folder.Parent = game.Workspace
local rooms = world.rooms
req(server.World).sleepers(rooms.Bedroom, { { UserId = 17 }, player })
local mine = rooms.Bedroom.figures:GetChildren()[2]
assert(mine:GetAttribute("SleeperId") == 42)
for _, p in world.folder:GetDescendants() do
	if p:IsA("BasePart") then
		p.Position = p.CFrame.Position
		p.LocalTransparencyModifier = 0
	end
end
local fieldPart = rooms.Field.actions.Table.part
local hallPart = rooms.Hall.actions.Lift.part
hallPart.LocalTransparencyModifier = 0.25
local hallLight = assert(rooms.Hall.model:FindFirstChildWhichIsA("Light", true))
hallLight.Enabled = true
local plaque = assert(rooms.Hall.model:FindFirstChildWhichIsA("SurfaceGui", true))
plaque.Enabled = true
-- En una plantilla de Studio se puede superponer un segundo halo al del álbum.
local lighting = game.Lighting
local baseSpecular = lighting.EnvironmentSpecularScale
local baseDiffuse = lighting.EnvironmentDiffuseScale
local sky = part("Sky", "Sky", lighting)
sky.SunAngularSize = 21
local bloom = part("BloomEffect", "Bloom", lighting)
local rays = part("SunRaysEffect", "SunRays", lighting)
local custom = part("BloomEffect", "Custom", lighting)
local disabled = part("SunRaysEffect", "SunRays", lighting)
bloom.Enabled, rays.Enabled, custom.Enabled, disabled.Enabled = true, true, true, false
req(client.DreamClient).startDream()
assert(last == "Sync")
local update = game.ReplicatedStorage.Remotes.DreamUpdate.OnClientEvent
local function album()
	update:Fire({ kind = "Album", data = run:album() })
end
local function arrive(name)
	root.Position = rooms[name].cf.Position + r.Vector3.new(0, 3, 1)
	update:Fire({ kind = "Here", room = name, pose = rooms[name].cf })
	task.wait(0.15)
	test.services.RunService.Heartbeat:Fire(0.15)
end
local function key(code)
	test.services.UserInputService.InputBegan:Fire({ KeyCode = code }, false)
end
local panel = gui.DreamAlbum.Panel
local function button(name)
	return assert(panel:FindFirstChild(name, true), name)
end
local function click(name)
	button(name).Activated:Fire()
end
local function containsText(parent, text)
	for _, object in parent:GetDescendants() do
		if object:IsA("TextLabel") and object.Text:find(text, 1, true) then
			return true
		end
	end
	return false
end
local story = req(shared.story.Dream)
album()
arrive("Field")
assert(containsText(gui, story.album.welcome))
assert(story.welcome(run:album(), 5) == story.album.welcome)
assert(game.Workspace:FindFirstChild("Sentinel"))
assert(fieldPart.LocalTransparencyModifier == 0 and hallPart.LocalTransparencyModifier == 1)
assert(not hallLight.Enabled and not plaque.Enabled)
-- En el visor de la mesa el Vigía mira al objetivo. Al salir vuelve a mirar al avatar.
local contact = rooms.Field.views.Contact
local mask = game.Workspace.Sentinel.Mask
local function angle(dt)
	task.wait(dt)
	test.services.RunService.Heartbeat:Fire(dt)
	return math.abs(mask:GetPivot().LookVector.Z)
end
root.Position = rooms.Field.cf * r.Vector3.new(4, 3, -72)
assert(angle(0.21) > 0.2)
update:Fire({ kind = "View", id = "Contact", pose = contact.pose, focus = contact.focus })
assert(angle(0.08) < 0.01)
key(keys.ButtonB)
assert(angle(0.21) > 0.2)
local lane = req(shared.dream.Vigil).lane
local hud = gui.DreamTrials.Signal
root.Position = lane * r.Vector3.new(0, 3, -12)
task.wait(0.16)
test.services.RunService.Heartbeat:Fire(0.16)
assert(hud.Visible and hud.Cue.Text == req(shared.story.Vigil).vigil.lost)
update:Fire({ kind = "Lane", active = true })
task.wait(0.16)
test.services.RunService.Heartbeat:Fire(0.16)
assert(hud.Visible and hud.Cue.Text ~= req(shared.story.Vigil).vigil.lost)
local prev = hud.Cue.Text
task.wait(3.14)
test.services.RunService.Heartbeat:Fire(0.16)
assert(prev ~= hud.Cue.Text)
arrive("Park")
local caps = {}
for _, model in game.Workspace:GetChildren() do
	if model.Name == "Amanita" then
		table.insert(caps, model)
	end
end
assert(#caps == 3 and caps[1]:FindFirstChild("Parasol"))
assert(not hud.Visible)
run.found.Brujula = true
album()
update:Fire({ kind = "Song", notes = { 2, 3, 1, 2 }, start = game.Workspace:GetServerTimeNow() })
task.wait(0.14)
test.services.RunService.Heartbeat:Fire(0.14)
assert(hud.Visible and hud.Cue.Text:find("Ojo 2", 1, true))
local notePupil = caps[2]:FindFirstChild("Pupil", true)
local quietPupil = caps[1]:FindFirstChild("Pupil", true)
assert(notePupil.Size.X > quietPupil.Size.X)
-- Otra persona consigue el pétalo mientras sigo escuchando.
run.flags.Petal = true
album()
task.wait(1.05)
test.services.RunService.Heartbeat:Fire(0.14)
assert(hud.Visible and hud.Cue.Text:find("Ojo 3", 1, true))
assert(not gui.DreamWords.Compass.Visible)
key(keys.C)
task.wait(3)
test.services.RunService.Heartbeat:Fire(0.14)
assert(not hud.Visible)
key(keys.C)
task.wait(0.14)
test.services.RunService.Heartbeat:Fire(0.14)
assert(hud.Visible and hud.Cue.Text:find("Ojo 2", 1, true))
run.found.Brujula = nil
run.flags.Petal = nil
album()
update:Fire({ kind = "Line", id = "Wrong" })
assert(not hud.Visible)
update:Fire({ kind = "Song", notes = { 2, 3, 1, 2 }, start = game.Workspace:GetServerTimeNow() - 10 })
update:Fire({ kind = "Key", id = 2, index = 4 })
update:Fire({ kind = "Line", id = "PetalEcho" })
local finalLamp
for _, p in rooms.Park.model.Glasshouse:GetDescendants() do
	if p:GetAttribute("Petal") == 2 then
		finalLamp = p
	end
end
task.wait(0.15)
test.services.RunService.Heartbeat:Fire(0.15)
assert(not hud.Visible and finalLamp.Transparency == 0)
task.wait(0.65)
test.services.RunService.Heartbeat:Fire(0.15)
assert(finalLamp.Transparency > 0)
arrive("Field")
assert(not game.Workspace:FindFirstChild("Amanita"))
local streamed = part("Part", "Late", rooms.Hall.model)
streamed.LocalTransparencyModifier = 0.5
world.folder.DescendantAdded:Fire(streamed)
assert(streamed.LocalTransparencyModifier == 1)
world.folder.DescendantRemoving:Fire(streamed)
assert(streamed.LocalTransparencyModifier == 0.5)
world.folder.DescendantAdded:Fire(streamed)
arrive("Hall")
assert(not game.Workspace:FindFirstChild("Sentinel"))
assert(fieldPart.LocalTransparencyModifier == 1 and hallPart.LocalTransparencyModifier == 0.25)
assert(streamed.LocalTransparencyModifier == 0.5 and hallLight.Enabled and plaque.Enabled)
arrive("Field")
assert(fieldPart.LocalTransparencyModifier == 0 and hallPart.LocalTransparencyModifier == 1)
key(keys.DPadUp)
assert(panel.Visible and not panel:FindFirstChild("Enter", true))
assert(not button("Photo"):FindFirstChild("ExtraPrint"))
changed[panel].Visible:Fire()
assert(not test.services.ProximityPromptService.Enabled)
assert(not panel:FindFirstChild("tab_memory", true))

-- La mitad que falta oculta la foto hasta unir las dos esquinas.
run.flags.HallCorner = true
album()
assert(panel:FindFirstChildWhichIsA("ViewportFrame", true))
assert(not panel:FindFirstChild("Enter", true))
run.flags.PoolCorner = true
album()
assert(button("Row_1").LayoutOrder < button("Enter").LayoutOrder)
assert(button("Enter").LayoutOrder < button("Photo").LayoutOrder)
assert(containsText(button("Row_1"), story.lines.Together))
for id, name in story.places do
	if id ~= "Field" and id ~= "Bedroom" then
		assert(not containsText(panel, name), name)
	end
end
assert(button("Row_5") and button("Row_6"))
actions.UiTabs("UiTabs", r.Enum.UserInputState.Begin, { KeyCode = keys.ButtonR1 })
assert(button("Chart"))
local function nodes()
	local count = 0
	for _, child in button("Chart"):GetChildren() do
		if child:FindFirstChildOfClass("TextLabel") then
			count += 1
		end
	end
	return count
end
assert(nodes() == 1)
for i in layout.links do
	run.crossed[i] = true
end
album()
assert(nodes() == 9)
do
	actions.UiBack("UiBack", r.Enum.UserInputState.Begin)
	changed[panel].Visible:Fire()
	local models = game.ServerScriptService.Common
	local real = part("Model", "Dreamer", game.Workspace)
	local bones = req(models.avatar.DreamerSkeleton)
	local rig = bones.buildSkeleton(real)
	req(models.avatar.DreamerLook).dressDreamer(real, rig)
	req(models.Avatar).paintDreamer(real, player.UserId)
	real.PrimaryPart = rig.root
	part("Humanoid", "Humanoid", real).HipHeight = bones.HIP_HEIGHT
	local realCount = #real:GetDescendants()
	player.Character = real
	local cf = req(server.Passages).landing(rooms.Pool, "cross")
	rig.root.Position = cf.Position + r.Vector3.new(0, 2.35, 0)
	local event =
		{ kind = "Here", room = "Pool", pose = cf * r.CFrame.new(-2.22, 0, 0), stitch = { from = "Hall", at = cf } }
	update:Fire(event)
	local figure = game.Workspace.LooseThread
	local cast = figure.Shadow
	assert(cast.hair and cast.pj and cast.slipper and cast:FindFirstChildWhichIsA("WedgePart"))
	assert(containsText(gui, story.lines.Stitch) and camera.CameraType == r.Enum.CameraType.Custom)
	assert(cf:PointToObjectSpace(cast:GetPivot().Position).Z < -3)
	local function waitFrame(dt)
		task.wait(dt)
		test.services.RunService.Heartbeat:Fire(dt)
	end
	waitFrame(2.5)
	assert(cf:PointToObjectSpace(cast:GetPivot().Position).Z > 4)
	assert(cast:GetPivot().LookVector:Dot(cf.LookVector) < -0.9)
	for _, obj in figure:GetDescendants() do
		if obj:IsA("BasePart") then
			assert(obj.Anchored and not obj.CanCollide and not obj.CanQuery and not obj.CanTouch)
		else
			assert(obj:IsA("Model") or obj:IsA("Highlight"), obj.ClassName)
		end
	end
	key(keys.C)
	changed[panel].Visible:Fire()
	click("tab_chart")
	assert(button("Chart"):FindFirstChild("Stitch"))
	assert(containsText(button("Row_2"), string.format(story.album.seam, story.places.Hall, story.places.Pool)))
	waitFrame(3.3)
	assert(not figure.Parent and panel.Visible and #real:GetDescendants() == realCount)
	actions.UiBack("UiBack", r.Enum.UserInputState.Begin)
	changed[panel].Visible:Fire()
	update:Fire(event)
	assert(not game.Workspace:FindFirstChild("LooseThread"))
	player.Character = avatar
	real:Destroy()
	arrive("Field")
	key(keys.C)
	changed[panel].Visible:Fire()
	click("tab_chart")
end
for _, id in { "Hall", "Pool", "Park", "School", "Gallery", "Party", "Station", "Beach" } do
	assert(run:act("Print" .. id).changed)
end
album()
assert(button("Row_11"))
local plates = 0
for _, view in panel:GetDescendants() do
	if view:IsA("ViewportFrame") and view.Name == "Negative" then
		plates += 1
		local paper = assert(view:FindFirstChildOfClass("Model"))
		local name = "Hang" .. paper.Name
		assert(#paper:GetDescendants() < 40 and not paper:FindFirstChildWhichIsA("ProximityPrompt", true))
		assert(
			button(name).Parent == view.Parent
				and button(name).Position.Y.Offset > view.Position.Y.Offset + view.Size.Y.Offset
		)
	end
end
assert(plates == 8)
local function hang(id)
	click("Hang" .. id)
	task.wait(0.15)
	test.services.RunService.Heartbeat:Fire(0.15)
	return rooms.Field.model:FindFirstChild("Pinned")
end
local shot = assert(hang("Beach"))
assert(shot.Door and shot.Paper)
local portal = shot.Paper:FindFirstChildOfClass("ProximityPrompt")
assert(portal.ObjectText == story.places.Beach and last ~= "Negative")
portal.Triggered:Fire(player)
assert(last == "Negative" and number == "Beach")
local clock = assert(hang("Station"))
assert(not shot.Parent and clock.Clock)
assert(not hang("Station") and not clock.Parent)
local parked = assert(hang("Park"))
assert(parked:FindFirstChild("Flower"))
local path = parked.Paper:FindFirstChildOfClass("ProximityPrompt")
-- Si una visita cambia de sala entre pulsar y soltar, conservar el mismo botón.
local chosenButton = button("HangPark")
local map = button("Chart")
local prints = {}
for _, child in panel:GetDescendants() do
	if child:IsA("ViewportFrame") and child.Name == "Negative" then
		table.insert(prints, child)
	end
end
assert(#prints == 8)
local function company(names, n)
	update:Fire({ kind = "Company", data = { Park = names } })
	assert(chosenButton == button("HangPark") and map == button("Chart"))
	for _, printView in prints do
		assert(printView:IsDescendantOf(panel))
	end
	task.wait(0.15)
	test.services.RunService.Heartbeat:Fire(0.15)
	assert(parked.Parent == rooms.Field.model and path.Parent == parked.Paper)
	local total = 0
	for _, object in parked:GetDescendants() do
		if object.Name == "Visitor" then
			total += 1
		end
	end
	assert(n == total, total)
end
company({ "Test", "Ana", "Beto" }, 2)
assert(containsText(button("HangPark").Parent, "Ana, Beto"))
assert(containsText(button("Row_2"), "Ana, Beto") and not containsText(button("Row_2"), "Test"))
company({ "Ana" }, 1)
assert(not containsText(button("HangPark").Parent, "Beto"))
company({ "Luis" }, 1)
assert(containsText(button("HangPark").Parent, "Luis") and not containsText(button("Row_2"), "Ana"))
company({}, 0)
assert(not containsText(button("Row_2"), "Ana"))
album()
assert(button("HangPark").Text == req(shared.story.Vigil).wings.takeDown)
click("tab_photo")
assert(containsText(button("Row_1"), story.places.Park))
assert(button("Row_7"))
-- Quien entra tarde encuentra a los cinco aunque estén fuera del plano.
local family = button("Enter")
local function inBedroom(names, n)
	update:Fire({ kind = "Company", data = { Bedroom = names } })
	assert(button("Enter") == family and family.Text == story.familyDoor(n))
end
inBedroom({ "A", "B", "C", "D", "E" }, 5)
assert(story.welcome(run:album(), 5) == story.album.invite)
assert(story.welcome(run:album(), 0) == story.hint("Field", run:album()))
assert(family.Text:find("5", 1, true) and family.Size.Y.Offset > 44)
inBedroom({ "Test", "Ana" }, 1)
assert(family.Text:find(story.album.someone, 1, true))
inBedroom({ "Test" }, 0)
assert(family.Text == story.album.door and family.Size.Y.Offset == 44)
inBedroom({ "Ana", "Luis", "Alex", "Vera", "Ren" }, 5)
assert(button("Photo"):FindFirstChild("ExtraPrint") and containsText(button("Photo"), story.album.extra))

-- Recuperar las ocho notas de Sol, en orden, y la advertencia de la novena cosa.
local config = req(shared.Config)
for i, item in config.LOST_ITEMS do
	run.found[item.id] = true
	run.delivered[item.id] = 9 - i
	run.credits[item.id] = "jugador" .. i
end
run.count = 8
run.flags.Memory = true
assert(story.welcome(run:album(), 5) == story.album.invite)
assert(story.welcome(run:album(), 0) == story.album.complete)
album()
click("tab_chart")
assert(containsText(button("Row_2"), story.places.Bedroom .. " · Ana, Luis, Alex, Vera, Ren"))
assert(not containsText(button("Chart"), story.places.Bedroom))
update:Fire({ kind = "Company", data = { Field = { "Ren", "Test" } } })
assert(not containsText(button("Row_2"), story.places.Bedroom))
assert(containsText(button("Row_2"), story.places.Field .. " · Ren"))
assert(button("Chart"):FindFirstChild("Stitch"))
assert(not containsText(button("Row_2"), string.format(story.album.seam, story.places.Hall, story.places.Pool)))
click("tab_items")
assert(containsText(panel, "jugador8"))
local text = {}
for _, label in panel:GetDescendants() do
	if label:IsA("TextLabel") and label.TextWrapped and label.Parent.Name:match("^Row_") then
		assert(label.AutomaticSize == r.Enum.AutomaticSize.Y and label.Parent.AutomaticSize == r.Enum.AutomaticSize.Y)
		text[label.Parent.LayoutOrder] = label.Text
	end
end
for i = 1, 8 do
	assert(text[2 + i]:find(story.noteFor(i), 1, true), i)
end
assert(text[1] == story.lines.Count)
click("tab_memory")
local view = panel:FindFirstChildWhichIsA("ViewportFrame", true)
assert(view and not view.Bedroom:FindFirstChild("Lookout") and not view.Bedroom:FindFirstChild("Darkroom"))
assert((view.Camera.CFrame.Position - rooms.Bedroom.views.Bed.pose.Position).Magnitude < 0.001)
assert(view.Bedroom:FindFirstChildWhichIsA("BasePart", true).LocalTransparencyModifier == 0)
click("tab_audio")
local film = game.Lighting.DreamFilmColorCorrectionEffect
local glow = game.Lighting.DreamFilmBloomEffect
local lens = game.Lighting.DreamFilmDepthOfFieldEffect
local function checkLight(name, offset)
	local base = ({ Field = -0.50, Beach = -0.36, Pool = -0.28 })[name]
	local exposure = if base then base + (offset or 0) else -0.06
	assert(math.abs(lighting.ExposureCompensation - exposure) < 0.001, name)
	assert(math.abs(lighting.Brightness - (if name == "Field" then 1.65 else 1.1)) < 0.001, name)
	local templateEnabled = base == nil
	assert(bloom.Enabled == templateEnabled and rays.Enabled == templateEnabled)
	assert(custom.Enabled and not disabled.Enabled and lighting:FindFirstChildOfClass("Sky") == sky)
	if base then
		assert(sky.SunAngularSize == 11 and lighting.EnvironmentDiffuseScale <= 0.221)
		assert(film.Brightness <= 0 and glow.Intensity <= 0.056 and glow.Size == 14 and glow.Threshold > 1.8)
	else
		assert(sky.SunAngularSize == 21 and lighting.EnvironmentDiffuseScale == baseDiffuse)
		assert(glow.Size == 27 and math.abs(glow.Threshold - 1.34) < 0.001)
	end
end
local full = film.Saturation
local glint = game.Lighting.EnvironmentSpecularScale
assert(glint > baseSpecular)
assert(film.Enabled and glow.Enabled and lens.Enabled and gui.DreamFilm.Enabled)
assert(lens.NearIntensity == 0 and full > 0)
checkLight("Field")
local dayButton = button("Daylight")
assert(dayButton.Text == story.album.medium)
click("Daylight")
assert(button("Daylight") == dayButton and dayButton.Text == story.album.low)
checkLight("Field", -0.25)
click("Film")
assert(button("Film").Text == story.album.soft and film.Saturation == full / 2)
assert(math.abs(game.Lighting.EnvironmentSpecularScale - (baseSpecular + glint) / 2) < 0.001)
click("Film")
assert(button("Film").Text == story.album.tape and film.Saturation < 0 and not glow.Enabled)
assert(game.Lighting.EnvironmentSpecularScale == baseSpecular)
assert(math.abs(film.Contrast - 0.1) < 0.001 and math.abs(film.Saturation + 0.1) < 0.001)
assert(film.TintColor == r.Color3.fromRGB(255, 245, 235))
local scan = assert(gui.DreamFilm:FindFirstChild("Scanlines"))
assert(scan.Visible and #scan:GetChildren() <= 43 and not scan.Active and not scan.Interactable)
assert(lens.Enabled and lens.NearIntensity == 0 and not game.Lighting:FindFirstChild("VhsBlur"))
click("Film")
assert(not scan.Visible and game.Lighting.EnvironmentSpecularScale == baseSpecular)
assert(not film.Enabled and not glow.Enabled and not lens.Enabled and not gui.DreamFilm.Enabled)
assert(button("Film").Text == story.album.off)
checkLight("Field", -0.25)
click("Daylight")
assert(dayButton.Text == story.album.high and not film.Enabled)
checkLight("Field", 0.18)
click("Film")
assert(film.Enabled and film.Saturation == full and button("Film").Text == story.album.rich)
click("ToggleHints")
assert(button("ToggleHints").Text == story.album.disable)
for _, channel in { "music", "air", "effects" } do
	for _ = 1, 6 do
		click(channel .. "_down")
	end
	assert(button("Volume_" .. channel).Level.Text:find(" 0 %%"))
	click(channel .. "_up")
	assert(button("Volume_" .. channel).Level.Text:find(" 25 %%"))
end
click("ResetSound")
checkLight("Field", 0.18)
click("Daylight")
assert(dayButton.Text == story.album.medium)
checkLight("Field")
click("music_down")
assert(game.SoundService.DreamAmbience.Music.Volume == 0.75)
actions.UiBack("UiBack", r.Enum.UserInputState.Begin)
changed[panel].Visible:Fire()
assert(not panel.Visible and test.services.ProximityPromptService.Enabled)
key(keys.C)
click("Enter")
assert(last == "Photo")
changed[panel].Visible:Fire()

-- Una pared o una superficie a otra altura no autorizan la llegada.
local probes = 0
r.implementMethod("Workspace", "Raycast", function(_, start, direction, filter)
	assert(filter.FilterType == r.Enum.RaycastFilterType.Include and filter.RespectCanCollide)
	assert(direction.Y < 0 and filter.FilterDescendantsInstances[1] == rooms.Bedroom.model)
	probes += 1
	if probes == 1 then
		return nil
	end
	if probes == 2 then
		return { Position = start, Normal = r.Vector3.yAxis }
	end
	return {
		Position = start - r.Vector3.yAxis * 2.5,
		Normal = if probes == 3 then r.Vector3.xAxis else r.Vector3.yAxis,
	}
end)
update:Fire({ kind = "Fade", room = "Bedroom", ticket = 15, position = rooms.Bedroom.spawn.Position })
assert(last == "Ready" and number == 15 and probes == 4)
arrive("Bedroom")
-- La serie puede estar completa en el grupo sin que yo haya mirado la novena.
arrive("Field")
local houseModel = rooms.Field.model.House
local wall = houseModel.Beyond
local shapeBefore = wall.LocalTransparencyModifier
local frames = test.services.RunService.RenderStepped
local function render(count)
	for _ = 1, count do
		task.wait(0.15)
		frames:Fire(0.15)
	end
end
camera.ViewportSize = r.Vector2.new(360, 780)
update:Fire({ kind = "Finale", threshold = rooms.Field.threshold })
local tableOnly = game.Workspace.Afterimage
assert(not tableOnly:FindFirstChild("Sleeper") and tableOnly.Kept.Flower)
assert(wall.LocalTransparencyModifier == 1)
render(16)
assert(camera.FieldOfView > 80 and camera.FieldOfView < 100)
-- Cancelar el final por una reaparición debe quitar la copia y restituir la casa.
arrive("Field")
assert(not tableOnly.Parent and wall.LocalTransparencyModifier == shapeBefore)
assert(not gui.DreamCut:FindFirstChild("Credits"))
camera.ViewportSize = r.Vector2.new(1280, 720)
local tones = {}
for name, room in rooms do
	arrive(name)
	checkLight(name)
	assert(film.Enabled and not scan.Visible and lens.NearIntensity == 0)
	tones[name] = { tint = film.TintColor, saturation = film.Saturation, focus = lens.FocusDistance }
	assert((game.Workspace:FindFirstChild("Gardener") ~= nil) == (name == "Park"))
	assert((game.Workspace:FindFirstChild("Sentinel") ~= nil) == (name == "Field"))
	for id, other in rooms do
		local floor = other.model:FindFirstChildWhichIsA("BasePart", true)
		assert((floor.LocalTransparencyModifier == 1) == (id ~= name))
	end
	for id, view in room.views do
		local prior, fov = camera.Focus, camera.FieldOfView
		update:Fire({ kind = "View", id = id, pose = view.pose, focus = view.focus })
		assert(hp.WalkSpeed == 0)
		assert((camera.Focus.Position - view.focus).Magnitude < 0.001)
		assert((view.focus - camera.CFrame.Position).Unit:Dot(camera.CFrame.LookVector) > 0.999)
		if id == "Contact" or id:sub(1, 5) == "Print" then
			assert(camera.FieldOfView == 54)
		end
		key(keys.ButtonB)
		assert(camera.Focus == prior and camera.FieldOfView == fov)
		assert(hp.WalkSpeed == 16 and camera.CameraType == r.Enum.CameraType.Custom)
	end
end
-- Al viajar, Foto toma el color de la sala. El filtro elegido y la mezcla son personales.
assert(tones.Pool.tint == tones.Beach.tint and tones.Park.tint == tones.Station.tint)
assert(tones.Pool.tint ~= tones.Park.tint and tones.Field.tint ~= tones.Hall.tint)
assert(tones.Field.focus > tones.Hall.focus)
local function switchSetting(control, label)
	key(keys.C)
	changed[panel].Visible:Fire()
	click("tab_audio")
	click(control)
	assert(button(control).Text == label)
	actions.UiBack("UiBack", r.Enum.UserInputState.Begin)
	changed[panel].Visible:Fire()
end
switchSetting("Film", story.album.soft)
arrive("Pool")
assert(not rooms.Field.model:FindFirstChild("Pinned"))
assert(film.Saturation == tones.Pool.saturation / 2 and not scan.Visible)
switchSetting("Daylight", story.album.low)
checkLight("Pool", -0.25)
switchSetting("Film", story.album.tape)
checkLight("Pool", -0.25)
arrive("Park")
checkLight("Park")
assert(film.TintColor == r.Color3.fromRGB(255, 245, 235) and not glow.Enabled)
assert(gui.DreamFilm.Scanlines == scan and scan.Visible)
switchSetting("Film", story.album.off)
arrive("Field")
checkLight("Field", -0.25)
assert(not film.Enabled and not glow.Enabled and not lens.Enabled and not gui.DreamFilm.Enabled)
assert(game.Lighting.EnvironmentSpecularScale == baseSpecular)
switchSetting("Film", story.album.rich)
assert(film.TintColor == tones.Field.tint and not scan.Visible and glow.Enabled)
assert(game.SoundService.DreamAmbience.Music.Volume == 0.75)
-- La orientación de la casa no sustituye al letrero de una cámara local sin revelar.
run.flags.PrintBeach = nil
run.count = 7
album()
arrive("Beach")
checkLight("Beach", -0.25)
key(keys.C)
changed[panel].Visible:Fire()
assert(not button("Photo"):FindFirstChild("ExtraPrint"))
local marker = req(shared.story.Vigil).wings.Beach
assert(containsText(button("Row_1"), marker))
run.count = 8
album()
assert(containsText(button("Row_1"), marker))
run.flags.PrintBeach = true
album()
assert(not containsText(button("Row_1"), marker))
assert(not button("Photo"):FindFirstChild("ExtraPrint") and containsText(button("Row_7"), story.lines.Ninth))
actions.UiBack("UiBack", r.Enum.UserInputState.Begin)
changed[panel].Visible:Fire()
arrive("Field")
local house = rooms.Field.model.House
local shape = house.BehindGlass
local function silhouette(visible)
	for _, piece in shape:GetChildren() do
		assert(piece.Transparency == (if visible then 0 else 1))
	end
end
silhouette(true)
root.Position = rooms.Field.threshold * r.Vector3.new(0, 3, 4)
task.wait(0.18)
test.services.RunService.Heartbeat:Fire(0.18)
silhouette(false)
local door = house.ChapterDoor
local closedDoor, focus = door:GetPivot(), camera.Focus
assert(door.Quill and door.Flower and door.Lockset.Keyhole)
assert(door.Door.CanCollide)
for _, p in door:GetDescendants() do
	if p:IsA("BasePart") and p ~= door.Door then
		assert(not p.CanCollide, p.Name)
	end
end
update:Fire({ kind = "Finale", threshold = rooms.Field.threshold })
assert(camera.Focus ~= focus)
assert(film.Enabled and gui.DreamFilm.Enabled)
assert(game.SoundService.DreamEffects.World.Volume == 0 and root.LocalTransparencyModifier == 1)
local scene = game.Workspace.Afterimage
local self = scene.Sleeper
assert(scene.Kept.Flower and scene.Camera.IrisCamera.Orbit)
assert(self:GetAttribute("SleeperId") == player.UserId and self.Face.Color == mine.Face.Color)
assert(self.Face.LocalTransparencyModifier == 0 and mine.Face.LocalTransparencyModifier == 1)
for _, piece in scene:GetDescendants() do
	assert(not piece:IsA("ProximityPrompt"))
	if piece:IsA("BasePart") then
		assert(not piece.CanCollide and not piece.CanTouch and not piece.CanQuery)
	end
end
local eye = scene.Camera.IrisCamera
local pupil = eye.Iris.Pupil
render(6)
local small = pupil.Size.X
render(10)
assert(pupil.Size.X > small and camera.FieldOfView < 55)
assert(not gui.DreamCut.Credits.Visible and wall.LocalTransparencyModifier == 1)
render(14)
assert(not scene.Parent and wall.LocalTransparencyModifier == shapeBefore)
assert(mine.Parent == rooms.Bedroom.figures)
assert(gui.DreamCut.Credits.Visible)
assert(not film.Enabled and not gui.DreamFilm.Enabled and game.Lighting.EnvironmentSpecularScale == baseSpecular)
assert(math.abs(door:GetPivot().LookVector:Dot(closedDoor.LookVector)) < 0.15)
assert(rooms.Field.threshold:PointToObjectSpace(camera.CFrame.Position).Z < 0)
arrive("Field")
checkLight("Field", -0.25)
assert(door:GetPivot() == closedDoor and camera.Focus == focus)
assert(not gui.DreamCut:FindFirstChild("Credits"))
assert(film.Enabled and gui.DreamFilm.Enabled)
assert(camera.FieldOfView == 75 and root.LocalTransparencyModifier == 0)
assert(game.SoundService.DreamEffects.World.Volume == 1 and game.SoundService.DreamAmbience.Music.Volume == 0.75)
print("Álbum, ocho negativos, notas, filtros, mando, dos encuadres personales y regreso desde los créditos.")
