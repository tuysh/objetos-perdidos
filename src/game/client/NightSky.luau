-- Fondo de noche inquietante (solo cliente): vigilantes en las colinas lejanas, brillo rojo en el horizonte y un ojo en las estrellas.
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")
local Config = require(game:GetService("ReplicatedStorage").Shared.Config)
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Ui = require(ReplicatedStorage.Common.Ui)

local NightSky = {}

local WATCHERS = { 6, 10 }
local R_MIN = Config.MAP_SIZE / 2 * 1.42 + 330 -- lejos incluso desde la esquina del mapa
local R_MAX = math.min(R_MIN + 150, Config.WORLD_RADIUS - 60)
local BAND_R = Config.WORLD_RADIUS + 40 -- brillo rojo detrás de las colinas del horizonte
local STARE_DOT, STARE_TIME = 0.985, 1

local function part(size: Vector3, cf: CFrame, color: Color3, parent: Instance, neon: boolean?): Part
	local p = Instance.new("Part")
	p.Size = size
	p.CFrame = cf
	p.Color = color
	p.Material = if neon then Enum.Material.Neon else Enum.Material.SmoothPlastic
	p.Anchored = true
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.CastShadow = false
	p.Parent = parent
	return p
end

local function buildWatcher(h: number): Model
	local black = Color3.new(0, 0, 0)
	local m = Instance.new("Model")
	local w = h * 0.03
	m.PrimaryPart = part(Vector3.one, CFrame.new(), black, m)
	m.PrimaryPart.Transparency = 1
	part(Vector3.new(w, h * 0.42, w), CFrame.new(-w * 1.2, h * 0.21, 0), black, m) -- piernas
	part(Vector3.new(w, h * 0.42, w), CFrame.new(w * 1.2, h * 0.21, 0), black, m)
	part(Vector3.new(w * 3, h * 0.34, w * 1.5), CFrame.new(0, h * 0.59, 0), black, m) -- torso
	part(Vector3.new(w * 0.7, h * 0.55, w * 0.7), CFrame.new(-w * 2.4, h * 0.5, 0), black, m) -- brazos larguísimos
	part(Vector3.new(w * 0.7, h * 0.55, w * 0.7), CFrame.new(w * 2.4, h * 0.5, 0), black, m)
	local head = part(Vector3.new(w * 1.8, h * 0.1, w * 1.5), CFrame.new(0, h * 0.81, 0), black, m)
	head.Shape = Enum.PartType.Ball
	local dot = h * 0.012
	for _, dx in { -1, 1 } do
		part(Vector3.one * dot, CFrame.new(dx * w * 0.4, h * 0.82, -w * 0.7), Color3.new(1, 1, 1), m, true)
	end
	return m
end

function NightSky.start()
	local params = RaycastParams.new()
	params.FilterType = Enum.RaycastFilterType.Include
	params.FilterDescendantsInstances = { workspace.Terrain }

	local folder, conn, band, bandParts, watchers, eyeGui, eyeAnchor, eyeDir
	local token = 0

	local function place(w)
		for _ = 1, 8 do
			local a, r = math.random() * math.pi * 2, R_MIN + math.random() * (R_MAX - R_MIN)
			local x, z = math.cos(a) * r, math.sin(a) * r
			local hit = workspace:Raycast(Vector3.new(x, 400, z), Vector3.new(0, -800, 0), params)
			if hit then
				w.pos, w.stare = hit.Position - Vector3.new(0, 1, 0), 0
				w.model.Parent = folder
				return
			end
		end
		w.model.Parent = nil
	end

	local function stop()
		token += 1
		if conn then
			conn:Disconnect()
			conn = nil
		end
		if folder then
			folder:Destroy()
			folder = nil
		end
	end

	local function startNight()
		stop()
		local my = token
		folder = Instance.new("Folder")
		folder.Name = "NightSky"
		folder.Parent = workspace
		watchers = {}
		for _ = 1, math.random(WATCHERS[1], WATCHERS[2]) do
			local h = math.random(60, 90)
			local w = { model = buildWatcher(h), h = h, pos = Vector3.zero, stare = 0 }
			table.insert(watchers, w)
			place(w)
		end
		-- brillo rojo en el horizonte
		local segs = 16
		bandParts = {}
		for i = 1, segs do
			local a = (i - 0.5) / segs * math.pi * 2
			local p = part(Vector3.new(2 * math.pi * BAND_R / segs + 6, 120, 4), CFrame.lookAt(Vector3.new(math.cos(a) * BAND_R, 170, math.sin(a) * BAND_R), Vector3.new(0, 170, 0)), Color3.fromRGB(150, 10, 10), folder, true)
			p.Transparency = 1
			TweenService:Create(p, TweenInfo.new(6), { Transparency = 0.88 }):Play()
			table.insert(bandParts, p)
		end
		-- ojo en el cielo
		eyeAnchor = part(Vector3.one, CFrame.new(), Color3.new(0, 0, 0), folder)
		eyeAnchor.Transparency = 1
		local az, el = math.random() * math.pi * 2, math.rad(math.random(25, 50))
		eyeDir = Vector3.new(math.cos(az) * math.cos(el), math.sin(el), math.sin(az) * math.cos(el))
		local bb = Ui.new("BillboardGui", { Size = UDim2.fromScale(560, 280), LightInfluence = 0, AlwaysOnTop = false, Adornee = eyeAnchor }, eyeAnchor)
		local grp = Ui.new("CanvasGroup", { Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, GroupTransparency = 1 }, bb)
		local almond = Ui.new("Frame", { Size = UDim2.fromScale(1, 0.7), Position = UDim2.fromScale(0, 0.15), BackgroundTransparency = 1 }, grp)
		Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, almond)
		Ui.new("UIStroke", { Color = Color3.fromRGB(230, 215, 215), Thickness = 5, Transparency = 0.3 }, almond)
		local iris = Ui.new("Frame", { Size = UDim2.fromScale(0.22, 0.44), Position = UDim2.fromScale(0.39, 0.28), BackgroundTransparency = 1 }, grp)
		Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, iris)
		Ui.new("UIStroke", { Color = Color3.fromRGB(230, 215, 215), Thickness = 4, Transparency = 0.3 }, iris)
		local pupil = Ui.new("Frame", { Size = UDim2.fromScale(0.09, 0.18), Position = UDim2.fromScale(0.455, 0.41), BackgroundColor3 = Color3.fromRGB(230, 215, 215), BackgroundTransparency = 0.3 }, grp)
		Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, pupil)
		task.delay(20 + math.random() * 90, function()
			if token ~= my then
				return
			end
			TweenService:Create(grp, TweenInfo.new(0.3), { GroupTransparency = 0.78 }):Play()
			task.wait(2)
			if token == my then
				TweenService:Create(grp, TweenInfo.new(0.3), { GroupTransparency = 1 }):Play()
			end
		end)

		local acc = 0
		conn = RunService.RenderStepped:Connect(function(dt)
			acc += dt
			if acc < 0.05 then
				return
			end
			dt, acc = acc, 0
			local cam = workspace.CurrentCamera
			if not cam then
				return
			end
			local cp, look = cam.CFrame.Position, cam.CFrame.LookVector
			eyeAnchor.CFrame = CFrame.new(cp + eyeDir * 900)
			for _, w in watchers do
				if w.model.Parent then
					local flat = Vector3.new(cp.X - w.pos.X, 0, cp.Z - w.pos.Z)
					w.model:PivotTo(CFrame.lookAt(w.pos, w.pos + (if flat.Magnitude > 1 then flat else Vector3.zAxis)))
					local dir = (w.pos + Vector3.new(0, w.h * 0.8, 0) - cp).Unit
					w.stare = if look:Dot(dir) > STARE_DOT then w.stare + dt else 0
					if w.stare > STARE_TIME then
						w.model.Parent = nil -- desaparece y reaparece en otro sitio
						task.delay(2 + math.random() * 4, function()
							if token == my then
								place(w)
							end
						end)
					end
				end
			end
		end)
	end

	local function onPhase()
		if workspace:GetAttribute("Phase") == "Night" then
			startNight()
		else
			stop()
		end
	end
	workspace:GetAttributeChangedSignal("Phase"):Connect(onPhase)
	onPhase()
end

return NightSky
