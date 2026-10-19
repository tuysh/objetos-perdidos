-- Toasts de logros/coleccionables y panel "Colección".
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Ui = require(script.Parent.Ui)

local CollectionUi = {}

local TOAST_Y = 72 -- bajo la barra del Hud y el detector

local function find(list, id)
	for _, e in list do
		if e.id == id then
			return e
		end
	end
	return nil
end

local function chime()
	local sound = Instance.new("Sound")
	sound.SoundId = "rbxasset://sounds/electronicpingshort.wav"
	sound.PlaybackSpeed = 0.45
	sound.Volume = 0.5
	local reverb = Instance.new("ReverbSoundEffect")
	reverb.DecayTime = 4
	reverb.Parent = sound
	sound.Parent = workspace
	sound:Play()
	sound.Ended:Once(function()
		sound:Destroy()
	end)
	task.delay(5, function()
		sound:Destroy()
	end)
end

function CollectionUi.start()
	-- Zona segura (no overlay): el botón y el panel no deben quedar bajo el notch
	local gui = Ui.screen("CollectionUi")
	gui.DisplayOrder = 20

	local data = { achievements = {}, collectibles = {} }
	local refresh

	-- Toast
	local toast = Ui.new("Frame", {
		Size = UDim2.new(0.5, 0, 0, 72),
		AnchorPoint = Vector2.new(0.5, 0),
		Position = UDim2.new(0.5, 0, 0, -100),
		BackgroundColor3 = Color3.fromRGB(26, 22, 14),
		BorderSizePixel = 0,
		Active = false,
		Visible = false,
	}, gui)
	Ui.new("UISizeConstraint", { MaxSize = Vector2.new(420, 72), MinSize = Vector2.new(220, 72) }, toast)
	Ui.new("UIStroke", { Color = Color3.fromRGB(200, 170, 90), Thickness = 2 }, toast)
	local title = Ui.label({
		Size = UDim2.new(1, -16, 0, 26),
		Position = UDim2.fromOffset(8, 6),
		Font = Enum.Font.Garamond,
		TextXAlignment = Enum.TextXAlignment.Left,
		TextColor3 = Color3.fromRGB(230, 205, 130),
		Active = false,
	}, toast)
	local desc = Ui.label({
		Size = UDim2.new(1, -16, 0, 30),
		Position = UDim2.fromOffset(8, 34),
		Font = Enum.Font.Gotham,
		TextXAlignment = Enum.TextXAlignment.Left,
		TextColor3 = Color3.fromRGB(190, 180, 160),
		Active = false,
	}, toast)
	local shown = 0

	local function showToast(text, sub)
		shown += 1
		local mine = shown
		title.Text, desc.Text = text, sub
		toast.Visible = true
		toast.Position = UDim2.new(0.5, 0, 0, -100)
		chime()
		TweenService:Create(toast, TweenInfo.new(0.6, Enum.EasingStyle.Back), { Position = UDim2.new(0.5, 0, 0, TOAST_Y) }):Play()
		-- glitch suave: sacudidas breves
		task.spawn(function()
			for _ = 1, 6 do
				task.wait(0.07)
				if shown ~= mine then
					return
				end
				toast.Position = UDim2.new(0.5, math.random(-6, 6), 0, TOAST_Y + math.random(-3, 3))
				title.TextColor3 = if math.random() < 0.5 then Color3.fromRGB(230, 205, 130) else Color3.fromRGB(200, 60, 50)
			end
			toast.Position = UDim2.new(0.5, 0, 0, TOAST_Y)
			title.TextColor3 = Color3.fromRGB(230, 205, 130)
		end)
		task.delay(4, function()
			if shown ~= mine then
				return
			end
			TweenService:Create(toast, TweenInfo.new(0.5), { Position = UDim2.new(0.5, 0, 0, -100) }):Play()
			task.delay(0.5, function()
				if shown == mine then
					toast.Visible = false
				end
			end)
		end)
	end

	Remotes.Award.OnClientEvent:Connect(function(kind, id)
		if kind == "logro" then
			local a = find(Config.ACHIEVEMENTS, id)
			if a then
				showToast("LOGRO: " .. a.name, a.desc)
			end
		elseif kind == "coleccionable" then
			local c = find(Config.COLLECTIBLES, id)
			if c then
				showToast("ENCONTRASTE: " .. c.name, c.desc)
			end
		end
	end)

	-- Panel
	local panel, list = Ui.panel(gui, "Colección", Vector2.new(520, 460))
	panel.Active = true
	Ui.new("UIListLayout", { Padding = UDim.new(0, 4), SortOrder = Enum.SortOrder.LayoutOrder }, list)

	local order = 0
	local function header(text)
		order += 1
		Ui.label({
			Text = text,
			Size = UDim2.new(1, 0, 0, 26),
			LayoutOrder = order,
			TextXAlignment = Enum.TextXAlignment.Left,
			TextColor3 = Color3.fromRGB(230, 205, 130),
		}, list)
	end
	local function row(entry, owned)
		order += 1
		local f = Ui.new("Frame", {
			Size = UDim2.new(1, -6, 0, 46),
			LayoutOrder = order,
			BackgroundColor3 = if owned then Color3.fromRGB(48, 42, 28) else Color3.fromRGB(24, 22, 28),
			BorderSizePixel = 0,
		}, list)
		Ui.new("UICorner", { CornerRadius = UDim.new(0, 6) }, f)
		Ui.label({
			Text = if owned then entry.name else "???",
			Size = UDim2.new(1, -12, 0, 22),
			Position = UDim2.fromOffset(6, 2),
			TextXAlignment = Enum.TextXAlignment.Left,
			TextColor3 = if owned then Color3.fromRGB(240, 230, 200) else Color3.fromRGB(110, 105, 115),
		}, f)
		Ui.label({
			Text = if owned then entry.desc else "-",
			Size = UDim2.new(1, -12, 0, 18),
			Position = UDim2.fromOffset(6, 25),
			Font = Enum.Font.Gotham,
			TextXAlignment = Enum.TextXAlignment.Left,
			TextColor3 = Color3.fromRGB(170, 165, 150),
		}, f)
	end

	function refresh()
		for _, c in list:GetChildren() do
			if c:IsA("GuiObject") then
				c:Destroy()
			end
		end
		order = 0
		header("Logros")
		for _, a in Config.ACHIEVEMENTS do
			row(a, data.achievements[a.id] == true)
		end
		header("Coleccionables")
		for _, c in Config.COLLECTIBLES do
			row(c, data.collectibles[c.id] == true)
		end
	end

	Remotes.Collection.OnClientEvent:Connect(function(d)
		if type(d) == "table" then
			data = { achievements = d.achievements or {}, collectibles = d.collectibles or {} }
			refresh()
		end
	end)
	refresh()

	-- Botón arriba a la izquierda, bajo la barra del Hud: lejos del joystick y del botón de saltar en móvil
	Ui.button("Colección", {
		Size = UDim2.fromOffset(96, 40),
		Position = UDim2.fromOffset(6, 44),
		BackgroundColor3 = Color3.fromRGB(60, 52, 30),
	}, gui, function()
		panel.Visible = not panel.Visible
	end)
end

return CollectionUi
