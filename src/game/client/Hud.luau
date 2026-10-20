-- Barra superior, notificaciones, detector y pantalla de victoria.
local Players = game:GetService("Players")
local SoundService = game:GetService("SoundService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local Ui = require(ReplicatedStorage.Common.Ui)

local player = Players.LocalPlayer
local Hud = {}

local gui, topText, toasts, detectorFrame, detectorFill, beep
local intensity = 0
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
		BackgroundTransparency = 0.3,
		BackgroundColor3 = Color3.fromRGB(20, 20, 25),
		TextColor3 = color or Color3.new(1, 1, 1),
		Font = Enum.Font.Gotham,
		LayoutOrder = toastCount,
	}, toasts)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 6) }, label)
	task.delay(4, function()
		label:Destroy()
	end)
	-- Máximo 5 avisos a la vez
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
		Hud.toast(string.format("Excavando... (%s/%s)", tostring(data.hits or "?"), tostring(data.need or Config.DIG_HITS)))
	elseif kind == "empty" then
		Hud.toast("No había nada aquí.", Color3.fromRGB(180, 180, 180))
	elseif kind == "common" then
		Hud.toast(string.format("Encontraste: %s (%s)", tostring(data.name or "objeto"), Ui.money(tonumber(data.value) or 0)), Color3.fromRGB(255, 220, 120))
	elseif kind == "lost" then
		Hud.toast(string.format("¡OBJETO PERDIDO! %s (%s/8)", tostring(data.name or "?"), tostring(data.found or "?")), Color3.fromRGB(120, 220, 255))
		if data.desc then
			Hud.toast(tostring(data.desc), Color3.fromRGB(170, 230, 255))
		end
	elseif kind == "bagfull" then
		Hud.toast("Tu bolsa está llena. Vende en el refugio.", Color3.fromRGB(255, 140, 100))
	elseif kind == "none" then
		Hud.toast("Aquí no hay nada que excavar.", Color3.fromRGB(180, 180, 180))
	end
end

local function onVictory(_bonus)
	-- Pantalla blanca, texto a máquina y vuelta al juego (el servidor ya reinició el progreso).
	local frame = Ui.new("Frame", {
		Size = UDim2.new(1, 0, 1, 80),
		Position = UDim2.fromOffset(0, -80),
		BackgroundColor3 = Color3.new(1, 1, 1),
		BackgroundTransparency = 1,
		ZIndex = 20,
	}, gui)
	local label = Ui.label({
		Text = "",
		Size = UDim2.fromScale(0.7, 0.12),
		Position = UDim2.fromScale(0.15, 0.44),
		TextColor3 = Color3.fromRGB(60, 60, 60),
		Font = Enum.Font.Antique,
		ZIndex = 21,
	}, frame)
	task.spawn(function()
		for i = 1, 10 do
			frame.BackgroundTransparency = 1 - i / 10
			task.wait(0.08)
		end
		task.wait(1.2)
		for _, line in Lines.victory do
			label.Text = ""
			for first, last in utf8.graphemes(line) do
				label.Text ..= line:sub(first, last)
				task.wait(0.07)
			end
			task.wait(2.2)
		end
		label.Text = ""
		task.wait(1.5)
		for i = 1, 20 do
			frame.BackgroundTransparency = i / 20
			task.wait(0.08)
		end
		frame:Destroy()
	end)
end

local function refresh()
	local phase = workspace:GetAttribute("Phase")
	local ends = workspace:GetAttribute("PhaseEnds")
	local left = if typeof(ends) == "number" then math.max(0, math.floor(ends - workspace:GetServerTimeNow())) else 0
	topText.Text = string.format(
		"%s   |   Bolsa %d/%d (%s)   |   Encontrados %d/8   |   %s %d:%02d",
		Ui.money(attr("Money")),
		attr("BagCount"),
		attr("BagCap"),
		Ui.money(attr("BagValue")),
		attr("Found"),
		if phase == "Night" then "Noche" else "Día",
		left // 60,
		left % 60
	)
	detectorFrame.Visible = intensity > 0
	detectorFill.Size = UDim2.fromScale(intensity, 1)
end

function Hud.start()
	gui = Ui.screen("Hud")
	local bar = Ui.new("Frame", {
		Size = UDim2.new(0.7, 0, 0, 34),
		Position = UDim2.new(0.15, 0, 0, 4),
		BackgroundColor3 = Color3.fromRGB(20, 20, 25),
		BackgroundTransparency = 0.25,
	}, gui)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 8) }, bar)
	topText = Ui.label({ Size = UDim2.new(1, -16, 1, -8), Position = UDim2.fromOffset(8, 4) }, bar)

	toasts = Ui.new("Frame", {
		Size = UDim2.new(0.5, 0, 0, 200),
		Position = UDim2.new(0.25, 0, 1, -330),
		BackgroundTransparency = 1,
	}, gui)
	Ui.new("UIListLayout", { VerticalAlignment = Enum.VerticalAlignment.Bottom, SortOrder = Enum.SortOrder.LayoutOrder, Padding = UDim.new(0, 4) }, toasts)

	detectorFrame = Ui.new("Frame", {
		Size = UDim2.new(0, 220, 0, 22),
		Position = UDim2.new(0.5, -110, 0, 44),
		BackgroundColor3 = Color3.fromRGB(40, 40, 40),
		Visible = false,
	}, gui)
	detectorFill = Ui.new("Frame", { BackgroundColor3 = Color3.fromRGB(80, 230, 120), BorderSizePixel = 0 }, detectorFrame)
	Ui.label({ Text = "Detector", Size = UDim2.fromScale(1, 1), ZIndex = 2 }, detectorFrame)

	beep = Ui.new("Sound", { SoundId = "rbxasset://sounds/electronicpingshort.wav", Volume = 0.5 }, SoundService)

	Remotes.Notify.OnClientEvent:Connect(function(text)
		if typeof(text) == "string" then
			Hud.toast(text)
		end
	end)
	Remotes.DigResult.OnClientEvent:Connect(onDigResult)
	Remotes.Victory.OnClientEvent:Connect(onVictory)
	Remotes.Detector.OnClientEvent:Connect(function(value)
		intensity = if typeof(value) == "number" and value == value then math.clamp(value, 0, 1) else 0
	end)

	-- Pitido: más rápido y agudo cuanto más cerca
	task.spawn(function()
		while true do
			if intensity > 0 then
				beep.PlaybackSpeed = 0.8 + intensity * 0.8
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
