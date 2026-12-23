-- Interfaz (docs/direccion-arte.md, sección 8): utilidades y componentes con el tema.
--   Ui.new / Ui.screen / Ui.label / Ui.button / Ui.panel / Ui.money      la API de siempre
--   Ui.card / Ui.row / Ui.tabs / Ui.glyph / Ui.hint / Ui.fit / Ui.keepSelection / Ui.icon
--
-- Paneles modales: un panel visible (Ui.panel, o cualquier marco registrado con Ui.modal) entra
-- en la pila. Mientras haya uno: B / Retroceso cierra el de arriba, LB / RB cambian sus pestañas,
-- los sticks y la cruceta desplazan su lista (también donde no hay botones), con mando se elige
-- la primera fila de su cuerpo, el ratón queda libre y los prompts del mundo se apagan.
-- Con el botón de Vista (ButtonSelect) en Xbox se activa el cursor libre (VirtualCursorMode o el
-- cursor propio de respaldo), que además desplaza cualquier lista al acercarse a sus bordes.
-- Lo que no es un panel pero tampoco quiere prompts (el diálogo) usa Ui.blockPrompts.
-- Solo para el cliente.
local ContentProvider = game:GetService("ContentProvider")
local ContextActionService = game:GetService("ContextActionService")
local GamepadService = game:GetService("GamepadService")
local GuiService = game:GetService("GuiService")
local Players = game:GetService("Players")
local ProximityPromptService = game:GetService("ProximityPromptService")
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")
local UserInputService = game:GetService("UserInputService")

local Theme = require(script.Parent.Theme)
local Input = require(script.Parent.Input)
local Sfx = require(script.Parent.Sfx)

local Ui = {}

local C = Theme.color

-- Compatibilidad: los colores de antes ahora son papel y tinta.
Ui.PANEL = C.paper
Ui.ROW = C.paperDim
Ui.ACCENT = C.rose

-- Registro débil de acciones de botones para que también el cursor propio pueda activarlos con A.
local clickOf: { [GuiObject]: () -> () } = setmetatable({}, { __mode = "k" }) :: any

function Ui.new(className: string, props: { [string]: any }, parent: Instance?)
	local inst = Instance.new(className)
	for key, value in props do
		inst[key] = value
	end
	if parent then
		inst.Parent = parent
	end
	return inst
end

-- overlay = true: cubre toda la pantalla (también los bordes del móvil) y no captura toques.
function Ui.screen(name: string, overlay: boolean?): ScreenGui
	local gui = Ui.new("ScreenGui", { Name = name, ResetOnSpawn = false }, Players.LocalPlayer:WaitForChild("PlayerGui"))
	if overlay then
		gui.IgnoreGuiInset = true
		gui.ScreenInsets = Enum.ScreenInsets.None
	end
	return gui
end

-- Texto con el tema: tinta, Nunito, sin fondo. Font o FontFace en props ganan.
function Ui.label(props: { [string]: any }, parent: Instance?)
	props.BackgroundTransparency = props.BackgroundTransparency or 1
	props.TextColor3 = props.TextColor3 or C.ink
	if props.Font == nil and props.FontFace == nil then
		props.FontFace = Theme.font.body
	end
	props.TextScaled = if props.TextScaled == nil then true else props.TextScaled
	return Ui.new("TextLabel", props, parent)
end

---------------------------------------------------------------------------------------------
-- Escala: todo sube ×1.25 en consola y se achica en pantallas chicas
---------------------------------------------------------------------------------------------

local fitted: { [UIScale]: boolean } = setmetatable({}, { __mode = "k" }) :: any

function Ui.scale(): number
	local camera = workspace.CurrentCamera
	local v = if camera then camera.ViewportSize else Vector2.new(1280, 720)
	local s = math.clamp(math.min(v.X / 1280, v.Y / 720), 0.7, 1.3)
	return if Input.tenFoot() then math.max(s, 1.25) else s
end

-- Escala `frame` (desde su AnchorPoint) con el tamaño de la pantalla. Devuelve el UIScale.
function Ui.fit(frame: GuiObject): UIScale
	local scale = Ui.new("UIScale", { Name = "Fit", Scale = Ui.scale() }, frame)
	fitted[scale] = true
	return scale
end

local function refit()
	local s = Ui.scale()
	for scale in fitted do
		scale.Scale = s
	end
end
local function watchViewport()
	local camera = workspace.CurrentCamera
	if camera then
		camera:GetPropertyChangedSignal("ViewportSize"):Connect(refit)
	end
	refit()
end
workspace:GetPropertyChangedSignal("CurrentCamera"):Connect(watchViewport)
task.defer(watchViewport)

---------------------------------------------------------------------------------------------
-- Glifos: la tecla o el botón del mando que corresponde (se ocultan en táctil)
---------------------------------------------------------------------------------------------

-- Tecla (`key`) o botón (`pad`) según el último dispositivo. `height` en px (28 por defecto).
function Ui.glyph(key: Enum.KeyCode?, pad: Enum.KeyCode?, props: { [string]: any }?, parent: Instance?): Frame
	local h = 28
	local frame = Ui.new("Frame", {
		Name = "Glyph",
		Size = UDim2.fromOffset(h, h),
		AutomaticSize = Enum.AutomaticSize.X,
		BackgroundColor3 = C.paper,
		BorderSizePixel = 0,
		Interactable = false,
	}, nil)
	if props then
		for k, v in props do
			frame[k] = v
		end
	end
	h = frame.Size.Y.Offset
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 7) }, frame)
	local stroke = Ui.new("UIStroke", { Color = C.ink, Thickness = 1.5 }, frame)
	Ui.new("UISizeConstraint", { MinSize = Vector2.new(h, h) }, frame)
	local text = Ui.label({
		Size = UDim2.fromOffset(0, h),
		AutomaticSize = Enum.AutomaticSize.X,
		TextScaled = false,
		TextSize = math.floor(h * 0.55),
		FontFace = Theme.font.bodyBold,
	}, frame)
	Ui.new("UIPadding", { PaddingLeft = UDim.new(0, 6), PaddingRight = UDim.new(0, 6) }, text)
	local image = Ui.new("ImageLabel", { Size = UDim2.fromOffset(h, h), BackgroundTransparency = 1, Visible = false }, frame)
	local function update()
		local t, img = Input.glyph(key, pad)
		frame.Visible = t ~= nil or img ~= nil
		image.Visible = img ~= nil
		text.Visible = img == nil
		image.Image = img or ""
		text.Text = t or ""
		frame.BackgroundTransparency = if img then 1 else 0
		stroke.Enabled = img == nil
	end
	update()
	local conn = Input.Changed.Event:Connect(update)
	frame.Destroying:Connect(function()
		conn:Disconnect()
	end)
	frame.Parent = parent
	return frame
end

---------------------------------------------------------------------------------------------
-- Iconos dibujados con marcos. Los símbolos de texto (✦ ♥ ⌂ ✕ ▲…) no están en las fuentes del
-- tema y en consola salen como [], así que no se usan: solo letras, números y puntuación.
---------------------------------------------------------------------------------------------

-- kind: "sparkle" (destello) · "diamond" · "dot" · "heart" · "house" · "arrow" (apunta arriba)
-- · "bag" · "close". Centrado en su Position (AnchorPoint 0.5), de `size` px.
function Ui.icon(kind: string, size: number, color: Color3, parent: Instance?): Frame
	local root = Ui.new("Frame", { Name = "Icon", Size = UDim2.fromOffset(size, size), AnchorPoint = Vector2.new(0.5, 0.5), BackgroundTransparency = 1, Interactable = false })
	-- una pieza, en fracciones del icono; `round` = radio de las esquinas (0.5 = círculo)
	local function piece(w: number, h: number, x: number, y: number, rot: number?, round: number?): Frame
		local f = Ui.new("Frame", {
			Size = UDim2.fromScale(w, h),
			Position = UDim2.fromScale(x, y),
			AnchorPoint = Vector2.new(0.5, 0.5),
			Rotation = rot or 0,
			BackgroundColor3 = color,
			BorderSizePixel = 0,
		}, root)
		if round then
			Ui.new("UICorner", { CornerRadius = UDim.new(round, 0) }, f)
		end
		return f
	end
	if kind == "sparkle" then
		piece(0.16, 1, 0.5, 0.5, 0, 0.5)
		piece(1, 0.16, 0.5, 0.5, 0, 0.5)
		piece(0.42, 0.42, 0.5, 0.5, 45)
	elseif kind == "diamond" then
		piece(0.68, 0.68, 0.5, 0.5, 45)
	elseif kind == "dot" then
		piece(0.8, 0.8, 0.5, 0.5, 0, 0.5)
	elseif kind == "heart" then
		piece(0.5, 0.5, 0.32, 0.36, 0, 0.5)
		piece(0.5, 0.5, 0.68, 0.36, 0, 0.5)
		piece(0.5, 0.5, 0.5, 0.56, 45)
	elseif kind == "house" then
		piece(0.5, 0.5, 0.5, 0.38, 45) -- el techo: la mitad de arriba de un rombo
		piece(0.62, 0.42, 0.5, 0.7)
	elseif kind == "arrow" then
		piece(0.55, 0.55, 0.5, 0.42, 45)
		piece(0.3, 0.45, 0.5, 0.72)
	elseif kind == "bag" then
		local handle = piece(0.44, 0.4, 0.5, 0.3, 0, 0.5)
		handle.BackgroundTransparency = 1
		Ui.new("UIStroke", { Color = color, Thickness = math.max(1.5, size * 0.1) }, handle)
		piece(0.8, 0.56, 0.5, 0.66, 0, 0.2)
	elseif kind == "close" then
		piece(0.16, 0.95, 0.5, 0.5, 45, 0.5)
		piece(0.16, 0.95, 0.5, 0.5, -45, 0.5)
	end
	root.Parent = parent
	return root
end

-- Cambia el color (y, si se da, la transparencia) de un icono de Ui.icon.
function Ui.tint(icon: Instance, color: Color3, transparency: number?)
	for _, f in icon:GetChildren() do
		if f:IsA("Frame") then
			f.BackgroundColor3 = color
			if transparency then
				f.BackgroundTransparency = if f:FindFirstChildOfClass("UIStroke") then 1 else transparency
			end
			local stroke = f:FindFirstChildOfClass("UIStroke")
			if stroke then
				stroke.Color = color
				stroke.Transparency = transparency or 0
			end
		end
	end
end

---------------------------------------------------------------------------------------------
-- Botones
---------------------------------------------------------------------------------------------

-- Marco de selección del mando (en vez del azul de Roblox): un borde rosa.
local SELECTION = Ui.new("Frame", { Name = "Selection", Size = UDim2.new(1, 10, 1, 10), Position = UDim2.fromOffset(-5, -5), BackgroundTransparency = 1 })
Ui.new("UICorner", { CornerRadius = UDim.new(0, 14) }, SELECTION)
Ui.new("UIStroke", { Color = C.rose, Thickness = 3 }, SELECTION)
Ui.SELECTION = SELECTION

local lastHover = 0

local function press(scale: UIScale, to: number)
	TweenService:Create(scale, TweenInfo.new(0.09, Enum.EasingStyle.Quad), { Scale = to }):Play()
end

-- Registra la acción de un GuiButton personalizado para que también funcione con el cursor propio.
function Ui.bindClick(button: GuiButton, onClick: () -> ())
	clickOf[button] = onClick
	button.Activated:Connect(onClick)
end

-- Botón gordito con contorno de tinta. props sobreescribe (Size, Position, BackgroundColor3…).
-- Suena al pasar por encima, al elegirlo con el mando y al hacer clic.
function Ui.button(text: string, props: { [string]: any }, parent: Instance?, onClick: () -> ())
	local color = props.BackgroundColor3 or C.rose
	props.Text = text
	props.BackgroundColor3 = color
	props.TextColor3 = props.TextColor3 or Theme.on(color)
	if props.Font == nil and props.FontFace == nil then
		props.FontFace = Theme.font.bodyBold
	end
	props.TextScaled = if props.TextScaled == nil then true else props.TextScaled
	props.AutoButtonColor = false
	props.Active = if props.Active == nil then true else props.Active
	props.Selectable = if props.Selectable == nil then true else props.Selectable
	props.SelectionImageObject = SELECTION
	local button = Ui.new("TextButton", props, parent)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 10) }, button)
	Ui.new("UIStroke", { Color = C.ink, Thickness = 2, ApplyStrokeMode = Enum.ApplyStrokeMode.Border }, button)
	-- Sombra suave abajo: el botón parece un caramelo con canto
	Ui.new("UIGradient", {
		Color = ColorSequence.new({
			ColorSequenceKeypoint.new(0, Color3.new(1, 1, 1)),
			ColorSequenceKeypoint.new(0.72, Color3.new(1, 1, 1)),
			ColorSequenceKeypoint.new(1, Color3.fromRGB(214, 200, 212)),
		}),
		Rotation = 90,
	}, button)
	Ui.new("UITextSizeConstraint", { MaxTextSize = 24, MinTextSize = 10 }, button)
	Ui.new("UIPadding", { PaddingLeft = UDim.new(0, 8), PaddingRight = UDim.new(0, 8), PaddingTop = UDim.new(0, 3), PaddingBottom = UDim.new(0, 3) }, button)
	local scale = Ui.new("UIScale", {}, button)
	button.MouseEnter:Connect(function()
		press(scale, 1.04)
		if os.clock() - lastHover > 0.05 then
			lastHover = os.clock()
			Sfx.play("ui.hover", { volume = 0.25, vary = 0.05 })
		end
	end)
	button.MouseLeave:Connect(function()
		press(scale, 1)
	end)
	button.MouseButton1Down:Connect(function()
		press(scale, 0.95)
	end)
	button.MouseButton1Up:Connect(function()
		press(scale, 1)
	end)
	button.SelectionGained:Connect(function()
		press(scale, 1.05)
		Sfx.play("ui.select", { volume = 0.3, vary = 0.04 })
		Input.rumble(0.08, 0.025, false)
	end)
	button.SelectionLost:Connect(function()
		press(scale, 1)
	end)
	local function fire()
		Sfx.play("ui.click", { volume = 0.45, vary = 0.04 })
		Input.rumble(0.18, 0.045, false)
		onClick()
	end
	clickOf[button] = fire
	button.Activated:Connect(fire)
	return button
end

-- Glifo a la izquierda de un botón (opciones del diálogo, votos).
function Ui.hint(button: GuiObject, key: Enum.KeyCode?, pad: Enum.KeyCode?)
	local glyph = Ui.glyph(key, pad, {
		Size = UDim2.fromOffset(0, 24),
		AnchorPoint = Vector2.new(1, 0.5),
		Position = UDim2.new(0, -6, 0.5, 0),
		ZIndex = (button.ZIndex or 1) + 1,
	}, button)
	return glyph
end

---------------------------------------------------------------------------------------------
-- Modales, Desplazamiento y Cursor de Mando (Botón de Vista)
---------------------------------------------------------------------------------------------

export type ModalOptions = {
	select: boolean?, -- false: no elegir un botón al abrir (el mapa mueve su propio cursor)
	onBack: (() -> ())?, -- qué hace B (por defecto: ocultar el panel)
	silent: boolean?, -- sin sonido de abrir/cerrar
}

local stack: { GuiObject } = {}
local modalOpts: { [GuiObject]: ModalOptions } = setmetatable({}, { __mode = "k" }) :: any
local tabsOf: { [GuiObject]: { ids: { string }, current: string, onSelect: (string) -> () } } = setmetatable({}, { __mode = "k" }) :: any
local blocks = {} -- [clave] = true

-- Estado del cursor propio de respaldo (cuando se pulsa el botón de Vista y el motor no usa el suyo)
local customCursorOn = false
local cursorGui: ScreenGui? = nil
local cursorFrame: Frame? = nil
local cursorRing: UIStroke? = nil
local cursorStick = Vector2.zero
local cursorPos = Vector2.new(640, 360)
local hoveredBtn: GuiButton? = nil

-- Apaga (on = true) los prompts del mundo mientras `key` lo pida.
function Ui.blockPrompts(key: string, on: boolean)
	blocks[key] = if on then true else nil
	ProximityPromptService.Enabled = next(blocks) == nil
end

function Ui.isModalOpen(): boolean
	return #stack > 0
end

-- true si está activo el cursor del botón de Vista (el nativo de Roblox o el propio de respaldo).
function Ui.isCursorActive(): boolean
	return Input.gamepadCursor() or customCursorOn
end

-- Posición del cursor del mando en coordenadas de GuiObject.AbsolutePosition (nil si no está activo).
function Ui.cursorPosition(): Vector2?
	if customCursorOn then
		return cursorPos
	elseif Input.gamepadCursor() then
		local inset = GuiService:GetGuiInset()
		return UserInputService:GetMouseLocation() - inset
	end
	return nil
end

-- La lista desplazable más grande dentro de `frame`
local function scrollerIn(frame: GuiObject): ScrollingFrame?
	local best, area = nil, 0
	for _, d in frame:GetDescendants() do
		if d:IsA("ScrollingFrame") and d.Visible then
			local a = d.AbsoluteSize.X * d.AbsoluteSize.Y
			if a > area then
				best, area = d, a
			end
		end
	end
	return best
end

local function orderUnder(item: GuiObject, root: Instance): number?
	local cur: Instance? = item
	while cur and cur.Parent and cur.Parent ~= root do
		cur = cur.Parent
	end
	if cur and cur:IsA("GuiObject") then
		return cur.LayoutOrder
	end
	return nil
end

-- Elementos seleccionables visibles dentro de `root`, ordenados de arriba a abajo y de izq. a der.
local function selectablesIn(root: Instance): { GuiObject }
	local items = {}
	for _, d in root:GetDescendants() do
		if d:IsA("GuiObject") and d.Visible and d.Selectable and d.Name ~= "Close" and not string.match(d.Name, "^tab_") then
			-- Verificar que ningún ancestro hasta root esté oculto
			local p = d.Parent
			local vis = true
			while p and p ~= root and p:IsA("GuiObject") do
				if not p.Visible then
					vis = false
					break
				end
				p = p.Parent
			end
			if vis then
				table.insert(items, d)
			end
		end
	end
	table.sort(items, function(a, b)
		local oa, ob = orderUnder(a, root), orderUnder(b, root)
		if oa and ob and oa ~= ob then
			return oa < ob
		end
		local dy = a.AbsolutePosition.Y - b.AbsolutePosition.Y
		if math.abs(dy) > 6 then
			return dy < 0
		end
		return a.AbsolutePosition.X < b.AbsolutePosition.X
	end)
	return items
end

-- Encadena NextSelectionUp / NextSelectionDown entre los elementos de una lista para que con mando
-- siempre se pueda bajar y subir fila por fila aunque haya encabezados o filas sin botón de acción.
function Ui.chainList(container: Instance)
	local items = selectablesIn(container)
	for i, item in items do
		item.NextSelectionUp = items[i - 1]
		item.NextSelectionDown = items[i + 1]
	end
	if #items > 0 then
		for _, d in container:GetDescendants() do
			if d:IsA("GuiObject") and string.match(d.Name, "^tab_") then
				d.NextSelectionDown = items[1]
			end
		end
	end
end

-- Desplaza el ScrollingFrame ancestro para que `item` quede bien visible dentro de la ventana.
local function scrollIntoView(item: GuiObject)
	local scroller = item:FindFirstAncestorWhichIsA("ScrollingFrame")
	if not scroller then
		return
	end
	local winTop = scroller.AbsolutePosition.Y
	local winH = scroller.AbsoluteWindowSize.Y
	if winH <= 0 then
		return
	end
	local itemTop = item.AbsolutePosition.Y
	local itemH = item.AbsoluteSize.Y
	local margin = math.min(36, winH * 0.2)
	local curY = scroller.CanvasPosition.Y
	local maxY = math.max(0, scroller.AbsoluteCanvasSize.Y - winH)
	if itemTop < winTop + margin then
		local delta = (winTop + margin) - itemTop
		scroller.CanvasPosition = Vector2.new(scroller.CanvasPosition.X, math.clamp(curY - delta, 0, maxY))
	elseif itemTop + itemH > winTop + winH - margin then
		local delta = (itemTop + itemH) - (winTop + winH - margin)
		scroller.CanvasPosition = Vector2.new(scroller.CanvasPosition.X, math.clamp(curY + delta, 0, maxY))
	end
end

GuiService:GetPropertyChangedSignal("SelectedObject"):Connect(function()
	local sel = GuiService.SelectedObject
	if sel and sel:IsA("GuiObject") then
		scrollIntoView(sel)
	end
end)

local function selectIn(frame: GuiObject)
	local opts = modalOpts[frame]
	if Input.mode() ~= "gamepad" or Ui.isCursorActive() or not frame.Visible or not frame.Parent or (opts and opts.select == false) then
		return
	end
	local scroller = scrollerIn(frame)
	if scroller then
		Ui.chainList(scroller)
	end
	local current = GuiService.SelectedObject
	if current and current:IsDescendantOf(frame) and current.Visible and current.Selectable then
		return
	end
	-- Preferir el primer elemento dentro de la lista (no el botón X ni la pestaña de la esquina)
	if scroller then
		local items = selectablesIn(scroller)
		if #items > 0 then
			GuiService.SelectedObject = items[1]
			return
		end
	end
	local items = selectablesIn(frame)
	if #items > 0 then
		GuiService.SelectedObject = items[1]
		return
	end
	pcall(GuiService.Select, GuiService, frame)
end

local setCustomCursor: (boolean) -> ()

local function onBack(_, state: Enum.UserInputState)
	if state ~= Enum.UserInputState.Begin then
		return Enum.ContextActionResult.Pass
	end
	local frame = stack[#stack]
	if not frame then
		if customCursorOn then
			setCustomCursor(false)
			return Enum.ContextActionResult.Sink
		end
		return Enum.ContextActionResult.Pass
	end
	local opts = modalOpts[frame]
	if opts and opts.onBack then
		opts.onBack()
	else
		frame.Visible = false
	end
	return Enum.ContextActionResult.Sink
end

-- Desplazamiento con stick derecho (siempre), y con stick izquierdo o cruceta cuando el panel es de
-- lectura (sin lista de botones) o cuando se empuja en el tope/fondo de la lista.
local rightStickY = 0
local leftStickY = 0
local dpadScrollY = 0

local function onScrollRight(_, state: Enum.UserInputState, input: InputObject)
	rightStickY = if state == Enum.UserInputState.End or state == Enum.UserInputState.Cancel then 0 else input.Position.Y
	return Enum.ContextActionResult.Sink
end

local function onTab(_, state: Enum.UserInputState, input: InputObject)
	local frame = stack[#stack]
	local t = frame and tabsOf[frame]
	if state ~= Enum.UserInputState.Begin or not t or #t.ids < 2 then
		return Enum.ContextActionResult.Pass
	end
	local i = table.find(t.ids, t.current) or 1
	i = (i - 1 + (if input.KeyCode == Enum.KeyCode.ButtonL1 then -1 else 1)) % #t.ids + 1
	Sfx.play("ui.tab", { volume = 0.4 })
	Input.rumble(0.12, 0.035, false)
	t.onSelect(t.ids[i])
	return Enum.ContextActionResult.Sink
end

---------------------------------------------------------------------------------------------
-- Cursor propio de respaldo para el botón de Vista (ButtonSelect)
---------------------------------------------------------------------------------------------

local function ensureCursorGui()
	if cursorGui then
		return
	end
	local gui = Ui.screen("GamepadCursor")
	gui.DisplayOrder = 999
	gui.Interactable = false
	local root = Ui.new("Frame", {
		Name = "Cursor",
		Size = UDim2.fromOffset(28, 28),
		AnchorPoint = Vector2.new(0.5, 0.5),
		Position = UDim2.fromOffset(cursorPos.X, cursorPos.Y),
		BackgroundColor3 = C.paper,
		BackgroundTransparency = 0.15,
		Visible = false,
		Interactable = false,
	}, gui)
	Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, root)
	cursorRing = Ui.new("UIStroke", { Color = C.ink, Thickness = 2.5 }, root)
	local dot = Ui.new("Frame", {
		Size = UDim2.fromOffset(8, 8),
		AnchorPoint = Vector2.new(0.5, 0.5),
		Position = UDim2.fromScale(0.5, 0.5),
		BackgroundColor3 = C.rose,
		BorderSizePixel = 0,
	}, root)
	Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, dot)
	cursorGui = gui
	cursorFrame = root
end

local function buttonAtCursor(pos: Vector2): GuiButton?
	local playerGui = Players.LocalPlayer:FindFirstChildOfClass("PlayerGui")
	if not playerGui then
		return nil
	end
	local topModal = stack[#stack]
	local objs = playerGui:GetGuiObjectsAtPosition(pos.X, pos.Y)
	for _, obj in objs do
		if obj:IsA("GuiButton") and obj.Visible and obj.Active then
			if not topModal or obj:IsDescendantOf(topModal) then
				return obj
			end
		end
	end
	return nil
end

setCustomCursor = function(on: boolean)
	if customCursorOn == on then
		return
	end
	customCursorOn = on
	Ui.blockPrompts("cursor", on)
	ensureCursorGui()
	if cursorFrame then
		cursorFrame.Visible = on
	end
	if on then
		local cam = workspace.CurrentCamera
		local vp = if cam then cam.ViewportSize else Vector2.new(1280, 720)
		local sel = GuiService.SelectedObject
		if sel and sel:IsA("GuiObject") then
			cursorPos = sel.AbsolutePosition + sel.AbsoluteSize * 0.5
		else
			cursorPos = vp * 0.5
		end
		GuiService.SelectedObject = nil
		pcall(function()
			GuiService.AutoSelectGuiEnabled = false
		end)
		ContextActionService:BindActionAtPriority("UiVirtualCursor", function(_, state, input)
			if input.KeyCode == Enum.KeyCode.Thumbstick1 then
				local p = input.Position
				cursorStick = if state == Enum.UserInputState.End or state == Enum.UserInputState.Cancel
					then Vector2.zero
					else Vector2.new(p.X, -p.Y)
				return Enum.ContextActionResult.Sink
			elseif input.KeyCode == Enum.KeyCode.ButtonA then
				if state == Enum.UserInputState.Begin and hoveredBtn then
					local fn = clickOf[hoveredBtn]
					if fn then
						fn()
					end
					return Enum.ContextActionResult.Sink
				end
				return if hoveredBtn then Enum.ContextActionResult.Sink else Enum.ContextActionResult.Pass
			elseif input.KeyCode == Enum.KeyCode.ButtonB then
				if state == Enum.UserInputState.Begin then
					if #stack > 0 then
						onBack(nil, state)
						if #stack == 0 then
							setCustomCursor(false)
						end
					else
						setCustomCursor(false)
					end
				end
				return Enum.ContextActionResult.Sink
			end
			return Enum.ContextActionResult.Pass
		end, false, 3500, Enum.KeyCode.Thumbstick1, Enum.KeyCode.ButtonA, Enum.KeyCode.ButtonB)
	else
		cursorStick = Vector2.zero
		hoveredBtn = nil
		ContextActionService:UnbindAction("UiVirtualCursor")
		if #stack > 0 then
			task.defer(selectIn, stack[#stack])
		end
	end
end

-- Si se activa el cursor nativo de Roblox (VirtualCursorMode = Enabled), limpiar la selección de caja
-- para que no queden dos indicadores a la vez; al apagarlo con un modal abierto, devolver el foco.
pcall(function()
	GamepadService:GetPropertyChangedSignal("GamepadCursorEnabled"):Connect(function()
		if GamepadService.GamepadCursorEnabled then
			if customCursorOn then
				setCustomCursor(false)
			end
			GuiService.SelectedObject = nil
		elseif #stack > 0 then
			task.defer(selectIn, stack[#stack])
		end
	end)
end)

-- Botón de Vista (ButtonSelect): si el motor no encendió su VirtualCursor (por ejemplo en sesiones
-- donde VirtualCursorMode no esté activo), conmutamos nuestro cursor propio.
UserInputService.InputBegan:Connect(function(input)
	if input.KeyCode == Enum.KeyCode.ButtonSelect and Input.mode() == "gamepad" then
		task.defer(function()
			if not Input.gamepadCursor() then
				setCustomCursor(not customCursorOn)
			end
		end)
	elseif input.KeyCode == Enum.KeyCode.Thumbstick1 then
		leftStickY = input.Position.Y
	elseif input.KeyCode == Enum.KeyCode.DPadUp then
		dpadScrollY = 1
	elseif input.KeyCode == Enum.KeyCode.DPadDown then
		dpadScrollY = -1
	end
end)
UserInputService.InputChanged:Connect(function(input)
	if input.KeyCode == Enum.KeyCode.Thumbstick1 then
		leftStickY = if input.Position.Magnitude < 0.2 then 0 else input.Position.Y
	end
end)
UserInputService.InputEnded:Connect(function(input)
	if input.KeyCode == Enum.KeyCode.Thumbstick1 then
		leftStickY = 0
	elseif input.KeyCode == Enum.KeyCode.DPadUp and dpadScrollY > 0 then
		dpadScrollY = 0
	elseif input.KeyCode == Enum.KeyCode.DPadDown and dpadScrollY < 0 then
		dpadScrollY = 0
	end
end)

RunService.RenderStepped:Connect(function(dt)
	-- 1. Movimiento del cursor propio de respaldo
	if customCursorOn and cursorFrame then
		local cam = workspace.CurrentCamera
		local vp = if cam then cam.ViewportSize else Vector2.new(1280, 720)
		if cursorStick.Magnitude > 0.14 then
			local speed = if hoveredBtn then 420 else 680
			cursorPos = Vector2.new(
				math.clamp(cursorPos.X + cursorStick.X * speed * dt, 8, vp.X - 8),
				math.clamp(cursorPos.Y + cursorStick.Y * speed * dt, 8, vp.Y - 8)
			)
		end
		cursorFrame.Position = UDim2.fromOffset(cursorPos.X, cursorPos.Y)
		local hit = buttonAtCursor(cursorPos)
		if hit ~= hoveredBtn then
			hoveredBtn = hit
			if cursorRing then
				cursorRing.Color = if hit then C.rose else C.ink
				cursorRing.Thickness = if hit then 3.2 else 2.5
			end
			if hit then
				Sfx.play("ui.hover", { volume = 0.25, vary = 0.05 })
				Input.rumble(0.06, 0.02, false)
			end
		end
	end

	-- 2. Desplazamiento de listas (ScrollingFrame) en paneles abiertos
	if #stack == 0 then
		return
	end
	local topModal = stack[#stack]
	local s = scrollerIn(topModal)
	if not s then
		return
	end
	local maxY = math.max(0, s.AbsoluteCanvasSize.Y - s.AbsoluteWindowSize.Y)
	if maxY <= 1 then
		return
	end

	local scrollVel = 0
	-- El stick derecho siempre desplaza cualquier lista abierta
	if math.abs(rightStickY) >= 0.2 then
		scrollVel = rightStickY
	end

	if Ui.isCursorActive() then
		-- Con cursor activo (nativo o propio): la cruceta arriba/abajo o acercar el cursor al borde
		-- superior/inferior de la lista la desplaza suavemente aunque no haya botones.
		if dpadScrollY ~= 0 then
			scrollVel = dpadScrollY * 0.85
		elseif scrollVel == 0 then
			local pos = if customCursorOn
				then cursorPos
				else (UserInputService:GetMouseLocation() - GuiService:GetGuiInset())
			local top = s.AbsolutePosition.Y
			local h = s.AbsoluteWindowSize.Y
			local left = s.AbsolutePosition.X
			local w = s.AbsoluteWindowSize.X
			if pos.X >= left - 24 and pos.X <= left + w + 24 and pos.Y >= top - 16 and pos.Y <= top + h + 16 then
				local zone = math.max(44, h * 0.2)
				if pos.Y < top + zone and leftStickY > 0.15 then
					scrollVel = math.clamp((top + zone - pos.Y) / zone, 0.25, 1)
				elseif pos.Y > top + h - zone and leftStickY < -0.15 then
					scrollVel = -math.clamp((pos.Y - (top + h - zone)) / zone, 0.25, 1)
				end
			end
		end
	elseif Input.mode() == "gamepad" and scrollVel == 0 then
		-- Sin cursor: en paneles de lectura (sin lista de filas, como Notas de Sol o la Carta) o en
		-- los extremos de una lista, el stick izquierdo y la cruceta desplazan directamente.
		local items = selectablesIn(s)
		local dir = if math.abs(leftStickY) >= 0.25 then leftStickY else dpadScrollY * 0.85
		if math.abs(dir) > 0.1 then
			if #items <= 1 then
				scrollVel = dir
			else
				local sel = GuiService.SelectedObject
				if not sel or not sel:IsDescendantOf(topModal) then
					scrollVel = dir
				elseif dir > 0 and sel == items[1] then
					scrollVel = dir * 0.7
				elseif dir < 0 and sel == items[#items] then
					scrollVel = dir * 0.7
				end
			end
		end
	end

	if math.abs(scrollVel) > 0.05 then
		s.CanvasPosition = Vector2.new(s.CanvasPosition.X, math.clamp(s.CanvasPosition.Y - scrollVel * 900 * dt, 0, maxY))
	end
end)

local function sync()
	local open = #stack > 0
	Ui.blockPrompts("modal", open)
	if open then
		ContextActionService:BindActionAtPriority("UiBack", onBack, false, 3000, Enum.KeyCode.ButtonB, Enum.KeyCode.Backspace)
		ContextActionService:BindActionAtPriority("UiTabs", onTab, false, 3000, Enum.KeyCode.ButtonL1, Enum.KeyCode.ButtonR1)
		ContextActionService:BindActionAtPriority("UiScroll", onScrollRight, false, 3000, Enum.KeyCode.Thumbstick2)
	else
		ContextActionService:UnbindAction("UiBack")
		ContextActionService:UnbindAction("UiTabs")
		ContextActionService:UnbindAction("UiScroll")
		rightStickY = 0
		if customCursorOn then
			setCustomCursor(false)
		end
		if Input.gamepadCursor() then
			pcall(GamepadService.DisableGamepadCursor, GamepadService)
		end
	end
end

local function openModal(frame: GuiObject)
	if table.find(stack, frame) then
		return
	end
	pcall(function()
		frame.SelectionGroup = true
		frame.SelectionBehaviorUp = Enum.SelectionBehavior.Stop
		frame.SelectionBehaviorDown = Enum.SelectionBehavior.Stop
		frame.SelectionBehaviorLeft = Enum.SelectionBehavior.Stop
		frame.SelectionBehaviorRight = Enum.SelectionBehavior.Stop
	end)
	table.insert(stack, frame)
	sync()
	local opts = modalOpts[frame]
	if not (opts and opts.silent) then
		Sfx.play("ui.open", { volume = 0.4 })
	end
	local fit = frame:FindFirstChild("Fit")
	if fit and fit:IsA("UIScale") then
		local target = Ui.scale()
		fit.Scale = target * 0.9
		TweenService:Create(fit, TweenInfo.new(0.2, Enum.EasingStyle.Back, Enum.EasingDirection.Out), { Scale = target }):Play()
	end
	task.defer(selectIn, frame)
end

local function closeModal(frame: GuiObject)
	local i = table.find(stack, frame)
	if not i then
		return
	end
	table.remove(stack, i)
	local selected = GuiService.SelectedObject
	if selected and selected:IsDescendantOf(frame) then
		GuiService.SelectedObject = nil
	end
	sync()
	local opts = modalOpts[frame]
	if not (opts and opts.silent) then
		Sfx.play("ui.close", { volume = 0.35 })
	end
	if #stack > 0 then
		task.defer(selectIn, stack[#stack])
	end
end

-- Registra `frame` como modal: entra en la pila cuando se hace visible y sale al ocultarse.
function Ui.modal(frame: GuiObject, opts: ModalOptions?)
	modalOpts[frame] = opts or {}
	frame:GetPropertyChangedSignal("Visible"):Connect(function()
		if frame.Visible then
			openModal(frame)
		else
			closeModal(frame)
		end
	end)
	frame.Destroying:Connect(function()
		closeModal(frame)
	end)
	if frame.Visible then
		openModal(frame)
	end
end

-- Con mando, al cambiar de dispositivo con un panel abierto, elegir su primer botón.
Input.Changed.Event:Connect(function(mode)
	if mode ~= "gamepad" and customCursorOn then
		setCustomCursor(false)
	elseif mode == "gamepad" and #stack > 0 then
		selectIn(stack[#stack])
	end
end)

-- Con mando, elige el primer botón de `root` (lo que aparece después de abrir un modal).
function Ui.selectFirst(root: GuiObject)
	if Input.mode() == "gamepad" and not Ui.isCursorActive() then
		selectIn(root)
	end
end

-- Rehace el contenido de `root` sin perder la selección del mando: vuelve a elegir el botón
-- con el mismo Name (dale nombres únicos a los botones que se rehacen) y reencadena la lista.
function Ui.keepSelection(root: Instance, rebuild: () -> ())
	local selected = GuiService.SelectedObject
	local name = selected and selected:IsDescendantOf(root) and selected.Name
	rebuild()
	if root:IsA("GuiObject") then
		local scroller = scrollerIn(root)
		if scroller then
			Ui.chainList(scroller)
		end
	end
	if Input.mode() == "gamepad" and not Ui.isCursorActive() then
		if name then
			local again = root:FindFirstChild(name, true)
			if again and again:IsA("GuiObject") and again.Selectable and again.Visible then
				GuiService.SelectedObject = again
				return
			end
		end
		if root:IsA("GuiObject") and root.Visible then
			selectIn(root)
		end
	end
end

---------------------------------------------------------------------------------------------
-- Paneles, tarjetas, filas y pestañas
---------------------------------------------------------------------------------------------

-- Tarjeta de papel con contorno de tinta.
function Ui.card(props: { [string]: any }, parent: Instance?): Frame
	props.BackgroundColor3 = props.BackgroundColor3 or C.paper
	props.BorderSizePixel = 0
	local card = Ui.new("Frame", props, parent)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 12) }, card)
	Ui.new("UIStroke", { Color = C.ink, Thickness = 2, ApplyStrokeMode = Enum.ApplyStrokeMode.Border }, card)
	return card
end

-- Ventana de papel con barra de título rosa→lavanda y botón ✕ (B con mando). Centrada, 92 % x 86 %
-- de la pantalla con tope maxSize. Ya es modal. Devuelve (marco, cuerpo): el cuerpo es un
-- ScrollingFrame bajo el título.
function Ui.panel(gui: ScreenGui, title: string, maxSize: Vector2?, opts: ModalOptions?)
	local frame = Ui.new("Frame", {
		Name = "Panel",
		Size = UDim2.fromScale(0.92, 0.86),
		Position = UDim2.fromScale(0.5, 0.5),
		AnchorPoint = Vector2.new(0.5, 0.5),
		BackgroundColor3 = C.paper,
		BorderSizePixel = 0,
		Active = true,
		Visible = false,
	}, gui)
	Ui.new("UISizeConstraint", { MaxSize = maxSize or Vector2.new(460, 440) }, frame)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 18) }, frame)
	Ui.new("UIStroke", { Color = C.ink, Thickness = 2.5, ApplyStrokeMode = Enum.ApplyStrokeMode.Border }, frame)

	local bar = Ui.new("Frame", {
		Name = "TitleBar",
		Size = UDim2.new(1, -14, 0, 42),
		Position = UDim2.fromOffset(7, 7),
		BackgroundColor3 = Color3.new(1, 1, 1),
		BorderSizePixel = 0,
	}, frame)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 12) }, bar)
	Ui.new("UIGradient", { Color = ColorSequence.new(C.pink, C.lavender) }, bar)
	Ui.new("UIStroke", { Color = C.ink, Thickness = 1.5, ApplyStrokeMode = Enum.ApplyStrokeMode.Border }, bar)
	local titleLabel = Ui.label({
		Name = "Title",
		Text = title,
		Size = UDim2.new(1, -110, 1, -10),
		Position = UDim2.fromOffset(14, 5),
		TextXAlignment = Enum.TextXAlignment.Left,
		FontFace = Theme.font.title,
	}, bar)
	Ui.new("UITextSizeConstraint", { MaxTextSize = 26 }, titleLabel)
	Ui.button("X", {
		Name = "Close",
		Size = UDim2.fromOffset(42, 32),
		Position = UDim2.new(1, -6, 0.5, 0),
		AnchorPoint = Vector2.new(1, 0.5),
		BackgroundColor3 = C.rose,
		Modal = true, -- con la cámara en primera persona, libera el ratón
		SelectionOrder = 100, -- con mando se elige antes el contenido
		ZIndex = 3,
	}, bar, function()
		frame.Visible = false
	end)
	Ui.glyph(nil, Enum.KeyCode.ButtonB, {
		Size = UDim2.fromOffset(0, 26),
		AnchorPoint = Vector2.new(1, 0.5),
		Position = UDim2.new(1, -54, 0.5, 0),
	}, bar)

	local body = Ui.new("ScrollingFrame", {
		Name = "Body",
		Size = UDim2.new(1, -22, 1, -64),
		Position = UDim2.fromOffset(11, 56),
		BackgroundTransparency = 1,
		BorderSizePixel = 0,
		ScrollBarThickness = 6,
		ScrollBarImageColor3 = C.rose,
		ScrollingDirection = Enum.ScrollingDirection.Y,
		AutomaticCanvasSize = Enum.AutomaticSize.Y,
		CanvasSize = UDim2.new(),
		Active = true,
		Selectable = false,
	}, frame)
	Ui.new("UIPadding", { PaddingTop = UDim.new(0, 4), PaddingBottom = UDim.new(0, 8), PaddingLeft = UDim.new(0, 4), PaddingRight = UDim.new(0, 8) }, body)
	Ui.fit(frame)
	Ui.modal(frame, opts)
	return frame :: Frame, body :: ScrollingFrame
end

export type RowOptions = {
	title: string,
	desc: string?,
	dim: boolean?, -- apagada: algo que no tienes o no se puede
	height: number?,
	order: number?,
	rich: boolean?,
	button: { text: string, color: Color3?, onClick: () -> (), name: string? }?,
}

-- Fila de lista (tienda, colección, modificadores): título, descripción y un botón opcional.
-- Sin botón de acción, la fila misma es un TextButton seleccionable con el marco rosa: así tanto
-- la cruceta/stick como el cursor del botón de Vista pueden recorrer y desplazar toda la lista.
function Ui.row(parent: Instance, o: RowOptions): GuiObject
	local h = o.height or 58
	local order = o.order or 0
	local hasBtn = o.button ~= nil
	local row = Ui.new(if hasBtn then "Frame" else "TextButton", {
		Name = "Row_" .. tostring(order),
		Size = UDim2.new(1, 0, 0, h),
		LayoutOrder = order,
		BackgroundColor3 = if o.dim then C.paperDim else Color3.new(1, 1, 1),
		BorderSizePixel = 0,
		Active = true,
		Selectable = not hasBtn,
		SelectionImageObject = if not hasBtn then SELECTION else nil,
		Text = if not hasBtn then "" else nil,
		AutoButtonColor = if not hasBtn then false else nil,
	}, parent)
	local stroke = Ui.new("UIStroke", { Color = C.inkSoft, Thickness = 1.5, Transparency = 0.45, ApplyStrokeMode = Enum.ApplyStrokeMode.Border }, row)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 10) }, row)
	if not hasBtn then
		row.SelectionGained:Connect(function()
			stroke.Color = C.rose
			stroke.Transparency = 0
			Sfx.play("ui.select", { volume = 0.22, vary = 0.04 })
			Input.rumble(0.05, 0.02, false)
		end)
		row.SelectionLost:Connect(function()
			stroke.Color = C.inkSoft
			stroke.Transparency = 0.45
		end)
	end
	local w = if o.button then -132 else -16
	local titleLabel = Ui.label({
		Text = o.title,
		RichText = o.rich == true,
		Size = UDim2.new(1, w, 0, 24),
		Position = UDim2.fromOffset(10, 5),
		TextXAlignment = Enum.TextXAlignment.Left,
		FontFace = Theme.font.bodyBold,
		TextColor3 = if o.dim then C.inkSoft else C.ink,
	}, row)
	Ui.new("UITextSizeConstraint", { MaxTextSize = 20 }, titleLabel)
	if o.desc and o.desc ~= "" then
		Ui.label({
			Text = o.desc,
			Size = UDim2.new(1, w, 1, -33),
			Position = UDim2.fromOffset(10, 29),
			TextScaled = false,
			TextSize = Theme.text.small,
			TextWrapped = true,
			TextXAlignment = Enum.TextXAlignment.Left,
			TextYAlignment = Enum.TextYAlignment.Top,
			TextColor3 = C.inkSoft,
		}, row)
	end
	if o.button then
		Ui.button(o.button.text, {
			Name = o.button.name or ("Action_" .. tostring(order)),
			Size = UDim2.new(0, 112, 0, math.min(40, h - 14)),
			Position = UDim2.new(1, -10, 0.5, 0),
			AnchorPoint = Vector2.new(1, 0.5),
			BackgroundColor3 = o.button.color or C.mint,
		}, row, o.button.onClick)
	end
	return row
end

-- Pestañas como separadores de carpeta. LB / RB las cambian mientras `panel` esté arriba (con
-- sus glifos a los lados en mando).
function Ui.tabs(parent: Instance, panel: GuiObject, items: { { id: string, label: string } }, current: string, onSelect: (string) -> (), order: number?): Frame
	local wrap = Ui.new("Frame", { Name = "Tabs", Size = UDim2.new(1, 0, 0, 40), BackgroundTransparency = 1, LayoutOrder = order or 0 }, parent)
	local isPad = Input.mode() == "gamepad"
	local padInset = if isPad then 34 else 0
	local bar = Ui.new("Frame", {
		Name = "TabButtons",
		Size = UDim2.new(1, -padInset * 2, 1, 0),
		Position = UDim2.fromOffset(padInset, 0),
		BackgroundTransparency = 1,
	}, wrap)
	Ui.new("UIListLayout", { FillDirection = Enum.FillDirection.Horizontal, Padding = UDim.new(0, 6), VerticalAlignment = Enum.VerticalAlignment.Center }, bar)
	Ui.glyph(nil, Enum.KeyCode.ButtonL1, { Size = UDim2.fromOffset(0, 24), Position = UDim2.new(0, 0, 0.5, 0), AnchorPoint = Vector2.new(0, 0.5) }, wrap)
	Ui.glyph(nil, Enum.KeyCode.ButtonR1, { Size = UDim2.fromOffset(0, 24), Position = UDim2.new(1, 0, 0.5, 0), AnchorPoint = Vector2.new(1, 0.5) }, wrap)
	local conn = Input.Changed.Event:Connect(function(m)
		local inset = if m == "gamepad" then 34 else 0
		bar.Size = UDim2.new(1, -inset * 2, 1, 0)
		bar.Position = UDim2.fromOffset(inset, 0)
	end)
	wrap.Destroying:Connect(function()
		conn:Disconnect()
	end)
	local ids = {}
	for i, t in items do
		table.insert(ids, t.id)
		Ui.button(t.label, {
			Name = "tab_" .. t.id,
			Size = UDim2.new(1 / #items, -6, 1, -4),
			LayoutOrder = i,
			SelectionOrder = 50,
			BackgroundColor3 = if t.id == current then C.rose else C.lavender,
		}, bar, function()
			onSelect(t.id)
		end)
	end
	tabsOf[panel] = { ids = ids, current = current, onSelect = onSelect }
	return wrap
end

function Ui.money(n: number): string
	return "$" .. tostring(math.floor(n))
end

-- Fuentes: se precargan al arrancar. Un texto con AutomaticSize que se mide antes de que llegue su
-- fuente se queda con el tamaño de la de respaldo y se sale de su tarjeta (le pasaba a la primera
-- carta del día). Lo que se muestra con AutomaticSize espera a Ui.fontsReady().
local fontsLoaded = false
local fontsDone = Instance.new("BindableEvent")
task.spawn(function()
	local labels = {}
	for _, face in Theme.font do
		table.insert(labels, Ui.new("TextLabel", { FontFace = face, Text = "Aa" }))
	end
	pcall(ContentProvider.PreloadAsync, ContentProvider, labels)
	fontsLoaded = true
	fontsDone:Fire()
end)

-- Espera (solo la primera vez) a que las fuentes del tema estén cargadas.
function Ui.fontsReady()
	if not fontsLoaded then
		fontsDone.Event:Wait()
	end
end

return Ui
