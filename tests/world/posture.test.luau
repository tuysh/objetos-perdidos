-- Entradas equivalentes de supervivencia difícil. Se observan los mensajes enviados al servidor.
local r = require("@lune/roblox")
local serde = require("@lune/serde")
local rt = require("../support/ui-runtime")("game")
local world, player = rt.game.Workspace, rt.player
local input = rt.test.services.UserInputService
local states, key = r.Enum.UserInputState, r.Enum.KeyCode
local actor = r.Instance.new("Model")
actor.Parent = world
local humanoid = r.Instance.new("Humanoid")
humanoid.Health, humanoid.Parent = 100, actor
player.Character = actor
world:SetAttribute("Mode", "hard")
world:SetAttribute("HardMods", "[]")
world:SetAttribute("Phase", "Day")
local sent = {}
r.implementMethod("RemoteEvent", "FireServer", function(event, ...)
	table.insert(sent, { name = event.Name, ... })
end)
r.implementMethod("HttpService", "JSONDecode", function(_, text) return serde.decode("json", text) end)
local lastPoint
r.implementMethod("Camera", "ViewportPointToRay", function(_, x, y)
	lastPoint = r.Vector2.new(x, y)
	return { Origin = r.Vector3.zero, Direction = r.Vector3.new(0, 0, -1) }
end)
r.implementMethod("Workspace", "Raycast", function() return { Position = r.Vector3.new(10, 3, 5) } end)
r.implementMethod("UserInputService", "GetMouseLocation", function() return r.Vector2.new(20, 45) end)
local hard = rt.scripts.Game.hard
local ui = rt.req(rt.common.ui)
rt.device:use("keyboard")
rt.req(hard.PostureInput).startPostureInput()
rt.req(hard.BarkInput).startBarkInput()
local function action(name, phase, code)
	rt.actions[name](name, phase, { KeyCode = code })
end
local function posture(crouch, run)
	local packet = sent[#sent]
	assert(packet.name == "Posture" and packet[1] == crouch and packet[2] == run)
end
action("HardSprint", states.Begin, key.LeftShift)
posture(false, true)
input.WindowFocusReleased:Fire()
assert(#sent == 2, "La carrera no termina cuando la ventana pierde el foco")
posture(false, false)
action("HardSprint", states.Begin, key.LeftShift)
action("HardSprint", states.Cancel, key.LeftShift)
posture(false, false)
rt.device:use("gamepad")
action("HardSprint", states.Begin, key.ButtonL3)
action("HardSprint", states.End, key.ButtonL3)
posture(false, true)
action("HardSprint", states.Begin, key.ButtonL3)
posture(false, false)
rt.device:use("touch")
local controls = rt.gui.HardTouch
local footer = ui.screenGui("Footer")
local detector = rt.req(rt.scripts.Game.hud.cards.DetectorBar).DetectorBar.new(footer)
detector:setReading({ intensity = 1 })
assert(controls.Enabled and not controls.Lamp.Visible and not controls.Bark.Visible)
rt.test.services.GuiService.ReducedMotionEnabled = true
local before = #rt.tweens
controls.Crouch.Activated:Fire()
posture(true, false)
assert(humanoid.CameraOffset.Y < 0 and #rt.tweens == before)
controls.Sprint.Activated:Fire()
posture(false, true)
assert(humanoid.CameraOffset == r.Vector3.zero)
controls.Sprint.Activated:Fire()
posture(false, false)
rt.attribute(player, "Lv_Lamp", 1)
assert(controls.Lamp.Visible)
controls.Lamp.Activated:Fire()
assert(sent[#sent].name == "ToggleLamp")
rt.attribute(player, "LampOn", false)
assert(controls.Lamp.Text == "Dar luz")
rt.attribute(player, "LampBlackout", true)
assert(not controls.Lamp.Visible)
rt.attribute(player, "LampBlackout", false)
rt.attribute(world, "Phase", "Night")
assert(not controls.Bark.Visible)
rt.attribute(player, "EcoReady", true)
assert(controls.Bark.Visible)
rt.attribute(world, "HardMods", '["SinEco","SinLampara"]')
assert(not controls.Bark.Visible and not controls.Lamp.Visible)
rt.attribute(world, "HardMods", '[]')
assert(controls.Bark.Visible and controls.Lamp.Visible)
-- El joystick y el salto siguen libres y las cuatro acciones se pueden pulsar por separado.
for _, size in { {320, 568}, {375, 812}, {568, 320}, {812, 375}, {1024, 768}, {1440, 900} } do
	local w, h = size[1], size[2]
	rt.viewport(w, h)
	local boxes = {}
	for _, button in { controls.Crouch, controls.Sprint, controls.Lamp, controls.Bark } do
		local width, height = button.Size.X.Offset, button.Size.Y.Offset
		local x, y = w / 2 + button.Position.X.Offset - width / 2, -button.Position.Y.Offset
		assert(x >= 95 and x + width <= w - 95 and y >= 63 and y + height < h)
		assert(height >= 46 and width >= 56)
		assert(y + height < -footer.Detector.Position.Y.Offset)
		for _, b in boxes do
			assert(x + width < b[1] or x > b[2] or y + height < b[3] or y > b[4])
		end
		table.insert(boxes, { x, x + width, y, y + height })
	end
end
local function touch()
	local finger = r.Instance.new("InputObject")
	finger.UserInputType, finger.UserInputState, finger.KeyCode = r.Enum.UserInputType.Touch, states.Begin, key.E
	controls.Bark.InputBegan:Fire(finger)
	return finger
end
local count = #sent
local short = touch()
rt.task.wait(0.2)
input.InputEnded:Fire(short)
assert(#sent == count)
local finger = touch()
rt.task.wait(0.6)
input.InputEnded:Fire(touch())
assert(#sent == count)
input.InputEnded:Fire(finger)
input.InputEnded:Fire(finger)
local packet = sent[#sent]
assert(#sent == count + 1 and packet.name == "EcoBark")
assert(packet[1] == 10 and packet[2] == 3 and packet[3] == 5)
assert(lastPoint == rt.camera.ViewportSize / 2)
count = #sent
local frame = ui.panel(ui.screenGui("Menu"), "Mapa").frame
for _, interrupt in {
	function() input.WindowFocusReleased:Fire() end,
	function()
		rt.show(frame, true)
		assert(not controls.Enabled)
		rt.show(frame, false)
		assert(controls.Enabled)
	end,
	function()
		rt.attribute(world, "Phase", "Day")
		rt.attribute(world, "Phase", "Night")
	end,
	function()
		rt.attribute(player, "EcoReady", false)
		assert(not controls.Bark.Visible)
		rt.attribute(player, "EcoReady", true)
	end,
	function() rt.device:use("keyboard") end,
} do
	local active = touch()
	rt.task.wait(0.7)
	interrupt()
	input.InputEnded:Fire(active)
	assert(#sent == count, "Se mandó el ladrido al interrumpir la acción")
end
assert(not controls.Enabled)
local function bark(code)
	action("EcoBarkHold", states.Begin, code)
	rt.task.wait(0.6)
	action("EcoBarkHold", states.End, code)
end
bark(key.R)
assert(#sent == count + 1 and lastPoint == r.Vector2.new(20, 45))
action("HardSprint", states.Begin, key.LeftShift)
rt.device:use("gamepad")
posture(false, false)
bark(key.ButtonY)
assert(sent[#sent].name == "EcoBark" and lastPoint == rt.camera.ViewportSize / 2)

count = #sent
action("EcoBarkHold", states.Begin, key.ButtonY)
rt.task.wait(0.7)
rt.device:use("touch")
action("EcoBarkHold", states.End, key.ButtonY)
assert(#sent == count)
local cancelled = touch()
rt.task.wait(0.7)
cancelled.UserInputState = states.Cancel
rt.changed[cancelled].UserInputState:Fire()
input.InputEnded:Fire(cancelled)
assert(#sent == count)
