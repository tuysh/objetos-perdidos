-- El panel superior conserva el mando aun cuando los datos de los de abajo cambian.
local r = require("@lune/roblox")
local rt = require("../support/ui-runtime")()
local ui = rt.req(rt.common.ui)
local services = rt.test.services
local gui, input = services.GuiService, services.UserInputService
local render = services.RunService.RenderStepped
local key, state = r.Enum.KeyCode, r.Enum.UserInputState

-- Contar consultas reales en el callback del juego, sin medir la velocidad del equipo.
local scans, signal = 0, rt.signal()
local instrument = {
	Parent = rt.gui, Visible = true, Destroying = rt.signal(),
	GetPropertyChangedSignal = function() return signal end,
	FindFirstChild = function() return nil end,
	GetDescendants = function() scans += 1 return {} end,
}
ui.registerModal(instrument, { silent = true, selectFirst = false })
for _ = 1, 180 do render:Fire(1 / 60) end
assert(scans == 0, "Se recorrió el árbol sin entrada en " .. scans .. " cuadros")
rt.actions.UiScroll("UiScroll", state.Change, { Position = r.Vector3.new(0, -1, 0) })
render:Fire(.1)
assert(scans > 0)
instrument.Visible = false
signal:Fire()

local function sheet(name)
	local panel = ui.panel(ui.screenGui(name), name)
	panel.body.AbsoluteSize = r.Vector2.new(360, 200)
	panel.body.AbsoluteWindowSize = panel.body.AbsoluteSize
	panel.body.AbsoluteCanvasSize = r.Vector2.new(360, 820)
	panel.body.AbsolutePosition = r.Vector2.new(0, 80)
	panel.body.CanvasPosition = r.Vector2.zero
	return panel
end
local function entry(parent, order, name)
	local b = ui.button(name, { Name = name, LayoutOrder = order }, parent, function() end)
	b.AbsolutePosition = r.Vector2.new(0, 80 + 64 * (order - 1))
	b.AbsoluteSize = r.Vector2.new(240, 44)
	return b
end
local book = sheet("Libro")
local one = entry(book.body, 1, "Uno")
local two = entry(book.body, 2, "Dos")
local three = entry(book.body, 3, "Tres")
local hidden = ui.make("Frame", { Visible = false }, book.frame)
local other = ui.make("ScrollingFrame", { Selectable = false }, hidden)
other.AbsoluteSize = r.Vector2.new(800, 500)
entry(other, 1, "Oculto")
rt.show(book.frame, true)
assert(gui.SelectedObject == one)
assert(one.NextSelectionDown == two and two.NextSelectionDown == three)
gui.SelectedObject = two
local top = sheet("Aviso")
local ok = entry(top.body, 1, "Aceptar")
rt.show(top.frame, true)
assert(gui.SelectedObject == ok)
ui.selectFirstButton(book.frame)
assert(gui.SelectedObject == ok)
ui.rebuildKeepingSelection(book.frame, function()
	two:Destroy()
	two = entry(book.body, 2, "Dos")
end)
assert(gui.SelectedObject == ok)
rt.show(top.frame, false)
assert(gui.SelectedObject == two)
assert(one.NextSelectionDown == two and two.NextSelectionUp == one)
rt.device:use("touch")
assert(not gui.SelectedObject)
rt.device:use("gamepad")
assert(gui.SelectedObject == one)

-- La cruceta navega las filas. El stick derecho baja en ambos tipos de lista.
local down = { KeyCode = key.DPadDown }
input.InputBegan:Fire(down)
render:Fire(.1)
assert(book.body.CanvasPosition.Y == 0)
input.InputEnded:Fire(down)
local function right(value)
	rt.actions.UiScroll("UiScroll", state.Change, { Position = r.Vector3.new(0, value, 0) })
	render:Fire(.1)
end
right(-1)
assert(book.body.CanvasPosition.Y == 90)
input.WindowFocusReleased:Fire()
render:Fire(.1)
assert(book.body.CanvasPosition.Y == 90)
rt.show(book.frame, false)
rt.show(top.frame, true)
input.InputBegan:Fire(down)
render:Fire(.1)
assert(top.body.CanvasPosition.Y > 0)
rt.show(top.frame, false)
rt.show(top.frame, true)
local rest = top.body.CanvasPosition.Y
render:Fire(.1)
assert(top.body.CanvasPosition.Y == rest)
rt.show(top.frame, false)
assert(not ui.isModalOpen() and gui.SelectedObject == nil and not rt.actions.UiBack)

-- Un callback aplazado de una ventana anterior no puede tomar el foco de la recién abierta.
local queue = {}
rt.task.defer = function(callback, ...)
	local args = table.pack(...)
	table.insert(queue, function() callback(table.unpack(args, 1, args.n)) end)
end
rt.show(book.frame, true)
rt.show(top.frame, true)
queue[2]()
queue[1]()
assert(gui.SelectedObject == ok)
rt.show(top.frame, false)
rt.show(book.frame, false)
queue[3]()
assert(not gui.SelectedObject)
print("Mando, ventanas superpuestas, selección al reconstruir, desplazamiento y 180 cuadros en reposo.")
