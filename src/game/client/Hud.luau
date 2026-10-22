-- Interfaz de la partida (docs/direccion-arte.md, sección 8), en tarjetas de papel:
--   arriba al centro   DÍA/NOCHE N, el reloj y el tiempo que queda; abajo, la carta del día y
--                      las condiciones de la noche
--   arriba izquierda   dinero, mochila, las 8 cosas de Sol (las entregadas, llenas), lo que cargas
--                      (objetos perdidos, una parte del refugio, el bulto de alguien) y el bote
--   arriba derecha     vida (la barra de Roblox está apagada), grietas y racha
--   abajo              avisos (sobre la barra de herramientas) y el detector (de color según la
--                      rareza desde el nivel 2)
-- Encima de todo: grietas dibujadas en la pantalla y el aviso de quemadura del día que no termina.
local Players = game:GetService("Players")
local Lighting = game:GetService("Lighting")
local HttpService = game:GetService("HttpService")
local TweenService = game:GetService("TweenService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local EventCopy = require(ReplicatedStorage.Shared.Story.EventCopy)
local Theme = require(ReplicatedStorage.Common.Theme)
local Input = require(ReplicatedStorage.Common.Input)
local Ui = require(ReplicatedStorage.Common.Ui)
local Sfx = require(ReplicatedStorage.Common.Sfx)

local player = Players.LocalPlayer
local Hud = {}

local C = Theme.color
local T = Lines.hud
local TIER_COLOR = {
	common = Color3.fromRGB(110, 200, 140),
	uncommon = Color3.fromRGB(110, 160, 240),
	rare = Color3.fromRGB(190, 120, 240),
	lost = Color3.fromRGB(240, 190, 70),
}

local intensity, tier = 0, nil
local toasts, cracks, burn
local toastCount = 0
local ui: { [string]: any } = {} -- referencias a lo que refresh() actualiza

local function attr(name: string): number
	local value = player:GetAttribute(name)
	return if typeof(value) == "number" then value else 0
end

-- Aviso breve sobre la barra de herramientas. `accent` pinta la tira de la izquierda.
function Hud.toast(text: string, accent: Color3?)
	toastCount += 1
	local card = Ui.card({
		Size = UDim2.new(1, 0, 0, 0),
		AutomaticSize = Enum.AutomaticSize.Y,
		LayoutOrder = toastCount,
	}, toasts)
	Ui.new("Frame", { Size = UDim2.new(0, 6, 1, 0), BackgroundColor3 = accent or C.lavender, BorderSizePixel = 0 }, card)
	local label = Ui.label({
		Text = text,
		Size = UDim2.new(1, -24, 0, 0),
		AutomaticSize = Enum.AutomaticSize.Y,
		Position = UDim2.fromOffset(16, 0),
		TextScaled = false,
		TextSize = Theme.text.body,
		TextWrapped = true,
		TextXAlignment = Enum.TextXAlignment.Left,
	}, card)
	Ui.new("UIPadding", { PaddingTop = UDim.new(0, 7), PaddingBottom = UDim.new(0, 7) }, label)
	local scale = Ui.new("UIScale", { Scale = 0.85 }, card)
	TweenService:Create(scale, TweenInfo.new(0.2, Enum.EasingStyle.Back), { Scale = 1 }):Play()
	task.delay(4.5, function()
		local out = TweenService:Create(scale, TweenInfo.new(0.15), { Scale = 0 })
		out.Completed:Connect(function()
			card:Destroy()
		end)
		out:Play()
	end)
	local list = {}
	for _, child in toasts:GetChildren() do
		if child:IsA("Frame") then
			table.insert(list, child)
		end
	end
	if #list > 4 then
		list[1]:Destroy()
	end
end

local function onDigResult(kind, data)
	if typeof(kind) ~= "string" then
		return
	end
	data = if typeof(data) == "table" then data else {}
	if kind == "progress" then
		Input.rumble(0.22, 0.06, false)
		Hud.toast(string.format(T.digging, tonumber(data.hits) or 0, tonumber(data.need) or Config.DIG_HITS), C.sky)
	elseif kind == "empty" then
		Input.rumble(0.14, 0.05, false)
		Hud.toast(T.empty, C.paperDim)
	elseif kind == "dug" then
		Input.rumble(0.14, 0.05, false)
		Hud.toast(T.dug, C.paperDim)
	elseif kind == "common" then
		local t = tostring(data.tier or "common")
		Input.rumble(if t == "rare" then 0.42 else 0.3, 0.11, t == "rare")
		Hud.toast(string.format(T.found, tostring(data.name or "?"), Ui.money(tonumber(data.value) or 0)), TIER_COLOR[t] or TIER_COLOR.common)
	elseif kind == "lost" then
		Sfx.play("ui.lost", { volume = 0.7 })
		Input.rumble(0.65, 0.25, true)
		Hud.toast(string.format(T.lost, tostring(data.name or "?")), TIER_COLOR.lost)
		if data.desc then
			Hud.toast(tostring(data.desc), C.butter)
		end
	elseif kind == "bagfull" then
		Sfx.play("bag.full", { volume = 0.6 })
		Input.rumble(0.45, 0.14, true)
		Hud.toast(T.bagfull, C.danger)
	end
end

-- Grietas en la pantalla: una línea quebrada por grieta, desde una esquina.
local function drawCracks(n: number)
	cracks:ClearAllChildren()
	local corners = { { 0, 0, 35 }, { 1, 0, 145 }, { 0, 1, -35 }, { 1, 1, -145 }, { 0.5, 0, 90 } }
	for i = 1, math.min(n, #corners) do
		local c = corners[i]
		local x, y, rot = c[1], c[2], c[3]
		for k = 0, 3 do
			local seg = Ui.new("Frame", {
				AnchorPoint = Vector2.new(0, 0.5),
				Position = UDim2.new(x, (if x == 1 then -1 else 1) * k * 38, y, (if y == 1 then -1 else 1) * k * 30),
				Size = UDim2.fromOffset(60 - k * 8, 2),
				Rotation = rot + (k % 2 == 0 and 14 or -18),
				BackgroundColor3 = Color3.fromRGB(255, 255, 255),
				BackgroundTransparency = 0.35,
				BorderSizePixel = 0,
				Active = false,
			}, cracks)
			Ui.new("UIStroke", { Color = Color3.fromRGB(40, 0, 20), Thickness = 1, Transparency = 0.4 }, seg)
		end
	end
end

local function clockText(): string
	local t = Lighting.ClockTime
	return string.format("%d:%02d", math.floor(t), math.floor((t % 1) * 60))
end

-- Línea de la tarjeta de la izquierda: un iconito y su texto.
-- `icon`: un carácter ("$") o un icono de Ui.icon ("bag")
local function statLine(parent: Instance, order: number, icon: string, iconColor: Color3): TextLabel
	local row = Ui.new("Frame", { Size = UDim2.new(1, 0, 0, 22), BackgroundTransparency = 1, LayoutOrder = order }, parent)
	if #icon == 1 then
		Ui.label({ Text = icon, Size = UDim2.fromOffset(20, 22), TextColor3 = iconColor, FontFace = Theme.font.bodyBold }, row)
	else
		Ui.icon(icon, 17, iconColor, row).Position = UDim2.fromOffset(10, 11)
	end
	return Ui.label({
		Size = UDim2.new(1, -26, 1, 0),
		Position = UDim2.fromOffset(26, 0),
		TextXAlignment = Enum.TextXAlignment.Left,
		TextScaled = false,
		TextSize = Theme.text.body,
		FontFace = Theme.font.bodyBold,
	}, row)
end

local function refresh()
	local phase = workspace:GetAttribute("Phase")
	local day = workspace:GetAttribute("DayNumber") or 1
	local ends = workspace:GetAttribute("PhaseEnds")
	local leftS = if typeof(ends) == "number" then math.max(0, math.floor(ends - workspace:GetServerTimeNow())) else 0
	local night = phase == "Night"
	local dusk = workspace:GetAttribute("Dusk") == true

	-- Fase: el papel se pone de noche al anochecer
	ui.phase.BackgroundColor3 = if night then C.night elseif dusk then C.peach else C.paper
	ui.title.TextColor3 = if night then C.moon else C.ink
	ui.title.Text = string.format(if night then T.night else T.day, day) .. (if dusk then "  ·  " .. T.dusk else "")
	ui.clock.TextColor3 = if night then C.lavender else C.inkSoft
	ui.clock.Text = string.format("%s   ·   %d:%02d", clockText(), leftS // 60, leftS % 60)
	ui.sun.Visible, ui.moon.Visible = not night, night
	ui.sun.BackgroundColor3 = if dusk then Color3.fromRGB(255, 150, 120) else C.butter

	local event = workspace:GetAttribute("DayEvent")
	local card = type(event) == "string" and EventCopy.cards[event]
	local conds = workspace:GetAttribute("NightModText")
	local bits = {}
	if card then
		table.insert(bits, card.name)
	end
	if type(conds) == "string" and conds ~= "" then
		table.insert(bits, conds)
	end
	ui.info.Text = table.concat(bits, "   ·   ")
	ui.info.Parent.Visible = #bits > 0

	-- Lo tuyo
	ui.money.Text = Ui.money(attr("Money"))
	ui.bag.Text = string.format(T.bagShort, attr("BagCount"), attr("BagCap"), Ui.money(attr("BagValue")))
	local delivered = workspace:GetAttribute("Delivered") or 0
	for i, dot in ui.solDots do
		dot.BackgroundColor3 = if i <= delivered then C.butter else C.paperDim
	end
	local extra = {}
	local ok, carried = pcall(HttpService.JSONDecode, HttpService, player:GetAttribute("Carried") or "[]")
	if ok and type(carried) == "table" and #carried > 0 then
		local names = {}
		for _, id in carried do
			local item = Config.getLostItem(id)
			table.insert(names, item and item.name or id)
		end
		table.insert(extra, string.format(T.carrying, table.concat(names, ", ")))
	end
	local part = player:GetAttribute("CarryPart")
	if type(part) == "string" and Config.REFUGE_PARTS[part] then
		table.insert(extra, string.format(T.carryPart, Config.REFUGE_PARTS[part].name))
	end
	if player:GetAttribute("CarryBundle") then
		table.insert(extra, T.carryBundle)
	end
	local pot = workspace:GetAttribute("Pot") or 0
	if pot > 0 then
		table.insert(extra, string.format(T.pot, Ui.money(pot)))
	end
	ui.extra.Text = table.concat(extra, "\n")
	ui.extra.Visible = #extra > 0

	-- Vida, grietas y racha
	local humanoid = player.Character and player.Character:FindFirstChildOfClass("Humanoid")
	local hp = if humanoid and humanoid.MaxHealth > 0 then math.clamp(humanoid.Health / humanoid.MaxHealth, 0, 1) else 0
	ui.hpFill.Size = UDim2.fromScale(hp, 1)
	ui.hpFill.BackgroundColor3 = if hp < 0.3 then C.danger else C.rose
	Ui.tint(ui.heart, if hp < 0.3 and os.clock() % 0.6 < 0.3 then C.danger else C.rose)
	-- grietas: un rombo lleno por cada una, apagado por las que faltan
	local g, gmax = attr("Grietas"), math.max(1, attr("GrietasMax"))
	if ui.cracksKey ~= g .. "/" .. gmax then
		ui.cracksKey = g .. "/" .. gmax
		for _, c in ui.cracks:GetChildren() do
			if c:IsA("GuiObject") then
				c:Destroy()
			end
		end
		for i = 1, gmax do
			local d = Ui.icon("diamond", 14, C.rose, ui.cracks)
			d.LayoutOrder = i
			if i > g then
				Ui.tint(d, C.inkSoft, 0.65)
			end
		end
	end
	ui.streak.Text = string.format(T.streak, attr("Streak"))

	ui.detector.Visible = intensity > 0
	ui.detectorFill.Size = UDim2.fromScale(intensity, 1)
	ui.detectorFill.BackgroundColor3 = tier and TIER_COLOR[tier] or TIER_COLOR.common
	burn.Visible = player:GetAttribute("Burning") == true
end

local function build(gui: ScreenGui)
	local ten = Input.tenFoot()
	-- Fase y reloj
	local phase = Ui.card({ Size = UDim2.fromOffset(330, 58), Position = UDim2.new(0.5, 0, 0, if ten then 14 else 8), AnchorPoint = Vector2.new(0.5, 0) }, gui)
	ui.phase = phase
	Ui.fit(phase)
	local sun = Ui.new("Frame", { Size = UDim2.fromOffset(30, 30), Position = UDim2.new(0, 14, 0.5, 0), AnchorPoint = Vector2.new(0, 0.5), BackgroundColor3 = C.butter }, phase)
	Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, sun)
	Ui.new("UIStroke", { Color = C.ink, Thickness = 2 }, sun)
	ui.sun = sun
	local moon = Ui.new("Frame", { Size = UDim2.fromOffset(30, 30), Position = UDim2.new(0, 14, 0.5, 0), AnchorPoint = Vector2.new(0, 0.5), BackgroundColor3 = C.moon, Visible = false }, phase)
	Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, moon)
	local bite = Ui.new("Frame", { Size = UDim2.fromOffset(24, 24), Position = UDim2.fromOffset(11, -3), BackgroundColor3 = C.night }, moon)
	Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, bite)
	ui.moon = moon
	ui.title = Ui.label({ Size = UDim2.new(1, -66, 0, 28), Position = UDim2.fromOffset(56, 6), FontFace = Theme.font.title, TextXAlignment = Enum.TextXAlignment.Left }, phase)
	ui.clock = Ui.label({ Size = UDim2.new(1, -66, 0, 16), Position = UDim2.fromOffset(56, 35), FontFace = Theme.font.bodyBold, TextXAlignment = Enum.TextXAlignment.Left, TextColor3 = C.inkSoft }, phase)
	local infoCard = Ui.card({ Size = UDim2.new(1, 20, 0, 26), Position = UDim2.new(0.5, 0, 1, 8), AnchorPoint = Vector2.new(0.5, 0), BackgroundColor3 = C.pink, Visible = false }, phase)
	ui.info = Ui.label({ Size = UDim2.new(1, -16, 1, -6), Position = UDim2.fromOffset(8, 3), FontFace = Theme.font.bodyBold }, infoCard)

	-- Lo tuyo
	local stats = Ui.card({ Size = UDim2.fromOffset(250, 0), AutomaticSize = Enum.AutomaticSize.Y, Position = if ten then UDim2.fromOffset(24, 16) else UDim2.fromOffset(10, 10) }, gui)
	Ui.fit(stats)
	Ui.new("UIPadding", { PaddingLeft = UDim.new(0, 10), PaddingRight = UDim.new(0, 10), PaddingTop = UDim.new(0, 8), PaddingBottom = UDim.new(0, 8) }, stats)
	Ui.new("UIListLayout", { Padding = UDim.new(0, 4), SortOrder = Enum.SortOrder.LayoutOrder }, stats)
	ui.money = statLine(stats, 1, "$", C.warn)
	ui.bag = statLine(stats, 2, "bag", C.inkSoft)
	local solRow = Ui.new("Frame", { Size = UDim2.new(1, 0, 0, 22), BackgroundTransparency = 1, LayoutOrder = 3 }, stats)
	Ui.label({ Text = T.solShort, Size = UDim2.fromOffset(36, 22), TextXAlignment = Enum.TextXAlignment.Left, FontFace = Theme.font.title, TextColor3 = C.warn }, solRow)
	ui.solDots = {}
	for i = 1, #Config.LOST_ITEMS do
		local dot = Ui.new("Frame", { Size = UDim2.fromOffset(16, 16), Position = UDim2.fromOffset(40 + (i - 1) * 22, 3), BackgroundColor3 = C.paperDim }, solRow)
		Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, dot)
		Ui.new("UIStroke", { Color = C.ink, Thickness = 1.5 }, dot)
		ui.solDots[i] = dot
	end
	ui.extra = Ui.label({
		Size = UDim2.new(1, 0, 0, 0),
		AutomaticSize = Enum.AutomaticSize.Y,
		LayoutOrder = 4,
		TextScaled = false,
		TextSize = Theme.text.small,
		TextWrapped = true,
		TextXAlignment = Enum.TextXAlignment.Left,
		TextColor3 = C.inkSoft,
		Visible = false,
	}, stats)

	-- Vida, grietas y racha
	local vitals = Ui.card({ Size = UDim2.fromOffset(210, 62), Position = if ten then UDim2.new(1, -24, 0, 16) else UDim2.new(1, -10, 0, 10), AnchorPoint = Vector2.new(1, 0) }, gui)
	Ui.fit(vitals)
	ui.heart = Ui.icon("heart", 22, C.rose, vitals)
	ui.heart.Position = UDim2.fromOffset(21, 18)
	local bar = Ui.new("Frame", { Size = UDim2.new(1, -52, 0, 14), Position = UDim2.fromOffset(40, 11), BackgroundColor3 = C.paperDim }, vitals)
	Ui.new("UICorner", { CornerRadius = UDim.new(1, 0) }, bar)
	Ui.new("UIStroke", { Color = C.ink, Thickness = 1.5 }, bar)
	ui.hpFill = Ui.new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundColor3 = C.rose, BorderSizePixel = 0 }, bar)
	Ui.new("UICorner", { CornerRadius = UDim.new(1, 0) }, ui.hpFill)
	ui.cracks = Ui.new("Frame", { Size = UDim2.new(0.5, -8, 0, 22), Position = UDim2.fromOffset(10, 34), BackgroundTransparency = 1 }, vitals)
	Ui.new("UIListLayout", { FillDirection = Enum.FillDirection.Horizontal, Padding = UDim.new(0, 3), VerticalAlignment = Enum.VerticalAlignment.Center, SortOrder = Enum.SortOrder.LayoutOrder }, ui.cracks)
	ui.streak = Ui.label({ Size = UDim2.new(0.5, -8, 0, 18), Position = UDim2.new(0.5, 0, 0, 36), TextXAlignment = Enum.TextXAlignment.Right, TextColor3 = C.inkSoft, FontFace = Theme.font.bodyBold }, vitals)

	-- Avisos y detector, sobre la barra de herramientas
	toasts = Ui.new("Frame", { Size = UDim2.fromOffset(420, 220), Position = UDim2.new(0.5, 0, 1, if ten then -160 else -128), AnchorPoint = Vector2.new(0.5, 1), BackgroundTransparency = 1, Interactable = false }, gui)
	Ui.fit(toasts)
	Ui.new("UIListLayout", { VerticalAlignment = Enum.VerticalAlignment.Bottom, SortOrder = Enum.SortOrder.LayoutOrder, Padding = UDim.new(0, 6) }, toasts)
	local detector = Ui.card({ Size = UDim2.fromOffset(240, 30), Position = UDim2.new(0.5, 0, 1, if ten then -114 else -96), AnchorPoint = Vector2.new(0.5, 1), Visible = false }, gui)
	Ui.fit(detector)
	ui.detector = detector
	Ui.label({ Text = T.detector, Size = UDim2.fromOffset(80, 30), Position = UDim2.fromOffset(10, 0), TextXAlignment = Enum.TextXAlignment.Left, FontFace = Theme.font.bodyBold }, detector)
	local track = Ui.new("Frame", { Size = UDim2.new(1, -104, 0, 12), Position = UDim2.new(0, 92, 0.5, 0), AnchorPoint = Vector2.new(0, 0.5), BackgroundColor3 = C.paperDim }, detector)
	Ui.new("UICorner", { CornerRadius = UDim.new(1, 0) }, track)
	ui.detectorFill = Ui.new("Frame", { Size = UDim2.fromScale(0, 1), BackgroundColor3 = TIER_COLOR.common, BorderSizePixel = 0 }, track)
	Ui.new("UICorner", { CornerRadius = UDim.new(1, 0) }, ui.detectorFill)
end

function Hud.start()
	local gui = Ui.screen("Hud")
	build(gui)

	local overlay = Ui.screen("HudOverlay", true)
	overlay.DisplayOrder = -1
	overlay.Interactable = false
	cracks = Ui.new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, Active = false, Interactable = false }, overlay)
	burn = Ui.new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.fromRGB(255, 150, 60), BackgroundTransparency = 0.82, BorderSizePixel = 0, Active = false, Interactable = false, Visible = false }, overlay)
	Ui.label({ Text = T.burning, Size = UDim2.new(1, 0, 0, 30), Position = UDim2.new(0, 0, 0.2, 0), TextColor3 = C.paper, FontFace = Theme.font.title, TextStrokeTransparency = 0.3, TextStrokeColor3 = C.ink }, burn)

	Remotes.Notify.OnClientEvent:Connect(function(text)
		if typeof(text) == "string" then
			Hud.toast(text)
			Sfx.play("ui.toast", { volume = 0.12, vary = 0.05 })
		end
	end)
	Remotes.DigResult.OnClientEvent:Connect(onDigResult)
	Remotes.Detector.OnClientEvent:Connect(function(value, t)
		intensity = if typeof(value) == "number" and value == value then math.clamp(value, 0, 1) else 0
		tier = if type(t) == "string" and TIER_COLOR[t] then t else nil
	end)
	local prevGrietas = attr("Grietas")
	player:GetAttributeChangedSignal("Grietas"):Connect(function()
		local g = attr("Grietas")
		if g > prevGrietas then
			Input.rumble(0.6, 0.22, true)
		end
		prevGrietas = g
		drawCracks(g)
	end)
	drawCracks(prevGrietas)

	-- Pitido del detector: más rápido y agudo cuanto más cerca (más grave con algo de Sol cerca)
	task.spawn(function()
		while true do
			if intensity > 0 then
				Sfx.play("detector", { volume = 0.35, speed = (if tier == "lost" then 0.75 else 0.95) + intensity * 0.6 })
				if intensity >= 0.35 then
					Input.rumble(intensity * 0.22, 0.04, tier == "lost")
				end
				task.wait(1.2 - intensity)
			else
				task.wait(0.2)
			end
		end
	end)

	-- Sonidos del ciclo: campanada al atardecer, golpe grave al anochecer
	workspace:GetAttributeChangedSignal("Dusk"):Connect(function()
		if workspace:GetAttribute("Dusk") == true then
			Sfx.play("ui.dusk", { volume = 0.5 })
		end
	end)
	workspace:GetAttributeChangedSignal("Phase"):Connect(function()
		if workspace:GetAttribute("Phase") == "Night" then
			Sfx.play("ui.night", { volume = 0.6 })
		end
	end)

	task.spawn(function()
		while true do
			refresh()
			task.wait(0.2)
		end
	end)
end

return Hud
