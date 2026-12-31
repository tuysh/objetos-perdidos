-- El selector que recibe el jugador. Lune simula mando, distribución y cambios de propiedades.
local r = require("@lune/roblox")
local rt = require("../support/chapter-runtime")("lobby")
local test, game, req = rt.test, rt.game, rt.req
local scripts = game.StarterPlayer.StarterPlayerScripts
local common = scripts.Common
local player = r.Instance.new("Player")
player.Parent = game:GetService("Players")
local gui = r.Instance.new("PlayerGui")
gui.Parent = player
game.Players.LocalPlayer = player
local camera = r.Instance.new("Camera")
camera.Parent = game.Workspace
camera.ViewportSize = r.Vector2.new(1280, 720)
game.Workspace.CurrentCamera = camera
local keys = r.Enum.KeyCode
local actions = {}
test.services.GuiService = { GetPropertyChangedSignal = rt.signal }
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
rt.events("UserInputService", { "InputBegan", "InputEnded", "InputChanged" })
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
local sent
r.implementMethod("RemoteEvent", "FireServer", function(event, mode, mods)
	assert(event.Name == "Depart" and not sent)
	sent = { mode = mode, mods = mods }
end)
req(scripts.Lobby.Morning).startMorning()
assert(game.Workspace.Morning.Vapor.BillboardGui)
req(scripts.Lobby.TicketUi).startTicketUi()
local net = game.ReplicatedStorage.Remotes
local panel = gui.Ticket.Panel
local story = req(game.ReplicatedStorage.Lobby.Story).Story
local function find(name)
	return panel:FindFirstChild(name, true)
end
local function click(name)
	assert(find(name), name).Activated:Fire()
end
local function open()
	assert(not panel.Visible)
	net.OpenTicket.OnClientEvent:Fire()
	assert(panel.Visible)
	changed[panel].Visible:Fire()
	assert(test.services.GuiService.SelectedObject == find("Play"))
	assert(not game:GetService("ProximityPromptService").Enabled)
end
local function press(action, key)
	actions[action](action, r.Enum.UserInputState.Begin, { KeyCode = key })
end
open()
assert(find("Play").Text == story.play and find("Destination").Heading.Text == story.modes.dream.title)
assert(find("Destination").Route.Text == story.route)
assert(not find("mod_SinEco"))
press("UiBack", keys.ButtonB)
changed[panel].Visible:Fire()
assert(not panel.Visible and not sent and game:GetService("ProximityPromptService").Enabled)
open()
click("Play")
changed[panel].Visible:Fire()
assert(sent.mode == "dream" and #sent.mods == 0 and not panel.Visible)
sent = nil
camera.ViewportSize = r.Vector2.new(375, 690)
open()
press("UiTabs", keys.ButtonR1)
assert(not find("mod_SinEco"))
game.ReplicatedStorage.CollectionRemotes.Snapshot.OnClientEvent:Fire({ achievements = { eco_hueco = true } })
click("mod_SinEco")
assert(find("mod_SinEco").Text == story.modsRemove)
press("UiTabs", keys.ButtonR1)
assert(find("mod_SinLampara") and find("mod_SinEco").Text == story.modsRemove)
click("mod_SinLampara")
press("UiTabs", keys.ButtonL1)
assert(not find("mod_SinLampara") and find("mod_SinEco").Text == story.modsRemove)
click("tab_dream")
assert(not find("mod_SinLampara"))
click("tab_hard")
assert(find("mod_SinLampara").Text == story.modsTake)
click("mod_SinEco")
click("Play")
assert(sent.mode == "hard" and #sent.mods == 1 and sent.mods[1] == "SinEco")
print("Billete individual, capítulo inicial, mando, cierre, pestañas y modificadores.")
