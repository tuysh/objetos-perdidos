-- Globos compartidos por la cama de la parada, las herramientas y los objetos del juego.
local r = require("@lune/roblox")
local rt = require("../support/ui-runtime")()
local services = rt.test.services
local input = services.UserInputService
local key, kind, state = r.Enum.KeyCode, r.Enum.UserInputType, r.Enum.UserInputState
local mode = r.Enum.ProximityPromptInputType
local source = rt.req(rt.common.Input)
source.GAMEPAD_BUTTON_FOR_KEY = { [key.E] = key.ButtonX, [key.R] = key.ButtonY, [key.F] = key.ButtonB }
rt.events("ProximityPromptService", { "PromptShown" })
rt.events("ProximityPrompt", { "PromptHidden", "PromptButtonHoldBegan", "PromptButtonHoldEnded" })
local shown = services.ProximityPromptService.PromptShown
local begins, ends = 0, 0
r.implementMethod("ProximityPrompt", "InputHoldBegin", function(p)
	begins += 1
	p.PromptButtonHoldBegan:Fire(rt.player)
end)
r.implementMethod("ProximityPrompt", "InputHoldEnd", function(p)
	ends += 1
	p.PromptButtonHoldEnded:Fire(rt.player)
end)
local function press(kind)
	local obj = r.Instance.new("InputObject")
	obj.UserInputType = kind
	obj.KeyCode = key.E -- El simulador no expone la tecla vacía de un gesto táctil.
	obj.UserInputState = state.Begin
	return obj
end
local function makePrompt(k)
	local thing = r.Instance.new("Part")
	thing.Parent = rt.game.Workspace
	local p = r.Instance.new("ProximityPrompt")
	p.ActionText = "Elegir destino"
	p.ObjectText = "Un jugador"
	p.KeyboardKeyCode = k
	p.GamepadKeyCode = key.ButtonX
	p.UIOffset = r.Vector2.zero
	p.ClickablePrompt = true
	p.HoldDuration = 1
	p.Parent = thing
	return p
end

local p = makePrompt(key.R)
rt.device:use("keyboard")
rt.req(rt.common.PromptUi).startPromptUi()
local folder = rt.gui.Prompts
local baseline = input.InputEnded:count()
assert(p.Style == r.Enum.ProximityPromptStyle.Custom and p.GamepadKeyCode == key.ButtonY)
local q = makePrompt(key.F)
rt.game.Workspace.DescendantAdded:Fire(q)
assert(q.GamepadKeyCode == key.ButtonB)
local function text(card)
	return card:FindFirstChildWhichIsA("TextLabel", true)
end
shown:Fire(p, mode.Keyboard)
local card = folder.Prompt.TextButton
assert(text(card).Text == "R")
rt.device:use("touch")
assert(text(card).Text == "", "El aviso sigue pidiendo R al tocar la pantalla")
assert(card:FindFirstChild("Touch", true).Visible)
rt.device:use("gamepad")
assert(text(card).Text == "Y" and not card:FindFirstChild("Touch", true).Visible)
p.UIOffset = r.Vector2.new(0, 80)
rt.changed[p].UIOffset:Fire()
assert(math.abs(folder.Prompt.SizeOffset.Y * folder.Prompt.Size.Y.Offset - 80) < 0.01)
shown:Fire(p, mode.Gamepad)
assert(#folder:GetChildren() == 1)
rt.device:use("touch")
local finger, other = press(kind.Touch), press(kind.Touch)
card.InputBegan:Fire(finger)
card.InputBegan:Fire(other)
card.InputEnded:Fire(other)
input.InputEnded:Fire(other)
assert(begins == 1 and ends == 0 and card:FindFirstChild("Fill", true).Size.X.Scale == 1)
input.InputEnded:Fire(finger)
card.InputEnded:Fire(finger)
assert(ends == 1 and card:FindFirstChild("Fill", true).Size.X.Scale == 0)
card.InputBegan:Fire(finger)
input.WindowFocusReleased:Fire()
assert(begins == 2 and ends == 2)
card.InputBegan:Fire(finger)
finger.UserInputState = state.Cancel
rt.changed[finger].UserInputState:Fire()
assert(begins == 3 and ends == 3)
p.HoldDuration = 0
rt.changed[p].HoldDuration:Fire()
assert(not card:FindFirstChild("Progress", true).Visible)
p.ClickablePrompt = false
rt.device:use("keyboard")
card.InputBegan:Fire(press(kind.MouseButton1))
assert(begins == 3)
rt.device:use("touch")
card.InputBegan:Fire(other)
p.PromptHidden:Fire()
assert(ends == 4 and #folder:GetChildren() == 0)
-- Entrar y salir del mismo radio no debe acumular una conexión nueva a Destroying por visita.
for _ = 1, 80 do
	shown:Fire(p, mode.Touch)
	assert(p.Destroying:count() == 1)
	p.PromptHidden:Fire()
end
assert(p.Destroying:count() == 0 and input.InputEnded:count() == baseline and p.PromptHidden:count() == 0)
rt.device:use("keyboard")
shown:Fire(q, mode.Keyboard)
folder.Prompt.TextButton.InputBegan:Fire(press(kind.MouseButton1))
input.InputEnded:Fire(press(kind.MouseButton1))
assert(begins == 5 and ends == 5)
q.PromptHidden:Fire()
rt.device:use("gamepad")
rt.device.tv = true
services.GuiService.ReducedMotionEnabled = true
local before = #rt.tweens
shown:Fire(q, mode.Gamepad)
local button = folder.Prompt.TextButton
assert(math.abs(button.Size.X.Offset * button.UIScale.Scale - folder.Prompt.Size.X.Offset) < 1)
q.Triggered:Fire(rt.player)
q.Destroying:Fire()
assert(#folder:GetChildren() == 0 and #rt.tweens == before)
print("Avisos, tacto y mando, dos dedos, pérdida de foco, movimiento reducido y 80 reaperturas.")
