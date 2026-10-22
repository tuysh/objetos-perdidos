-- Destellos y marcas en el campo (solo los ve quien los mira: hay que hablar para ubicar algo).
--   Destello (Remotes.Beacon): un brillo breve, como una estrella, hacia un objeto perdido.
--     style.bright = el real (los falsos de la Noche de Ecos son más tenues)
--     style.long   = Noche Ciega: dura el doble     style.sound = Noche Silenciosa: suena una nota
--   Marca fija (Remotes.Marker): un bulto, una parte robada o el sobre del Cartero. pos nil = quitar.
--   Lámpara nivel 3: resalta los objetos sueltos cercanos.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Sfx = require(ReplicatedStorage.Common.Sfx)
local Theme = require(ReplicatedStorage.Common.Theme)
local Ui = require(ReplicatedStorage.Common.Ui)

local Beacons = {}

local player = Players.LocalPlayer
local folder = Instance.new("Folder")
folder.Name = "Beacons"
folder.Parent = workspace

local COLOR = Color3.fromRGB(255, 235, 170)
local markers = {} -- [key] = Part

-- Un destello dibujado (Ui.icon) que ocupa todo su BillboardGui y crece con él
local function sparkle(gui: BillboardGui, color: Color3, transparency: number): Frame
	local star = Ui.icon("sparkle", 48, color, gui)
	star.Size, star.Position = UDim2.fromScale(1, 1), UDim2.fromScale(0.5, 0.5)
	Ui.tint(star, color, transparency)
	return star
end

local function fadeTo(star: Frame, transparency: number, info: TweenInfo)
	for _, piece in star:GetChildren() do
		TweenService:Create(piece, info, { BackgroundTransparency = transparency }):Play()
	end
end

local function anchorAt(pos: Vector3): Part
	local anchor = Instance.new("Part")
	anchor.Anchored = true
	anchor.CanCollide = false
	anchor.CanQuery = false
	anchor.Transparency = 1
	anchor.Size = Vector3.new(1, 1, 1)
	anchor.Position = pos
	anchor.Parent = folder
	return anchor
end

local function flash(pos: Vector3, style)
	local bright = style.bright ~= false
	local hold = if style.long then 0.6 else 0.3
	local anchor = anchorAt(pos + Vector3.new(0, 6, 0))
	local gui = Instance.new("BillboardGui")
	gui.AlwaysOnTop = true
	gui.LightInfluence = 0
	gui.Size = UDim2.fromOffset(48, 48)
	gui.MaxDistance = 2000
	gui.Parent = anchor
	local star = sparkle(gui, if bright then COLOR else Color3.fromRGB(200, 190, 210), 1)

	local peak = if bright then 84 else 56
	local growIn = TweenService:Create(gui, TweenInfo.new(0.25), { Size = UDim2.fromOffset(peak, peak) })
	local shrink = TweenService:Create(gui, TweenInfo.new(if style.long then 1.8 else 0.9), { Size = UDim2.fromOffset(20, 20) })
	if style.sound then
		-- una nota de la nana, desde donde brilla
		Sfx.at(anchor, "beacon", { volume = 1.2, min = 60, max = 1200 })
	end
	task.spawn(function()
		fadeTo(star, if bright then 0 else 0.35, TweenInfo.new(0.25))
		growIn:Play()
		growIn.Completed:Wait()
		task.wait(hold)
		fadeTo(star, 1, TweenInfo.new(if style.long then 1.8 else 0.9))
		shrink:Play()
		shrink.Completed:Wait()
		task.wait(2)
		anchor:Destroy()
	end)
end

local function setMarker(key: string, pos: Vector3?, label: string?)
	if markers[key] then
		markers[key]:Destroy()
		markers[key] = nil
	end
	if not pos then
		return
	end
	local anchor = anchorAt(pos + Vector3.new(0, 4, 0))
	local gui = Instance.new("BillboardGui")
	gui.AlwaysOnTop = true
	gui.LightInfluence = 0
	gui.Size = UDim2.fromOffset(120, 54)
	gui.MaxDistance = 1500
	gui.Parent = anchor
	local star = Ui.icon("sparkle", 30, Color3.fromRGB(220, 180, 255), gui)
	star.Position = UDim2.new(0.5, 0, 0, 15)
	local text = Instance.new("TextLabel")
	text.BackgroundTransparency = 1
	text.Position, text.Size = UDim2.fromOffset(0, 30), UDim2.new(1, 0, 0, 20)
	text.Text = label or ""
	text.TextScaled = true
	text.TextColor3 = Color3.fromRGB(240, 220, 255)
	text.TextStrokeTransparency = 0.4
	text.FontFace = Theme.font.title
	text.Parent = gui
	-- late despacio para que se note entre las estrellas
	fadeTo(star, 0.5, TweenInfo.new(1.2, Enum.EasingStyle.Sine, Enum.EasingDirection.InOut, -1, true))
	markers[key] = anchor
end

-- Lámpara nivel 3: un contorno suave sobre los objetos sueltos a menos del alcance de la luz.
local function lootGlow()
	local highlighted = {}
	while true do
		task.wait(1)
		local level = player:GetAttribute("Lv_Lamp") or 0
		local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
		local glints = workspace:FindFirstChild("Glints")
		local range = Config.LAMP_RANGE[#Config.LAMP_RANGE]
		local seen = {}
		if level >= 3 and root and glints then
			for _, m in glints:GetChildren() do
				if m:IsA("Model") and m:GetAttribute("Loose") and m.PrimaryPart and (m.PrimaryPart.Position - root.Position).Magnitude <= range then
					seen[m] = true
					if not highlighted[m] then
						local h = Instance.new("Highlight")
						h.FillTransparency = 1
						h.OutlineColor = Color3.fromRGB(255, 220, 160)
						h.Parent = m
						highlighted[m] = h
					end
				end
			end
		end
		for m, h in highlighted do
			if not seen[m] or not m.Parent then
				h:Destroy()
				highlighted[m] = nil
			end
		end
	end
end

function Beacons.start()
	Remotes.Beacon.OnClientEvent:Connect(function(pos, style)
		if typeof(pos) == "Vector3" then
			flash(pos, if type(style) == "table" then style else {})
		end
	end)
	Remotes.Marker.OnClientEvent:Connect(function(key, pos, label)
		if type(key) == "string" then
			setMarker(key, if typeof(pos) == "Vector3" then pos else nil, if type(label) == "string" then label else nil)
		end
	end)
	task.spawn(lootGlow)
end

return Beacons
