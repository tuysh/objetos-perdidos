-- Lo que se guarda entre partidas, a la vista (ambos places): avisos al conseguir algo y el
-- panel con pestañas Fragmentos (el álbum), Logros, Cosas, Cosméticos y Récords.
-- El álbum muestra los fragmentos que faltan en silueta, con su pista; nunca dice para qué sirven.
-- En el juego, la mesa de Sol abre el álbum (CollectionUi.open("fragments")).
--   Abrir y cerrar: el botón · C · ↑ en la cruceta del mando. Pestañas: LB / RB.
local ContextActionService = game:GetService("ContextActionService")
local TweenService = game:GetService("TweenService")

local Catalog = require(script.Parent.Catalog)
local Fragments = require(script.Parent.Fragments)
local Remotes = require(script.Parent.CollectionRemotes)
local Theme = require(script.Parent.Theme)
local Input = require(script.Parent.Input)
local Ui = require(script.Parent.Ui)
local Sfx = require(script.Parent.Sfx)

local CollectionUi = {}

local C = Theme.color
local TOAST_Y = if Input.tenFoot() then 112 else 90 -- bajo la tarjeta de la fase

local TABS = {
	{ id = "fragments", label = "Álbum" },
	{ id = "achievements", label = "Logros" },
	{ id = "collectibles", label = "Cosas" },
	{ id = "skins", label = "Cosméticos" },
	{ id = "records", label = "Récords" },
}
local SLOT_NAMES = { eco = "Eco", lamp = "Lámpara", wallpaper = "Papel tapiz", hat = "Gorro" }
local SLOT_ORDER = { "eco", "lamp", "wallpaper", "hat" }

local data = { achievements = {}, collectibles = {}, fragments = {}, skins = {}, requests = {}, counters = {}, records = {}, equipped = {} }
local panel, list
local tab = "fragments"
local order = 0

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

local function nextOrder(): number
	order += 1
	return order
end

local function header(text: string)
	Ui.label({
		Text = text,
		Size = UDim2.new(1, 0, 0, 26),
		LayoutOrder = nextOrder(),
		TextXAlignment = Enum.TextXAlignment.Left,
		FontFace = Theme.font.title,
		TextColor3 = C.rose,
	}, list)
end

local function row(titleText: string, desc: string, owned: boolean, height: number?, button: { text: string, onClick: () -> (), name: string? }?)
	Ui.row(list, {
		title = titleText,
		desc = desc,
		dim = not owned,
		height = height,
		order = nextOrder(),
		button = if button then { text = button.text, color = C.pink, name = button.name, onClick = button.onClick } else nil,
	})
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
					row(f.title, f.text, true, 84)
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
	for _, slot in SLOT_ORDER do
		header(SLOT_NAMES[slot])
		for _, k in Catalog.SKINS do
			if k.slot == slot then
				local owned = data.skins[k.id] == true
				local on = data.equipped[slot] == k.id
				row(k.name, if owned then (if on then "Puesto." else "Desbloqueado.") else k.unlock, owned, nil, if owned
					then {
						text = if on then "Quitar" else "Poner",
						name = "skin_" .. k.id,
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
	Ui.keepSelection(panel, function()
		for _, c in list:GetChildren() do
			if c:IsA("GuiObject") then
				c:Destroy()
			end
		end
		order = 0
		Ui.tabs(list, panel, TABS, tab, function(id)
			tab = id
			list.CanvasPosition = Vector2.zero
			CollectionUi.refresh()
		end, nextOrder())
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
	end)
end

function CollectionUi.open(which: string?)
	if not panel then
		return
	end
	tab = which or tab
	CollectionUi.refresh()
	list.CanvasPosition = Vector2.zero
	panel.Visible = true
end

local function toggle()
	if panel.Visible then
		panel.Visible = false
	else
		CollectionUi.open()
	end
end

---------------------------------------------------------------------------------------------
-- Avisos
---------------------------------------------------------------------------------------------

function CollectionUi.start()
	-- Zona segura (no overlay): el botón y el panel no deben quedar bajo el notch
	local gui = Ui.screen("CollectionUi")
	gui.DisplayOrder = 20

	local toast = Ui.card({
		Size = UDim2.new(0.5, 0, 0, 76),
		AnchorPoint = Vector2.new(0.5, 0),
		Position = UDim2.new(0.5, 0, 0, -120),
		Visible = false,
	}, gui)
	Ui.new("UISizeConstraint", { MaxSize = Vector2.new(460, 76), MinSize = Vector2.new(240, 76) }, toast)
	Ui.fit(toast)
	local star = Ui.icon("sparkle", 34, C.butter, toast)
	star.Position = UDim2.new(0, 32, 0.5, 0)
	local title = Ui.label({
		Size = UDim2.new(1, -72, 0, 26),
		Position = UDim2.fromOffset(60, 8),
		FontFace = Theme.font.title,
		TextXAlignment = Enum.TextXAlignment.Left,
		TextColor3 = C.rose,
	}, toast)
	local desc = Ui.label({
		Size = UDim2.new(1, -72, 0, 30),
		Position = UDim2.fromOffset(60, 36),
		TextXAlignment = Enum.TextXAlignment.Left,
		TextColor3 = C.inkSoft,
	}, toast)
	local shown = 0

	local function showToast(text: string, sub: string, fragment: boolean)
		shown += 1
		local mine = shown
		title.Text, desc.Text = text, sub
		toast.BackgroundColor3 = if fragment then C.lavender else C.paper
		Ui.tint(star, if fragment then C.plum else C.warn)
		toast.Visible = true
		toast.Position = UDim2.new(0.5, 0, 0, -120)
		Sfx.play(if fragment then "ui.fragment" else "ui.achievement", { volume = if fragment then 0.8 else 0.6 })
		Input.rumble(if fragment then 0.45 else 0.3, 0.16, fragment)
		TweenService:Create(toast, TweenInfo.new(0.6, Enum.EasingStyle.Back), { Position = UDim2.new(0.5, 0, 0, TOAST_Y) }):Play()
		task.spawn(function()
			for _ = 1, 6 do
				task.wait(0.07)
				if shown ~= mine then
					return
				end
				star.Rotation = math.random(-25, 25)
			end
			star.Rotation = 0
		end)
		task.delay(if fragment then 6 else 4, function()
			if shown ~= mine then
				return
			end
			TweenService:Create(toast, TweenInfo.new(0.5), { Position = UDim2.new(0.5, 0, 0, -120) }):Play()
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

	panel, list = Ui.panel(gui, "Colección", Vector2.new(580, 560))
	Ui.new("UIListLayout", { Padding = UDim.new(0, 6), SortOrder = Enum.SortOrder.LayoutOrder }, list)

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

	-- Botón arriba a la derecha, bajo la vida: lejos del joystick y del botón de saltar en móvil
	local button = Ui.button("Colección", {
		Name = "OpenCollection",
		Size = UDim2.fromOffset(130, 38),
		Position = if Input.tenFoot() then UDim2.new(1, -24, 0, 102) else UDim2.new(1, -10, 0, 82),
		AnchorPoint = Vector2.new(1, 0),
		BackgroundColor3 = C.lavender,
		Selectable = true,
	}, gui, toggle)
	Ui.fit(button)
	Ui.glyph(Enum.KeyCode.C, Enum.KeyCode.DPadUp, { Size = UDim2.fromOffset(0, 24), Position = UDim2.new(0, -8, 0.5, 0), AnchorPoint = Vector2.new(1, 0.5) }, button)
	ContextActionService:BindAction("ToggleCollection", function(_, state, input)
		if state ~= Enum.UserInputState.Begin then
			return Enum.ContextActionResult.Pass
		end
		if input.KeyCode == Enum.KeyCode.DPadUp then
			if Ui.isModalOpen() then
				return Enum.ContextActionResult.Pass -- dentro de un panel la cruceta navega (B cierra)
			end
			CollectionUi.open()
			return Enum.ContextActionResult.Sink
		end
		toggle()
		return Enum.ContextActionResult.Sink
	end, false, Enum.KeyCode.C, Enum.KeyCode.DPadUp)
end

return CollectionUi
