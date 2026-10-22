-- Barra de herramientas propia (la mochila de Roblox está apagada, ver Common.Shell): la pala,
-- las velas y las vendas, cada una en 3D dentro de su ranura con cuántas quedan.
--   Elegir: 1 · 2 · 3 (otra vez = guardarla) · LB / RB con mando · tocar la ranura
--   Usar:   clic (la herramienta de siempre) · RT con mando · el botón redondo en táctil
-- Al aparecer, la pala ya está en la mano: cavar es lo que más se hace.
local ContextActionService = game:GetService("ContextActionService")
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage.Shared.Config)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local ItemsLook = require(ReplicatedStorage.Shared.Appearances.Items)
local DigLook = require(ReplicatedStorage.Shared.Appearances.Dig)
local Theme = require(ReplicatedStorage.Common.Theme)
local Input = require(ReplicatedStorage.Common.Input)
local Ui = require(ReplicatedStorage.Common.Ui)
local Sfx = require(ReplicatedStorage.Common.Sfx)

local player = Players.LocalPlayer
local Hotbar = {}

local C = Theme.color
local SLOT = 66
local KEYS = { Enum.KeyCode.One, Enum.KeyCode.Two, Enum.KeyCode.Three }
local USE_LABEL = Lines.hotbar.use

type Slot = { kind: string, frame: Frame, count: TextLabel, model: Model, stroke: UIStroke, rt: GuiObject }
local slots: { Slot } = {}
local useButton: TextButton
local rtHeld = false

local function humanoid(): Humanoid?
	local character = player.Character
	local h = character and character:FindFirstChildOfClass("Humanoid")
	return if h and h.Health > 0 then h else nil
end

local function isKind(tool: Instance, kind: string): boolean
	return tool:IsA("Tool") and (if kind == "Pala" then tool.Name == "Pala" else tool:GetAttribute("Consumable") == kind)
end

local function toolFor(kind: string): Tool?
	for _, container in { player.Character, player:FindFirstChildOfClass("Backpack") } do
		if container then
			for _, t in container:GetChildren() do
				if isKind(t, kind) then
					return t :: Tool
				end
			end
		end
	end
	return nil
end

local function equipped(): Tool?
	local character = player.Character
	return character and character:FindFirstChildOfClass("Tool")
end

local function equip(kind: string, toggle: boolean)
	local h = humanoid()
	local tool = toolFor(kind)
	if not h or not tool then
		Sfx.play("ui.error", { volume = 0.35 })
		return
	end
	if tool.Parent == h.Parent then
		if toggle then
			h:UnequipTools()
			Sfx.play("ui.back", { volume = 0.3 })
		end
		return
	end
	h:EquipTool(tool)
	Sfx.play("ui.tab", { volume = 0.4 })
end

local function use()
	local tool = equipped()
	if not tool then
		equip("Pala", false)
		task.defer(function()
			local t = equipped()
			if t then
				t:Activate()
			end
		end)
		return
	end
	tool:Activate()
end

-- Modelito de cada cosa para su ranura (girando cuando está en la mano).
local function iconModel(kind: string): Model
	local model = Instance.new("Model")
	if kind == "Pala" then
		local shovel = DigLook.shovel("Icono")
		for _, p in shovel:GetDescendants() do
			if p:IsA("BasePart") then
				p.Anchored = true
				p.Parent = model
			end
		end
		shovel:Destroy()
		model.WorldPivot = CFrame.Angles(0, 0, math.rad(35))
		model:PivotTo(CFrame.Angles(0, 0, math.rad(35)))
	else
		local built = ItemsLook.build(kind, CFrame.identity, 2.2, nil)
		for _, p in built:GetChildren() do
			p.Parent = model
		end
		built:Destroy()
		model.WorldPivot = CFrame.new((model:GetBoundingBox()).Position)
	end
	return model
end

local function makeSlot(parent: Instance, i: number, kind: string): Slot
	local frame = Ui.card({ Name = "Slot" .. i, Size = UDim2.fromOffset(SLOT, SLOT), LayoutOrder = i }, parent)
	local stroke = frame:FindFirstChildOfClass("UIStroke") :: UIStroke
	local view = Ui.new("ViewportFrame", {
		Size = UDim2.new(1, -8, 1, -8),
		Position = UDim2.fromOffset(4, 4),
		BackgroundTransparency = 1,
		Ambient = Color3.fromRGB(200, 190, 200),
		LightColor = Color3.fromRGB(255, 245, 235),
		LightDirection = Vector3.new(-1, -1, -1),
	}, frame)
	local model = iconModel(kind)
	model.Parent = view
	local cf, size = model:GetBoundingBox()
	local camera = Ui.new("Camera", { FieldOfView = 30 }, view)
	local dist = size.Magnitude / (2 * math.tan(math.rad(15))) * 0.9
	camera.CFrame = CFrame.lookAt(cf.Position + Vector3.new(0.55, 0.45, -1).Unit * dist, cf.Position)
	view.CurrentCamera = camera
	local count = Ui.label({
		Size = UDim2.fromOffset(32, 18),
		Position = UDim2.new(1, -4, 1, -3),
		AnchorPoint = Vector2.new(1, 1),
		TextXAlignment = Enum.TextXAlignment.Right,
		FontFace = Theme.font.bodyBold,
		ZIndex = 3,
	}, frame)
	Ui.glyph(KEYS[i], nil, { Size = UDim2.fromOffset(0, 20), Position = UDim2.fromOffset(-6, -6), ZIndex = 4 }, frame)
	local rt = Ui.glyph(nil, Enum.KeyCode.ButtonR2, { Size = UDim2.fromOffset(0, 20), Position = UDim2.new(1, 6, 0, -6), AnchorPoint = Vector2.new(1, 0), ZIndex = 4 }, frame)
	local hit = Ui.new("TextButton", { Text = "", Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, ZIndex = 5, Selectable = true, SelectionImageObject = Ui.SELECTION }, frame)
	Ui.bindClick(hit, function()
		equip(kind, Input.mode() ~= "touch")
	end)
	return { kind = kind, frame = frame, count = count, model = model, stroke = stroke, rt = rt }
end

local function refresh()
	local current = equipped()
	local isPad = Input.mode() == "gamepad"
	for _, s in slots do
		local have = toolFor(s.kind) ~= nil
		local on = current ~= nil and isKind(current, s.kind)
		local n = if s.kind == "Pala" then nil else (player:GetAttribute("Item_" .. s.kind) or 0)
		s.count.Text = if n then "×" .. n else ""
		s.frame.BackgroundColor3 = if on then C.butter elseif have then C.paper else C.paperDim
		s.stroke.Color = if on then C.rose else C.ink
		s.stroke.Thickness = if on then 3 else 2
		s.frame.BackgroundTransparency = if have then 0 else 0.35
		s.rt.Visible = isPad and on
	end
	if useButton then
		local tool = current
		useButton.Text = if tool and tool.Name == "Pala" then USE_LABEL.dig elseif tool and tool:GetAttribute("Consumable") == "Vela" then USE_LABEL.candle elseif tool then USE_LABEL.bandage else USE_LABEL.dig
		useButton.Visible = Input.mode() == "touch" and humanoid() ~= nil
	end
end

local function cycle(dir: number)
	local owned = {}
	for _, s in slots do
		if toolFor(s.kind) then
			table.insert(owned, s.kind)
		end
	end
	if #owned == 0 then
		return
	end
	local current = equipped()
	local i = 0
	for k, kind in owned do
		if current and isKind(current, kind) then
			i = k
		end
	end
	equip(owned[(i - 1 + dir) % #owned + 1], false)
end

local function autoEquip(character: Model)
	local backpack = player:WaitForChild("Backpack", 10)
	local shovel = backpack and backpack:WaitForChild("Pala", 10)
	local h = character:WaitForChild("Humanoid", 10)
	if shovel and h and h:IsA("Humanoid") and character.Parent and not character:FindFirstChildOfClass("Tool") then
		h:EquipTool(shovel :: Tool)
	end
end

function Hotbar.start()
	local gui = Ui.screen("Hotbar")
	gui.DisplayOrder = 5
	local bar = Ui.new("Frame", {
		Size = UDim2.fromOffset(3 * SLOT + 2 * 10, SLOT),
		Position = UDim2.new(0.5, 0, 1, if Input.tenFoot() then -20 else -14),
		AnchorPoint = Vector2.new(0.5, 1),
		BackgroundTransparency = 1,
	}, gui)
	Ui.fit(bar)
	Ui.new("UIListLayout", { FillDirection = Enum.FillDirection.Horizontal, Padding = UDim.new(0, 10), SortOrder = Enum.SortOrder.LayoutOrder }, bar)
	local kinds = { "Pala" }
	for _, id in Config.CONSUMABLE_ORDER do
		table.insert(kinds, id)
	end
	for i, kind in kinds do
		slots[i] = makeSlot(bar, i, kind)
	end
	Ui.glyph(nil, Enum.KeyCode.ButtonL1, { Size = UDim2.fromOffset(0, 26), Position = UDim2.new(0, -10, 0.5, 0), AnchorPoint = Vector2.new(1, 0.5) }, bar)
	Ui.glyph(nil, Enum.KeyCode.ButtonR1, { Size = UDim2.fromOffset(0, 26), Position = UDim2.new(1, 10, 0.5, 0), AnchorPoint = Vector2.new(0, 0.5) }, bar)

	-- Táctil: un botón grande para usar lo que tienes en la mano
	useButton = Ui.button(USE_LABEL.dig, {
		Name = "Use",
		Size = UDim2.fromOffset(96, 96),
		Position = UDim2.new(1, -24, 1, -150),
		AnchorPoint = Vector2.new(1, 1),
		BackgroundColor3 = C.butter,
		Visible = false,
	}, gui, use)
	local round = useButton:FindFirstChildOfClass("UICorner")
	if round then
		round.CornerRadius = UDim.new(0.5, 0)
	end
	Ui.fit(useButton)

	ContextActionService:BindAction("HotbarKeys", function(_, state, input)
		if state == Enum.UserInputState.Begin then
			local i = table.find(KEYS, input.KeyCode)
			if i and slots[i] then
				equip(slots[i].kind, true)
			end
		end
		return Enum.ContextActionResult.Pass
	end, false, table.unpack(KEYS))
	ContextActionService:BindAction("HotbarCycle", function(_, state, input)
		if state ~= Enum.UserInputState.Begin or Ui.isModalOpen() or not humanoid() then
			return Enum.ContextActionResult.Pass
		end
		Input.rumble(0.12, 0.035, false)
		cycle(if input.KeyCode == Enum.KeyCode.ButtonL1 then -1 else 1)
		return Enum.ContextActionResult.Sink
	end, false, Enum.KeyCode.ButtonL1, Enum.KeyCode.ButtonR1)
	ContextActionService:BindAction("HotbarUse", function(_, state)
		if state == Enum.UserInputState.End or state == Enum.UserInputState.Cancel then
			rtHeld = false
			return Enum.ContextActionResult.Pass
		end
		if state ~= Enum.UserInputState.Begin or Ui.isModalOpen() or not humanoid() then
			return Enum.ContextActionResult.Pass
		end
		rtHeld = true
		use()
		task.spawn(function()
			while rtHeld do
				task.wait(0.42)
				if not rtHeld or Ui.isModalOpen() or not humanoid() then
					break
				end
				local t = equipped()
				if t and t.Name == "Pala" then
					t:Activate()
				else
					break
				end
			end
		end)
		return Enum.ContextActionResult.Sink
	end, false, Enum.KeyCode.ButtonR2)

	local function watch(container: Instance?)
		if container then
			container.ChildAdded:Connect(refresh)
			container.ChildRemoved:Connect(refresh)
		end
	end
	player.CharacterAdded:Connect(function(character)
		watch(character)
		task.spawn(autoEquip, character)
		task.defer(refresh)
	end)
	player.ChildAdded:Connect(function(child)
		if child:IsA("Backpack") then
			watch(child)
			task.defer(refresh)
		end
	end)
	watch(player:FindFirstChildOfClass("Backpack"))
	if player.Character then
		watch(player.Character)
		task.spawn(autoEquip, player.Character)
	end
	player.AttributeChanged:Connect(function(name)
		if string.sub(name, 1, 5) == "Item_" then
			refresh()
		end
	end)
	Input.Changed.Event:Connect(refresh)
	refresh()

	-- La cosa que tienes en la mano gira despacio en su ranura
	RunService.RenderStepped:Connect(function()
		local current = equipped()
		for _, s in slots do
			if current and isKind(current, s.kind) then
				s.model:PivotTo(s.model:GetPivot() * CFrame.Angles(0, 0.02, 0))
			end
		end
	end)
end

return Hotbar
