-- La hoja del mapa mantiene un tablero cuadrado y una leyenda accesible incluso en vertical.
local r = require("@lune/roblox")
local rt = require("../support/ui-runtime")("game")
local game, req = rt.game, rt.req
local folder = rt.scripts.Game.menus.map
local ui = req(rt.common.ui)
game.Workspace:SetAttribute("GroundSeed", 91)
local markers = {}
local sent = {}
r.implementMethod("RemoteEvent", "FireServer", function(event, ...)
	table.insert(sent, { name = event.Name, ... })
end)
local layer = ui.screenGui("MapUi")
local canvas = req(folder.MapCanvas).MapCanvas.new(layer, function(uv) table.insert(markers, uv) end)
local panel, board = canvas.panelFrame, canvas.mapFrame
local sidebar = panel.Body
rt.device:use("touch")
rt.viewport(320, 568)
assert(#board:GetDescendants() < 180, "Se pintaron las 1024 celdas antes de abrir el mapa")
rt.show(panel, true)
canvas:onOpened()
local counted = #board:GetDescendants()
assert(counted > 1024)
for _, size in {
	{280,480}, {320,568}, {375,812}, {430,932}, {480,260}, {568,320}, {768,1024},
	{812,375}, {1024,768}, {1280,720}, {1920,1080},
} do
	local w,h = size[1],size[2]
	rt.viewport(w,h)
	local fit = panel.Fit.Scale
	local width = math.min(w * panel.Size.X.Scale,940)
	local height = math.min(h * panel.Size.Y.Scale,660)
	local side = board.Size.X.Offset
	local x = board.Position.X.Offset + board.Parent.Position.X.Offset
	local y = board.Position.Y.Offset + board.Parent.Position.Y.Offset
	local left,top = sidebar.Position.X.Offset,sidebar.Position.Y.Offset
	local sw,sh = sidebar.Size.X.Offset,sidebar.Size.Y.Offset
	assert(side == board.Size.Y.Offset and side * fit >= 128)
	assert(x >= 10 and x+side <= width-9 and y >= 69 and y+side <= height-8)
	assert(left >= 10 and left+sw <= width-9 and top >= 69 and top+sh <= height-7)
	assert(x+side < left or y+side < top)
	assert(sh >= 76 and sidebar.Visible and sidebar.ScrollingEnabled)
	if w <= 430 then
		assert(side * fit >= w * 0.74, "El tablero apenas ocupa la pantalla en vertical")
		assert(top > y+side and sw >= side)
	end
	board.AbsoluteSize = r.Vector2.new(side,side) * fit
	board.AbsolutePosition = r.Vector2.new(x,y) * fit
	local point = board.AbsolutePosition + board.AbsoluteSize * r.Vector2.new(0.3, 0.8)
	board.InputBegan:Fire({ UserInputType = r.Enum.UserInputType.Touch, Position = point })
	assert((markers[#markers] - r.Vector2.new(0.3, 0.8)).Magnitude < 0.001)
end
local member = canvas.sidebar.teamList:FindFirstChildWhichIsA("Frame")
for _ = 1, 30 do canvas:drawTeamList() end
assert(member.Parent == canvas.sidebar.teamList, "Se recreó una fila que no cambió")
rt.show(panel, false)
rt.show(panel, true)
canvas:onOpened()
assert(#board:GetDescendants() == counted)
rt.device:use("gamepad")
canvas:bindGamepadControls(true)
local function pad(code, x, y)
	rt.actions.MapCursor("", r.Enum.UserInputState.Begin, { KeyCode = code, Position = r.Vector3.new(x, y, 0) })
end
local code = r.Enum.KeyCode
pad(code.Thumbstick1, 1, 0)
canvas.cursor:update(0.2)
pad(code.ButtonA, 0, 0)
assert(markers[#markers].X > 0.5 and markers[#markers].Y == 0.5)
rt.test.services.UserInputService.WindowFocusReleased:Fire()
canvas.cursor:update(0.5)
pad(code.ButtonA, 0, 0)
assert(markers[#markers] == markers[#markers-1])
-- El stick izquierdo mueve solo la mira. El derecho desplaza la leyenda sin marcar.
sidebar.AbsoluteCanvasSize = r.Vector2.new(280,580)
sidebar.AbsoluteWindowSize = r.Vector2.new(280,160)
sidebar.CanvasPosition = r.Vector2.zero
local render = rt.test.services.RunService.RenderStepped
rt.test.services.UserInputService.InputChanged:Fire({KeyCode = code.Thumbstick1, Position = r.Vector3.new(0,-1,0)})
render:Fire(0.1)
assert(sidebar.CanvasPosition.Y == 0)
rt.actions.UiScroll("", r.Enum.UserInputState.Change, {Position = r.Vector3.new(0,-1,0)})
render:Fire(0.1)
assert(sidebar.CanvasPosition.Y > 0)
local toggle = req(folder.MapMarkers).toggleMarkerAtUv
local mark = {x = 0, z = 0, ownerId = 7, index = 2}
local center = r.Vector2.new(0.5,0.5)
toggle(center, board.AbsoluteSize, {mark}, 7)
toggle(center, board.AbsoluteSize, {mark}, 8)
toggle(r.Vector2.new(0,2), board.AbsoluteSize, {}, 8)
assert(#sent == 2 and sent[1].name == "RemoveMarker" and sent[1][1] == 2)
assert(sent[2].name == "AddMarker" and sent[2][1] == 0 and sent[2][2] == 0)
canvas:bindGamepadControls(false)
assert(not rt.actions.MapCursor)
print("Mapa en once tamaños, pintura diferida, leyenda, equipo, marcas táctiles y retícula del mando.")
