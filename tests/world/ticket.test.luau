-- El selector que recibe el jugador. Lune simula mando, distribución y cambios de propiedades.
local r = require("@lune/roblox")
local rt = require("../support/ui-runtime")("lobby")
local test, game, req = rt.test, rt.game, rt.req
local scripts, common, gui, camera = rt.scripts, rt.common, rt.gui, rt.camera
local actions, changed, keys = rt.actions, rt.changed, r.Enum.KeyCode
-- Asignar los valores de solo lectura que calcularía el motor al distribuir los controles.
local ui = req(common.ui)
local rebuild = ui.rebuildKeepingSelection
ui.rebuildKeepingSelection = function(frame, build)
	rebuild(frame, function()
		-- Roblox quita el foco al destruir la selección anterior.
		local selected = test.services.GuiService.SelectedObject
		if selected and selected:IsDescendantOf(frame) then
			test.services.GuiService.SelectedObject = nil
		end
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
local play = find("Play")
assert(not play:FindFirstAncestorWhichIsA("ScrollingFrame"), "El botón para salir se pierde al bajar")
assert(find("Destination").Clock.Text == story.clock)
assert(play.NextSelectionUp == find("tab_dream") and find("tab_hard").NextSelectionDown == play)
assert(not find("Multiplier").Visible)
local function height(h)
	panel.Body.AbsoluteSize = r.Vector2.new(400, h * panel.Fit.Scale)
	changed[panel.Body].AbsoluteSize:Fire()
	local face = find("Destination")
	assert(face.Size.Y.Offset >= 68 and face.Size.Y.Offset + find("Tabs").Size.Y.Offset + 20 <= h + 1)
end
height(140)
height(212)
assert(not find("mod_SinEco"))
press("UiBack", keys.ButtonB)
changed[panel].Visible:Fire()
assert(not panel.Visible and not sent and game:GetService("ProximityPromptService").Enabled)
open()
click("Play")
play.Activated:Fire()
changed[panel].Visible:Fire()
assert(sent.mode == "dream" and #sent.mods == 0 and not panel.Visible)
sent = nil
camera.ViewportSize = r.Vector2.new(375, 690)
open()
press("UiTabs", keys.ButtonR1)
assert(not find("mod_SinEco"))
assert(find("Multiplier").Visible and find("Multiplier").Text == story.modsMult(1))
assert(play.NextSelectionUp and play.NextSelectionUp.NextSelectionDown == play)
game.ReplicatedStorage.CollectionRemotes.Snapshot.OnClientEvent:Fire({ achievements = { eco_hueco = true } })
local eco = find("mod_SinEco")
local face = find("Destination")
test.services.GuiService.SelectedObject = eco
panel.Body.CanvasPosition = r.Vector2.new(0, 100)
click("mod_SinEco")
assert(eco == find("mod_SinEco") and face == find("Destination") and panel.Body.CanvasPosition.Y == 100)
assert(find("mod_SinEco").Text == story.modsRemove)
assert(test.services.GuiService.SelectedObject == find("mod_SinEco"))
assert(find("Multiplier").Text == story.modsMult(1.3) and find("Play") == play)
press("UiTabs", keys.ButtonR1)
assert(find("mod_SinLampara") and find("mod_SinEco").Text == story.modsRemove)
click("mod_SinLampara")
assert(find("Multiplier").Text == story.modsMult(1.3 * 1.5))
for _, width in { 294, 375, 520 } do
	local buttonEnd = play.Position.X.Scale * width + play.Position.X.Offset
		+ 1.05 * (play.Size.X.Scale * width + play.Size.X.Offset) / 2
	local score = find("Multiplier")
	local scoreStart = width + score.Position.X.Offset - (score.Size.X.Scale * width + score.Size.X.Offset)
	assert(buttonEnd + 5 < scoreStart)
end
assert(play.NextSelectionUp == find("mod_SinRespiros") and play.NextSelectionUp.NextSelectionDown == play)
press("UiTabs", keys.ButtonL1)
assert(not find("mod_SinLampara") and find("mod_SinEco").Text == story.modsRemove)
assert(find("Multiplier").Text == story.modsMult(1.3))
click("tab_dream")
assert(not find("mod_SinLampara") and not find("Multiplier").Visible)
click("tab_hard")
assert(find("mod_SinLampara").Text == story.modsTake)
click("mod_SinEco")
click("Play")
assert(sent.mode == "hard" and #sent.mods == 1 and sent.mods[1] == "SinEco")
print("Billete individual, capítulo inicial, mando, cierre, pestañas y modificadores.")
