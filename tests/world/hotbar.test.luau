-- Herramientas de los dos modos con la barra real y los controles de Roblox simulados.
local r = require("@lune/roblox")
local rt = require("../support/ui-runtime")("game")
local player, world = rt.player, rt.game.Workspace
local input = rt.test.services.UserInputService
local keys, state = r.Enum.KeyCode, r.Enum.UserInputState
local config = rt.req(rt.game.ReplicatedStorage.Game.Config)
local bag = r.Instance.new("Backpack")
bag.Parent = player
local character = r.Instance.new("Model")
character.Parent = world
local humanoid = r.Instance.new("Humanoid")
humanoid.Health = 100
humanoid.Parent = character
player.Character = character
rt.events("Tool", { "Activated" })
r.implementMethod("Model", "GetBoundingBox", function() return r.CFrame.identity, r.Vector3.one end)
local tools, uses = {}, {}
for i, name in config.toolOrder("hard") do
	local tool = r.Instance.new("Tool")
	tool.Name = name
	if i > 1 then tool:SetAttribute("Consumable", name) end
	tool.Parent = bag
	tools[i] = tool
end
local function transfer(tool, parent)
	local previous = tool.Parent
	tool.Parent = parent
	if previous then previous.ChildRemoved:Fire(tool) end
	if parent then parent.ChildAdded:Fire(tool) end
end
local function putAway()
	local tool = character:FindFirstChildOfClass("Tool")
	if tool then transfer(tool, bag) end
end
r.implementMethod("Humanoid", "EquipTool", function(_, tool)
	putAway()
	transfer(tool, character)
end)
r.implementMethod("Humanoid", "UnequipTools", putAway)
r.implementMethod("Tool", "Activate", function(tool)
	table.insert(uses, tool)
	tool.Activated:Fire()
end)
local thrown
r.implementMethod("RemoteEvent", "FireServer", function(remote, what, x, y, z)
	assert(remote.Name == "UseTool" and what == "Bengala")
	thrown = (thrown or 0) + 1
end)
world:SetAttribute("Mode", "hard")
rt.device:use("touch")
rt.viewport(320, 568)
rt.req(rt.scripts.Game.hard.ToolInput).startToolInput()
local kit = rt.req(rt.scripts.Game.hud.hotbar.PlayerTools)
local originalEquipped, checks = kit.isEquipped, 0
kit.isEquipped = function(kind)
	checks += 1
	return originalEquipped(kind)
end
rt.req(rt.scripts.Game.hud.Hotbar).startHotbar()
local gui = rt.gui.Hotbar
local function find(name) return gui:FindFirstChild(name, true) end
local function selectSlot(index)
	local slot = assert(find("Slot" .. index))
	slot:FindFirstChildWhichIsA("TextButton", true).Activated:Fire()
end
local use = find("Use")
assert(use.Visible and use.Text == "Cavar" and tools[1].Parent == character)
selectSlot(7)
assert(use.Text == "Bengala", "Se muestra " .. use.Text .. " con una bengala equipada")
-- La retirada tardía de otra herramienta no debe desconectar la bengala actual.
character.ChildRemoved:Fire(tools[2])
use.Activated:Fire()
assert(thrown == 1 and uses[1] == tools[7])
local bar, strip, slots = find("Tools"), find("Strip"), find("Slots")
local function inView(index)
	local left = strip.CanvasPosition.X
	local scale = slots.UIScale.Scale
	local x = ((index - 1) * 76 + 9) * scale
	assert(x >= left - 0.1 and x + 66 * scale <= left + bar.Size.X.Offset + 0.1)
end
for _, area in { {320, 568}, {375, 660}, {568, 320}, {812, 375}, {1024, 768}, {1920, 1080} } do
	rt.viewport(area[1], area[2])
	assert(bar.Size.X.Offset <= area[1] - 190)
	assert(find("Slot1").Size.X.Offset * slots.UIScale.Scale > 47.9)
	assert(use.Size.X.Offset >= 48)
	inView(7)
end
rt.viewport(320, 568)
assert(strip.ScrollingEnabled and strip.ScrollBarThickness > 0)
for i, label in { "Cavar", "Vela", "Curar", "Radio", "Lata", "Piedra", "Bengala", "Cepo" } do
	selectSlot(i)
	assert(use.Text == label, label)
	inView(i)
end
local ui = rt.req(rt.common.ui)
local panel = ui.panel(ui.screenGui("Compras"), "Tienda")
rt.show(panel.frame, true)
rt.actions.HotbarKeys("", state.Begin, { KeyCode = keys.One })
use.Activated:Fire()
selectSlot(2)
assert(#uses == 1 and tools[8].Parent == character)
rt.show(panel.frame, false)
rt.device:use("gamepad")
assert(not use.Visible)
putAway()
rt.actions.HotbarCycle("", state.Begin, { KeyCode = keys.ButtonL1 })
assert(tools[8].Parent == character)
rt.actions.HotbarCycle("", state.Begin, { KeyCode = keys.ButtonR1 })
assert(tools[1].Parent == character)
inView(1)
-- La búsqueda de la herramienta equipada sucede al cambiarla, nunca durante el giro de su modelo.
local step = rt.test.services.RunService.RenderStepped
local before = checks
for _ = 1, 180 do step:Fire(1 / 60) end
assert(checks == before, "Consultas de herramienta en reposo: " .. (checks - before))
local model = find("Slot1"):FindFirstChildWhichIsA("Model", true)
local pose = model:GetPivot()
rt.test.services.GuiService.ReducedMotionEnabled = true
step:Fire(1 / 30)
assert(model:GetPivot() == pose)
-- Soltar y volver a pulsar RT antes de la siguiente palada no crea dos bucles.
local oldWait, oldSpawn, pending = rt.task.wait, rt.task.spawn, {}
rt.task.wait = coroutine.yield
rt.task.spawn = function(fn)
	local thread = coroutine.create(fn)
	assert(coroutine.resume(thread))
	table.insert(pending, thread)
end
rt.actions.HotbarUse("", state.Begin)
rt.actions.HotbarUse("", state.End)
rt.actions.HotbarUse("", state.Begin)
assert(#uses == 3)
assert(coroutine.resume(pending[1]) and #uses == 3)
assert(coroutine.resume(pending[2]) and #uses == 4)
input.WindowFocusReleased:Fire()
assert(coroutine.resume(pending[2]) and #uses == 4)
rt.task.wait, rt.task.spawn = oldWait, oldSpawn
-- Con el juego normal solo se construyen las tres ranuras originales.
world:SetAttribute("Mode", "normal")
rt.viewport(1280, 720)
rt.req(rt.scripts.Game.hud.Hotbar).startHotbar()
local found = false
for _, second in rt.gui:GetChildren() do
	if second.Name == "Hotbar" and second ~= gui then
		found = second:FindFirstChild("Slot3", true) and not second:FindFirstChild("Slot4", true)
		assert(not second:FindFirstChild("Strip", true).ScrollingEnabled)
	end
end
assert(found)
print("Tres y ocho herramientas, seis tamaños, selección táctil, mando, repetición y 180 cuadros en reposo.")
