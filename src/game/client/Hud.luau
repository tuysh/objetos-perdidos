-- Interfaz de la partida: barra con NOCHE/DÍA N y el reloj, dinero, bolsa, objetos de Sol,
-- lo que cargas, el bote, la carta del día y las condiciones; racha y grietas (también como
-- grietas en la pantalla); avisos; detector (de color según la rareza desde el nivel 2) y el
-- aviso de quemadura del día que no termina.
local Players = game:GetService("Players")
local Lighting = game:GetService("Lighting")
local HttpService = game:GetService("HttpService")
local SoundService = game:GetService("SoundService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local EventCopy = require(ReplicatedStorage.Shared.Story.EventCopy)
local Ui = require(ReplicatedStorage.Common.Ui)

local player = Players.LocalPlayer
local Hud = {}

local T = Lines.hud
local TIER_COLOR = {
	common = Color3.fromRGB(120, 230, 150),
	uncommon = Color3.fromRGB(120, 180, 255),
	rare = Color3.fromRGB(210, 140, 255),
	lost = Color3.fromRGB(255, 214, 90),
}

local gui, title, clock, left, right, info, toasts, detectorFrame, detectorFill, beep, cracks, burn
local intensity, tier = 0, nil
local toastCount = 0

local function attr(name: string): number
	local value = player:GetAttribute(name)
	return if typeof(value) == "number" then value else 0
end

function Hud.toast(text: string, color: Color3?)
	toastCount += 1
	local label = Ui.label({
		Text = text,
		Size = UDim2.new(1, 0, 0, 30),
		BackgroundTransparency = 0.25,
		BackgroundColor3 = Ui.PANEL,
		TextColor3 = color or Color3.new(1, 1, 1),
		Font = Enum.Font.GothamMedium,
		LayoutOrder = toastCount,
	}, toasts)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 8) }, label)
	task.delay(4.5, function()
		label:Destroy()
	end)
	local list = {}
	for _, child in toasts:GetChildren() do
		if child:IsA("TextLabel") then
			table.insert(list, child)
		end
	end
	if #list > 5 then
		list[1]:Destroy()
	end
end

local function onDigResult(kind, data)
	if typeof(kind) ~= "string" then
		return
	end
	data = if typeof(data) == "table" then data else {}
	if kind == "progress" then
		Hud.toast(string.format(T.digging, tonumber(data.hits) or 0, tonumber(data.need) or Config.DIG_HITS))
	elseif kind == "empty" then
		Hud.toast(T.empty, Color3.fromRGB(190, 180, 200))
	elseif kind == "dug" then
		Hud.toast(T.dug, Color3.fromRGB(190, 180, 200))
	elseif kind == "common" then
		local t = tostring(data.tier or "common")
		Hud.toast(string.format(T.found, tostring(data.name or "?"), Ui.money(tonumber(data.value) or 0)), TIER_COLOR[t] or TIER_COLOR.common)
	elseif kind == "lost" then
		Hud.toast(string.format(T.lost, tostring(data.name or "?")), TIER_COLOR.lost)
		if data.desc then
			Hud.toast(tostring(data.desc), Color3.fromRGB(255, 236, 180))
		end
	elseif kind == "bagfull" then
		Hud.toast(T.bagfull, Color3.fromRGB(255, 150, 120))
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

local function refresh()
	local phase = workspace:GetAttribute("Phase")
	local day = workspace:GetAttribute("DayNumber") or 1
	local ends = workspace:GetAttribute("PhaseEnds")
	local leftS = if typeof(ends) == "number" then math.max(0, math.floor(ends - workspace:GetServerTimeNow())) else 0
	local night = phase == "Night"
	title.Text = string.format(if night then T.night else T.day, day) .. (if workspace:GetAttribute("Dusk") then "  ·  " .. T.dusk else "")
	title.TextColor3 = if night then Color3.fromRGB(190, 200, 255) elseif workspace:GetAttribute("Dusk") then Color3.fromRGB(255, 180, 160) else Color3.fromRGB(255, 220, 235)
	clock.Text = string.format("%s   ·   %d:%02d", clockText(), leftS // 60, leftS % 60)

	local lines = {
		string.format(T.money, Ui.money(attr("Money"))),
		string.format(T.bag, attr("BagCount"), attr("BagCap"), Ui.money(attr("BagValue"))),
		string.format(T.sol, workspace:GetAttribute("Delivered") or 0, #Config.LOST_ITEMS),
	}
	local ok, carried = pcall(HttpService.JSONDecode, HttpService, player:GetAttribute("Carried") or "[]")
	if ok and type(carried) == "table" and #carried > 0 then
		local names = {}
		for _, id in carried do
			local item = Config.getLostItem(id)
			table.insert(names, item and item.name or id)
		end
		table.insert(lines, string.format(T.carrying, table.concat(names, ", ")))
	end
	local part = player:GetAttribute("CarryPart")
	if type(part) == "string" and Config.REFUGE_PARTS[part] then
		table.insert(lines, string.format(T.carryPart, Config.REFUGE_PARTS[part].name))
	end
	if player:GetAttribute("CarryBundle") then
		table.insert(lines, T.carryBundle)
	end
	local pot = workspace:GetAttribute("Pot") or 0
	if pot > 0 then
		table.insert(lines, string.format(T.pot, Ui.money(pot)))
	end
	left.Text = table.concat(lines, "\n")

	local g, gmax = attr("Grietas"), math.max(1, attr("GrietasMax"))
	local marks = string.rep("◆", g) .. string.rep("◇", math.max(0, gmax - g))
	right.Text = marks .. "\n" .. string.format(T.streak, attr("Streak"))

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
	info.Text = table.concat(bits, "   ·   ")
	info.Visible = #bits > 0

	detectorFrame.Visible = intensity > 0
	detectorFill.Size = UDim2.fromScale(intensity, 1)
	detectorFill.BackgroundColor3 = tier and TIER_COLOR[tier] or TIER_COLOR.common
	burn.Visible = player:GetAttribute("Burning") == true
end

function Hud.start()
	gui = Ui.screen("Hud")
	local bar = Ui.new("Frame", {
		Size = UDim2.new(0.5, 0, 0, 52),
		Position = UDim2.new(0.25, 0, 0, 4),
		BackgroundColor3 = Ui.PANEL,
		BackgroundTransparency = 0.2,
	}, gui)
	Ui.new("UISizeConstraint", { MaxSize = Vector2.new(420, 52) }, bar)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 12) }, bar)
	Ui.new("UIStroke", { Color = Ui.ACCENT, Thickness = 1.5, Transparency = 0.4 }, bar)
	title = Ui.label({ Size = UDim2.new(1, -16, 0, 28), Position = UDim2.fromOffset(8, 3), Font = Enum.Font.FredokaOne }, bar)
	clock = Ui.label({ Size = UDim2.new(1, -16, 0, 18), Position = UDim2.fromOffset(8, 31), Font = Enum.Font.GothamMedium, TextColor3 = Color3.fromRGB(230, 214, 236) }, bar)

	left = Ui.label({
		Size = UDim2.fromOffset(250, 120),
		Position = UDim2.fromOffset(8, 92),
		TextScaled = false,
		TextSize = 16,
		TextXAlignment = Enum.TextXAlignment.Left,
		TextYAlignment = Enum.TextYAlignment.Top,
		TextStrokeTransparency = 0.5,
		Font = Enum.Font.GothamBold,
	}, gui)
	right = Ui.label({
		Size = UDim2.fromOffset(160, 48),
		Position = UDim2.new(1, -168, 0, 8),
		TextScaled = false,
		TextSize = 18,
		TextXAlignment = Enum.TextXAlignment.Right,
		TextYAlignment = Enum.TextYAlignment.Top,
		TextStrokeTransparency = 0.5,
		TextColor3 = Color3.fromRGB(255, 200, 225),
		Font = Enum.Font.FredokaOne,
	}, gui)
	info = Ui.label({
		Size = UDim2.new(0.6, 0, 0, 22),
		Position = UDim2.new(0.2, 0, 0, 60),
		TextColor3 = Color3.fromRGB(255, 220, 200),
		TextStrokeTransparency = 0.4,
		Font = Enum.Font.GothamMedium,
		Visible = false,
	}, gui)

	toasts = Ui.new("Frame", {
		Size = UDim2.new(0.5, 0, 0, 200),
		Position = UDim2.new(0.25, 0, 1, -330),
		BackgroundTransparency = 1,
	}, gui)
	Ui.new("UIListLayout", { VerticalAlignment = Enum.VerticalAlignment.Bottom, SortOrder = Enum.SortOrder.LayoutOrder, Padding = UDim.new(0, 4) }, toasts)

	detectorFrame = Ui.new("Frame", {
		Size = UDim2.new(0, 220, 0, 22),
		Position = UDim2.new(0.5, -110, 0, 86),
		BackgroundColor3 = Ui.PANEL,
		Visible = false,
	}, gui)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 6) }, detectorFrame)
	detectorFill = Ui.new("Frame", { BackgroundColor3 = TIER_COLOR.common, BorderSizePixel = 0 }, detectorFrame)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 6) }, detectorFill)
	Ui.label({ Text = "Detector", Size = UDim2.fromScale(1, 1), ZIndex = 2, Font = Enum.Font.FredokaOne }, detectorFrame)

	local overlay = Ui.screen("HudOverlay", true)
	overlay.DisplayOrder = -1
	cracks = Ui.new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, Active = false }, overlay)
	burn = Ui.new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.fromRGB(255, 150, 60), BackgroundTransparency = 0.82, BorderSizePixel = 0, Active = false, Visible = false }, overlay)
	Ui.label({ Text = T.burning, Size = UDim2.new(1, 0, 0, 30), Position = UDim2.new(0, 0, 0.2, 0), TextColor3 = Color3.fromRGB(255, 240, 220), Font = Enum.Font.FredokaOne, TextStrokeTransparency = 0.3 }, burn)

	beep = Ui.new("Sound", { SoundId = "rbxasset://sounds/electronicpingshort.wav", Volume = 0.5 }, SoundService)

	Remotes.Notify.OnClientEvent:Connect(function(text)
		if typeof(text) == "string" then
			Hud.toast(text)
		end
	end)
	Remotes.DigResult.OnClientEvent:Connect(onDigResult)
	Remotes.Detector.OnClientEvent:Connect(function(value, t)
		intensity = if typeof(value) == "number" and value == value then math.clamp(value, 0, 1) else 0
		tier = if type(t) == "string" and TIER_COLOR[t] then t else nil
	end)
	player:GetAttributeChangedSignal("Grietas"):Connect(function()
		drawCracks(attr("Grietas"))
	end)
	drawCracks(attr("Grietas"))

	-- Pitido: más rápido y agudo cuanto más cerca (más grave con algo de Sol cerca)
	task.spawn(function()
		while true do
			if intensity > 0 then
				beep.PlaybackSpeed = (if tier == "lost" then 0.6 else 0.8) + intensity * 0.8
				beep:Play()
				task.wait(1.2 - intensity)
			else
				task.wait(0.2)
			end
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
