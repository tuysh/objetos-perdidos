-- La interfaz de supervivencia comparte el área útil entre cuatro capas independientes.
local r = require("@lune/roblox")
local serde = require("@lune/serde")
local rt = require("../support/ui-runtime")("game")
local ui, root, req = rt.req(rt.common.ui), rt.scripts.Game, rt.req
local world = rt.game.Workspace
world:SetAttribute("Mode", "hard")
world:SetAttribute("Phase", "Night")
world:SetAttribute("HardMods", "[]")
world:SetAttribute("LampState", "stable")
rt.game:GetService("Lighting").ClockTime = 21.5
local decodes = 0
r.implementMethod("HttpService", "JSONDecode", function(_, text)
	if text:find("carried") then decodes += 1 end
	return serde.decode("json", text)
end)
r.implementMethod("RemoteEvent", "FireServer", function() end)
r.implementMethod("Model", "GetBoundingBox", function() return r.CFrame.identity, r.Vector3.one end)
req(root.hud.Hotbar).startHotbar()
local cards = root.hud.cards
local layout = req(root.hud.SurvivalLayout)
local hud = ui.screenGui("Hud")
local clock = req(cards.PhaseCard).PhaseCard.new(hud)
local stats = req(cards.StatsCard).StatsCard.new(hud)
local vitals = req(cards.VitalsCard).VitalsCard.new(hud)
local map = req(root.menus.map.Minimap).Minimap.new(ui.screenGui("Minimap"), function() end)
req(rt.common.CollectionUi).collectionUi:start(layout.collectionPosition)
req(root.hard.GhostFx).startGhostFx()
req(root.hard.HardHud).startHardHud()
rt.player:SetAttribute("Money", 120)
rt.player:SetAttribute("BagCount", 3)
rt.player:SetAttribute("BagCap", 9)
rt.player:SetAttribute("BagValue", 225)
rt.player:SetAttribute("GrietasMax", 3)
world:SetAttribute("NightModText", "Noche ciega")
clock:refresh()
rt.attribute(rt.player, "Carried", '["carried"]')
assert(decodes == 1 and stats.carrying.Visible)
for i = 1, 90 do rt.attribute(rt.player, "Money", i) end
assert(decodes == 1 and stats.money.Text == "90")
rt.attribute(rt.player, "Carried", "[]")
assert(not stats.carrying.Visible)
rt.attribute(world, "HardPhase", 2)
assert(stats.record.Visible and not stats.solLabel.Visible)
rt.attribute(world, "HardPhase", 1)
assert(not stats.record.Visible and stats.solLabel.Visible)
vitals:refresh()
local book = rt.gui.CollectionUi.OpenCollection
local ghost = rt.gui.HardGhost.GhostSetting
local lamp = rt.gui.HardHud.Lamp
local function test(width, height, hard, mode)
	rt.viewport(width, height)
	local boxes = {}
	local function box(name, x, y, w, h)
		assert(x >= -1 and x + w <= width + 1 and y >= 0 and y + h <= height + 1, name .. " fuera de pantalla")
		for _, old in boxes do
			assert(x >= old[3] or x + w <= old[1] or y >= old[4] or y + h <= old[2],
				name .. " sobre " .. old[5] .. " en " .. width .. " x " .. height .. " " .. mode)
		end
		table.insert(boxes, { x, y, x + w, y + h, name })
	end
	local function measure(obj, w, h)
		local fit = obj:FindFirstChild("Fit")
		local scale = if fit then fit.Scale else 1
		local size, pos, anchor = obj.Size, obj.Position, obj.AnchorPoint
		local finalW, finalH = size.X.Offset * scale, size.Y.Offset * scale
		local left = width * pos.X.Scale + pos.X.Offset - finalW * anchor.X
		local top = height * pos.Y.Scale + pos.Y.Offset - finalH * anchor.Y
		box(obj.Name, left - (w or 0) * scale / 2, top, finalW + (w or 0) * scale, h and h * scale or finalH)
		return finalW, finalH
	end
	measure(hud.Clock, 20, 92)
	measure(hud.Stats)
	measure(hud.Vitals)
	local d = measure(map.frame)
	local bw, bh = measure(book)
	if hard then
		measure(lamp)
		measure(ghost)
	end
	assert(d >= 45 and (book.Text == "") == book.Icon.Visible)
	if mode == "touch" then
		assert(bw >= 46 and bh >= 46)
		measure(rt.gui.Hotbar.Use)
	end
end
for _, gameMode in { "hard", "normal" } do
	world:SetAttribute("Mode", gameMode)
	for _, mode in { "touch", "keyboard", "gamepad" } do
		rt.device:use(mode)
		for _, size in {
			{ 280, 480 }, { 280, 520 }, { 320, 568 }, { 360, 640 }, { 390, 844 }, { 460, 754 },
			{ 480, 260 }, { 500, 310 }, { 560, 410 }, { 568, 276 }, { 568, 320 }, { 640, 360 }, { 768, 320 },
			{ 844, 390 }, { 1024, 768 }, { 1280, 720 }, { 1920, 1080 },
		} do
			test(size[1], size[2], gameMode == "hard", mode)
		end
	end
end
rt.device.tv = true
world:SetAttribute("Mode", "hard")
test(1280, 720, true, "gamepad")
test(1920, 1080, true, "gamepad")
print("Reloj, condiciones, lámpara, vida, inventario, mapa, fantasma y colección en 104 combinaciones.")

local toasts = req(cards.Toasts).Toasts.new(hud)
local detector = req(cards.DetectorBar).DetectorBar.new(hud)
detector:setReading({ intensity = 3 })
assert(hud.Detector.Visible and detector.fill.Size.X.Scale == 1)
detector:setReading({ intensity = 0/0 })
assert(not hud.Detector.Visible)
rt.test.services.GuiService.ReducedMotionEnabled = true
local baseline = #rt.tweens
for i = 1, 32 do toasts:show("Papel " .. i) end
assert(#hud.Toasts:GetChildren() == 6)
rt.viewport(568, 276)
assert(#hud.Toasts:GetChildren() < 6)
rt.task.wait(5)
assert(#hud.Toasts:GetChildren() == 2 and #rt.tweens == baseline)
rt.test.services.GuiService.ReducedMotionEnabled = false
for i = 1, 24 do toasts:show("Aviso " .. i) end
rt.task.wait(5)
assert(#hud.Toasts:GetChildren() == 2)
