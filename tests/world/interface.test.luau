-- Los márgenes se calculan sobre el área útil de la ventana, incluso al cambiar de cámara.
local r = require("@lune/roblox")
local rt = require("../support/ui-runtime")()
local services, camera = rt.test.services, rt.camera
-- Si la red no termina la precarga, la primera ventana debe seguir abriéndose.
local pending, spawn, wait = nil, rt.task.spawn, rt.task.wait
rt.task.spawn = function(fn) pending = fn end
local fonts = rt.req(rt.common.ui.Fonts)
rt.task.spawn = spawn
local now = rt.test.overrides.os.clock
local start = now()
rt.task.wait = function(dt)
	assert(now() - start < 4, "Una fuente impidió abrir el menú")
	wait(dt)
end
fonts.waitForFonts()
assert(now() - start >= 2.9 and now() - start < 3.2)
local after = now()
fonts.waitForFonts()
assert(now() == after)
rt.task.wait = wait
pending()
local ui = rt.req(rt.common.ui)
local panel = ui.panel(ui.screenGui("Hoja"), "Colección", r.Vector2.new(940, 660))
local frame = panel.frame
local fit = frame.Fit
local card = ui.card({}, frame.Parent)
local hud = ui.fitToScreen(card)
local function layout(w, h, tv)
	rt.device.tv = tv
	camera.ViewportSize = r.Vector2.new(w, h)
	rt.changed[camera].ViewportSize:Fire()
	ui.popIn(frame)
	local x = math.min(frame.Size.X.Scale * w, frame.UISizeConstraint.MaxSize.X) * fit.Scale
	local y = math.min(frame.Size.Y.Scale * h, frame.UISizeConstraint.MaxSize.Y) * fit.Scale
	assert(x <= w * 0.92 + 1 and y <= h * 0.86 + 1, "La ventana sale de la zona segura")
	if w <= 768 then
		assert(x >= w * 0.91, "Se redujo dos veces el ancho de la ventana")
		assert(fit.Scale >= 0.85 and math.abs(hud.Scale - ui.screenScale()) < 0.001)
	end
	if tv then assert(fit.Scale >= 1.25) end
end
for _, size in {
	{ 320, 568 }, { 568, 320 }, { 768, 1024 }, { 1280, 720 },
	{ 1440, 900 }, { 2560, 1440 }, { 3840, 2160 },
} do
	layout(size[1], size[2], false)
end
local previous = camera
camera = r.Instance.new("Camera")
camera.ViewportSize = r.Vector2.new(960, 540)
camera.Parent = rt.game.Workspace
rt.game.Workspace.CurrentCamera = camera
rt.changed[rt.game.Workspace].CurrentCamera:Fire()
layout(960, 540, true)
layout(1280, 720, true)
local stable = fit.Scale
previous.ViewportSize = r.Vector2.new(2048, 2048)
rt.changed[previous].ViewportSize:Fire()
assert(fit.Scale == stable)
rt.device.tv = false
local close = frame.TitleBar.Close
local function noBounce()
	local before = #rt.tweens
	ui.popIn(frame)
	close.MouseEnter:Fire()
	close.MouseButton1Down:Fire()
	close.MouseButton1Up:Fire()
	assert(#rt.tweens == before and close.UIScale.Scale == 1)
end
services.GuiService.ReducedMotionEnabled = true
noBounce()
services.GuiService.ReducedMotionEnabled = false
services.VRService.VREnabled = true
noBounce()
services.VRService.VREnabled = false
close.MouseEnter:Fire()
assert(close.UIScale.Scale > 1)
close.MouseLeave:Fire()
assert(close.UIScale.Scale == 1)
print("Ventanas en nueve configuraciones, rotación, sustitución de cámara, VR y movimiento reducido.")
