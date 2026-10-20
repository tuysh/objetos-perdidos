-- Lo que se guarda entre partidas, a la vista (ambos places): avisos al conseguir algo y el
-- panel con pestañas Fragmentos (el álbum), Logros, Cosas, Cosméticos y Récords.
-- El álbum muestra los fragmentos que faltan en silueta, con su pista; nunca dice para qué sirven.
-- En el juego, la mesa de Sol abre el álbum (CollectionUi.open("fragments")).
local TweenService = game:GetService("TweenService")

local Catalog = require(script.Parent.Catalog)
local Fragments = require(script.Parent.Fragments)
local Remotes = require(script.Parent.CollectionRemotes)
local Ui = require(script.Parent.Ui)

local CollectionUi = {}

local TOAST_Y = 72 -- bajo la barra del Hud y el detector
-- Sonido único de los fragmentos (vacío = respaldo de Roblox, muy grave y con eco).
local FRAGMENT_SOUND = ""

local TABS = {
	{ id = "fragments", label = "Álbum" },
	{ id = "achievements", label = "Logros" },
	{ id = "collectibles", label = "Cosas" },
	{ id = "skins", label = "Cosméticos" },
	{ id = "records", label = "Récords" },
}
local SLOT_NAMES = { eco = "Eco", lamp = "Lámpara", wallpaper = "Papel tapiz", hat = "Gorro" }

local data = { achievements = {}, collectibles = {}, fragments = {}, skins = {}, requests = {}, counters = {}, records = {}, equipped = {} }
local panel, list
local tab = "fragments"
local order = 0

local function chime(fragment: boolean)
	local sound = Instance.new("Sound")
	sound.SoundId = if fragment and FRAGMENT_SOUND ~= "" then FRAGMENT_SOUND else "rbxasset://sounds/electronicpingshort.wav"
	sound.PlaybackSpeed = if fragment then 0.22 else 0.45
	sound.Volume = if fragment then 0.8 else 0.5
	local reverb = Instance.new("ReverbSoundEffect")
	reverb.DecayTime = if fragment then 9 else 4
	reverb.Parent = sound
	sound.Parent = workspace
	sound:Play()
	task.delay(8, function()
		sound:Destroy()
	end)
end

local function find(listOf, id)
	for _, e in listOf do
		if e.id == id then
			return e
		end
	end
	return nil
end

---------------------------------------------------------------------------------------------
-- Panel
---------------------------------------------------------------------------------------------

local function clear()
	for _, c in list:GetChildren() do
		if c:IsA("GuiObject") then
			c:Destroy()
		end
	end
	order = 0
end

local function header(text: string)
	order += 1
	Ui.label({ Text = text, Size = UDim2.new(1, -6, 0, 26), LayoutOrder = order, TextXAlignment = Enum.TextXAlignment.Left, Font = Enum.Font.FredokaOne, TextColor3 = Ui.ACCENT }, list)
end

local function row(titleText: string, desc: string, owned: boolean, height: number?, button: { text: string, onClick: () -> () }?)
	order += 1
	local h = height or 46
	local f = Ui.new("Frame", {
		Size = UDim2.new(1, -6, 0, h),
		LayoutOrder = order,
		BackgroundColor3 = if owned then Ui.ROW else Color3.fromRGB(34, 26, 40),
		BorderSizePixel = 0,
	}, list)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 8) }, f)
	local w = if button then -120 else -12
	Ui.label({
		Text = titleText,
		Size = UDim2.new(1, w, 0, 22),
		Position = UDim2.fromOffset(8, 2),
		TextXAlignment = Enum.TextXAlignment.Left,
		TextColor3 = if owned then Color3.fromRGB(250, 236, 244) else Color3.fromRGB(130, 112, 140),
	}, f)
	Ui.label({
		Text = desc,
		Size = UDim2.new(1, w, 0, h - 28),
		Position = UDim2.fromOffset(8, 25),
		Font = Enum.Font.Gotham,
		TextScaled = h <= 46,
		TextSize = 15,
		TextWrapped = true,
		TextYAlignment = Enum.TextYAlignment.Top,
		TextXAlignment = Enum.TextXAlignment.Left,
		TextColor3 = if owned then Color3.fromRGB(214, 196, 222) else Color3.fromRGB(120, 104, 128),
	}, f)
	if button then
		local b = Ui.button(button.text, {
			Size = UDim2.fromOffset(104, 34),
			Position = UDim2.new(1, -112, 0.5, -17),
			BackgroundColor3 = Color3.fromRGB(214, 96, 140),
		}, f, button.onClick)
		b.Font = Enum.Font.FredokaOne
	end
end

local function tabsBar()
	order += 1
	local bar = Ui.new("Frame", { Size = UDim2.new(1, -6, 0, 36), BackgroundTransparency = 1, LayoutOrder = order }, list)
	Ui.new("UIListLayout", { FillDirection = Enum.FillDirection.Horizontal, Padding = UDim.new(0, 4) }, bar)
	for _, t in TABS do
		local b = Ui.button(t.label, {
			Size = UDim2.new(1 / #TABS, -4, 1, 0),
			BackgroundColor3 = if tab == t.id then Color3.fromRGB(214, 96, 140) else Color3.fromRGB(96, 76, 110),
		}, bar, function()
			tab = t.id
			CollectionUi.refresh()
		end)
		b.Font = Enum.Font.FredokaOne
	end
end

local function count(t): number
	local n = 0
	for _ in t or {} do
		n += 1
	end
	return n
end

local function fragmentsTab()
	header(string.format("Fragmentos: %d de %d", count(data.fragments), #Fragments.LIST))
	for _, group in Fragments.GROUPS do
		header(group)
		for _, f in Fragments.LIST do
			if f.group == group then
				local owned = data.fragments[f.id] == true
				if owned then
					row(f.title, f.text, true, 74)
				else
					row("???", f.hint, false) -- la silueta: solo la pista
				end
			end
		end
	end
end

local function achievementsTab()
	header(string.format("Logros: %d de %d", count(data.achievements), #Catalog.ACHIEVEMENTS))
	for _, a in Catalog.ACHIEVEMENTS do
		local owned = data.achievements[a.id] == true
		row(if owned then a.name else "???", if owned then a.desc else "-", owned)
	end
	header("Modificadores de partida")
	for _, m in Catalog.MODIFIERS do
		local unlocked = data.achievements[m.unlock] == true
		local a = Catalog.achievementById[m.unlock]
		row(string.format("%s  ×%.2f", m.name, m.mult), if unlocked then m.desc else "Se desbloquea con: " .. (a and a.name or m.unlock), unlocked)
	end
end

local function collectiblesTab()
	header(string.format("Cosas: %d de %d", count(data.collectibles), #Catalog.COLLECTIBLES))
	for _, c in Catalog.COLLECTIBLES do
		local owned = data.collectibles[c.id] == true
		row(if owned then c.name else "???", if owned then c.desc else "-", owned)
	end
end

local function skinsTab()
	for slot, slotName in SLOT_NAMES do
		header(slotName)
		for _, k in Catalog.SKINS do
			if k.slot == slot then
				local owned = data.skins[k.id] == true
				local on = data.equipped[slot] == k.id
				row(k.name, if owned then (if on then "Puesto." else "Desbloqueado.") else k.unlock, owned, nil, if owned
					then {
						text = if on then "Quitar" else "Poner",
						onClick = function()
							Remotes.Equip:FireServer(slot, if on then "" else k.id)
						end,
					}
					else nil)
			end
		end
	end
end

local function recordsTab()
	local r = data.records or {}
	local c = data.counters or {}
	header("Récords")
	row(string.format("Mejor: Noche %d", r.best or 0), "Noches sobrevividas en una partida.", true)
	row(string.format("Esta semana: Noche %d", r.weekBest or 0), "Se reinicia cada semana.", true)
	row(string.format("Con modificadores: %.2f", r.bestScore or 0), "Noches × el multiplicador de los modificadores.", true)
	header("Contadores")
	row(string.format("Partidas terminadas: %d", c.runsFinished or 0), "", true)
	row(string.format("Bajadas a la alcantarilla: %d", c.sewerVisits or 0), "", true)
end

function CollectionUi.refresh()
	if not list then
		return
	end
	clear()
	tabsBar()
	if tab == "fragments" then
		fragmentsTab()
	elseif tab == "achievements" then
		achievementsTab()
	elseif tab == "collectibles" then
		collectiblesTab()
	elseif tab == "skins" then
		skinsTab()
	else
		recordsTab()
	end
end

function CollectionUi.open(which: string?)
	if not panel then
		return
	end
	tab = which or tab
	CollectionUi.refresh()
	panel.Visible = true
end

---------------------------------------------------------------------------------------------
-- Avisos
---------------------------------------------------------------------------------------------

function CollectionUi.start()
	-- Zona segura (no overlay): el botón y el panel no deben quedar bajo el notch
	local gui = Ui.screen("CollectionUi")
	gui.DisplayOrder = 20

	local toast = Ui.new("Frame", {
		Size = UDim2.new(0.5, 0, 0, 72),
		AnchorPoint = Vector2.new(0.5, 0),
		Position = UDim2.new(0.5, 0, 0, -100),
		BackgroundColor3 = Ui.PANEL,
		BorderSizePixel = 0,
		Active = false,
		Visible = false,
	}, gui)
	Ui.new("UISizeConstraint", { MaxSize = Vector2.new(440, 72), MinSize = Vector2.new(220, 72) }, toast)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 12) }, toast)
	Ui.new("UIStroke", { Color = Ui.ACCENT, Thickness = 2 }, toast)
	local title = Ui.label({
		Size = UDim2.new(1, -16, 0, 26),
		Position = UDim2.fromOffset(8, 6),
		Font = Enum.Font.FredokaOne,
		TextXAlignment = Enum.TextXAlignment.Left,
		TextColor3 = Ui.ACCENT,
		Active = false,
	}, toast)
	local desc = Ui.label({
		Size = UDim2.new(1, -16, 0, 30),
		Position = UDim2.fromOffset(8, 34),
		Font = Enum.Font.Gotham,
		TextXAlignment = Enum.TextXAlignment.Left,
		TextColor3 = Color3.fromRGB(214, 196, 222),
		Active = false,
	}, toast)
	local shown = 0

	local function showToast(text: string, sub: string, fragment: boolean)
		shown += 1
		local mine = shown
		title.Text, desc.Text = text, sub
		toast.Visible = true
		toast.Position = UDim2.new(0.5, 0, 0, -100)
		chime(fragment)
		TweenService:Create(toast, TweenInfo.new(0.6, Enum.EasingStyle.Back), { Position = UDim2.new(0.5, 0, 0, TOAST_Y) }):Play()
		task.spawn(function()
			for _ = 1, 6 do
				task.wait(0.07)
				if shown ~= mine then
					return
				end
				toast.Position = UDim2.new(0.5, math.random(-6, 6), 0, TOAST_Y + math.random(-3, 3))
			end
			toast.Position = UDim2.new(0.5, 0, 0, TOAST_Y)
		end)
		task.delay(if fragment then 6 else 4, function()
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
			local a = find(Catalog.ACHIEVEMENTS, id)
			if a then
				showToast("LOGRO: " .. a.name, a.desc, false)
			end
		elseif kind == "coleccionable" then
			local c = find(Catalog.COLLECTIBLES, id)
			if c then
				showToast("ENCONTRASTE: " .. c.name, c.desc, false)
			end
		elseif kind == "fragmento" then
			local f = Fragments.byId[id]
			if f then
				showToast("FRAGMENTO: " .. f.title, f.hint, true)
			end
		elseif kind == "cosmetico" then
			local k = Catalog.skinById[id]
			if k then
				showToast("COSMÉTICO: " .. k.name, "Póntelo en la colección.", false)
			end
		end
	end)

	panel, list = Ui.panel(gui, "Colección", Vector2.new(560, 520))
	panel.Active = true
	Ui.new("UIListLayout", { Padding = UDim.new(0, 4), SortOrder = Enum.SortOrder.LayoutOrder }, list)

	Remotes.Collection.OnClientEvent:Connect(function(d)
		if type(d) == "table" then
			for key in data do
				if type(d[key]) == "table" then
					data[key] = d[key]
				end
			end
			if panel.Visible then
				CollectionUi.refresh()
			end
		end
	end)
	CollectionUi.refresh()

	-- Botón arriba a la izquierda, bajo la barra del Hud: lejos del joystick y del botón de saltar en móvil
	Ui.button("Colección", {
		Size = UDim2.fromOffset(110, 40),
		Position = UDim2.fromOffset(6, 44),
		BackgroundColor3 = Color3.fromRGB(150, 80, 120),
	}, gui, function()
		if panel.Visible then
			panel.Visible = false
		else
			CollectionUi.open()
		end
	end).Font = Enum.Font.FredokaOne
end

return CollectionUi
