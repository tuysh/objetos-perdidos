-- Interfaz (docs/direccion-arte.md, sección 8): utilidades y componentes con el tema.
--   Ui.new / Ui.screen / Ui.label / Ui.button / Ui.panel / Ui.money      la API de siempre
--   Ui.card / Ui.row / Ui.tabs / Ui.glyph / Ui.hint / Ui.fit / Ui.keepSelection
--
-- Paneles modales: un panel visible (Ui.panel, o cualquier marco registrado con Ui.modal) entra
-- en la pila. Mientras haya uno: B / Retroceso cierra el de arriba, LB / RB cambian sus pestañas,
-- con mando se elige solo su primer botón, el ratón queda libre y los prompts del mundo se apagan.
-- Lo que no es un panel pero tampoco quiere prompts (el diálogo) usa Ui.blockPrompts.
-- Solo para el cliente.
local ContextActionService = game:GetService("ContextActionService")
local GuiService = game:GetService("GuiService")
local Players = game:GetService("Players")
local ProximityPromptService = game:GetService("ProximityPromptService")
local TweenService = game:GetService("TweenService")

local Theme = require(script.Parent.Theme)
local Input = require(script.Parent.Input)
local Sfx = require(script.Parent.Sfx)

local Ui = {}

local C = Theme.color

-- Compatibilidad: los colores de antes ahora son papel y tinta.
Ui.PANEL = C.paper
Ui.ROW = C.paperDim
Ui.ACCENT = C.rose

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
		press(scale, 1.06)
		Sfx.play("ui.select", { volume = 0.3, vary = 0.04 })
	end)
	button.SelectionLost:Connect(function()
		press(scale, 1)
	end)
	button.Activated:Connect(function()
		Sfx.play("ui.click", { volume = 0.45, vary = 0.04 })
		onClick()
	end)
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
-- Modales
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

-- Apaga (on = true) los prompts del mundo mientras `key` lo pida.
function Ui.blockPrompts(key: string, on: boolean)
	blocks[key] = if on then true else nil
	ProximityPromptService.Enabled = next(blocks) == nil
end

function Ui.isModalOpen(): boolean
	return #stack > 0
end

local function selectIn(frame: GuiObject)
	local opts = modalOpts[frame]
	if Input.mode() ~= "gamepad" or not frame.Visible or not frame.Parent or (opts and opts.select == false) then
		return
	end
	local current = GuiService.SelectedObject
	if current and current:IsDescendantOf(frame) then
		return
	end
	pcall(GuiService.Select, GuiService, frame)
end

local function onBack(_, state: Enum.UserInputState)
	local frame = stack[#stack]
	if state ~= Enum.UserInputState.Begin or not frame then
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

local function onTab(_, state: Enum.UserInputState, input: InputObject)
	local frame = stack[#stack]
	local t = frame and tabsOf[frame]
	if state ~= Enum.UserInputState.Begin or not t or #t.ids < 2 then
		return Enum.ContextActionResult.Pass
	end
	local i = table.find(t.ids, t.current) or 1
	i = (i - 1 + (if input.KeyCode == Enum.KeyCode.ButtonL1 then -1 else 1)) % #t.ids + 1
	Sfx.play("ui.tab", { volume = 0.4 })
	t.onSelect(t.ids[i])
	return Enum.ContextActionResult.Sink
end

local function sync()
	local open = #stack > 0
	Ui.blockPrompts("modal", open)
	if open then
		ContextActionService:BindActionAtPriority("UiBack", onBack, false, 3000, Enum.KeyCode.ButtonB, Enum.KeyCode.Backspace)
		ContextActionService:BindActionAtPriority("UiTabs", onTab, false, 3000, Enum.KeyCode.ButtonL1, Enum.KeyCode.ButtonR1)
	else
		ContextActionService:UnbindAction("UiBack")
		ContextActionService:UnbindAction("UiTabs")
	end
end

local function openModal(frame: GuiObject)
	if table.find(stack, frame) then
		return
	end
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
	if mode == "gamepad" and #stack > 0 then
		selectIn(stack[#stack])
	end
end)

-- Con mando, elige el primer botón de `root` (lo que aparece después de abrir un modal).
function Ui.selectFirst(root: GuiObject)
	if Input.mode() == "gamepad" then
		pcall(GuiService.Select, GuiService, root)
	end
end

-- Rehace el contenido de `root` sin perder la selección del mando: vuelve a elegir el botón
-- con el mismo Name (dale nombres únicos a los botones que se rehacen).
function Ui.keepSelection(root: Instance, rebuild: () -> ())
	local selected = GuiService.SelectedObject
	local name = selected and selected:IsDescendantOf(root) and selected.Name
	rebuild()
	if name and Input.mode() == "gamepad" then
		local again = root:FindFirstChild(name, true)
		if again and again:IsA("GuiObject") and again.Selectable and again.Visible then
			GuiService.SelectedObject = again
		else
			pcall(GuiService.Select, GuiService, root)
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
	Ui.button("✕", {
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
		Selectable = false,
	}, frame)
	Ui.new("UIPadding", { PaddingTop = UDim.new(0, 4), PaddingBottom = UDim.new(0, 8), PaddingLeft = UDim.new(0, 4), PaddingRight = UDim.new(0, 8) }, body)
	Ui.fit(frame)
	Ui.modal(frame, opts)
	return frame, body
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
function Ui.row(parent: Instance, o: RowOptions): Frame
	local h = o.height or 58
	local row = Ui.new("Frame", {
		Name = "Row",
		Size = UDim2.new(1, 0, 0, h),
		LayoutOrder = o.order or 0,
		BackgroundColor3 = if o.dim then C.paperDim else Color3.new(1, 1, 1),
		BorderSizePixel = 0,
	}, parent)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 10) }, row)
	Ui.new("UIStroke", { Color = C.inkSoft, Thickness = 1.5, Transparency = 0.45 }, row)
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
			Name = o.button.name or "Action",
			Size = UDim2.new(0, 112, 0, math.min(40, h - 14)),
			Position = UDim2.new(1, -10, 0.5, 0),
			AnchorPoint = Vector2.new(1, 0.5),
			BackgroundColor3 = o.button.color or C.mint,
		}, row, o.button.onClick)
	end
	return row
end

-- Pestañas como separadores de carpeta. LB / RB las cambian mientras `panel` esté arriba.
function Ui.tabs(parent: Instance, panel: GuiObject, items: { { id: string, label: string } }, current: string, onSelect: (string) -> (), order: number?): Frame
	local bar = Ui.new("Frame", { Name = "Tabs", Size = UDim2.new(1, 0, 0, 40), BackgroundTransparency = 1, LayoutOrder = order or 0 }, parent)
	Ui.new("UIListLayout", { FillDirection = Enum.FillDirection.Horizontal, Padding = UDim.new(0, 6), VerticalAlignment = Enum.VerticalAlignment.Center }, bar)
	local ids = {}
	for i, t in items do
		table.insert(ids, t.id)
		Ui.button(t.label, {
			Name = "tab_" .. t.id,
			Size = UDim2.new(1 / #items, -6, 1, -4),
			LayoutOrder = i,
			BackgroundColor3 = if t.id == current then C.rose else C.lavender,
		}, bar, function()
			onSelect(t.id)
		end)
	end
	tabsOf[panel] = { ids = ids, current = current, onSelect = onSelect }
	return bar
end

function Ui.money(n: number): string
	return "$" .. tostring(math.floor(n))
end

return Ui
