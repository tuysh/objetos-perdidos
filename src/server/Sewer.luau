-- Alcantarilla: algunos días aparece una tapa oxidada en el campo. Abajo hay un laberinto húmedo con agua roja.
-- Al fondo late algo (una mejora gratis). Al tomarlo, "el Ahogado" sale del fondo y sigue tus pasos exactos.
-- Si te alcanza te quita lo que ambicionaste; si subes por la escalera, saliste... pero algo de ti se queda abajo.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local PlayerData = require(script.Parent.PlayerData)
local DayNight = require(script.Parent.DayNight)
local TerrainGen = require(script.Parent.TerrainGen)

local Sewer = {}

local O = Config.SEWER_ORIGIN
local N = Config.SEWER_CELLS
local S = Config.SEWER_CELL_SIZE
local H = 10 -- altura de muros
local REFUGE_CF = CFrame.new(0, 4, 8)
local CATCH = 4
local CRUMB = 0.25

local entrance = nil -- { model, pos, id }
local appearances = 0
local used = {} -- [Player] = id de la aparición ya usada
local sess = {} -- [Player] = { state = "in"|"taken"|"chase"|"caught", entranceId, crumbs, nextCrumb, spawnAt, chaser, pos, dir, idx }
local startCF, exitPos, goalPos

local function collection()
	return require(script.Parent.Collection)
end

local function rootOf(player: Player): BasePart?
	local character = player.Character
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	local root = character and character:FindFirstChild("HumanoidRootPart")
	if humanoid and root and humanoid.Health > 0 then
		return root :: BasePart
	end
	return nil
end

local function teleport(player: Player, cf: CFrame)
	if player.Character then
		player.Character:PivotTo(cf)
	end
end

local function part(parent, size, cf, color, material, name)
	local p = Instance.new("Part")
	p.Name = name or "Part"
	p.Size = size
	p.CFrame = cf
	p.Color = color
	p.Material = material or Enum.Material.SmoothPlastic
	p.Anchored = true
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	p.Parent = parent
	return p
end

local function ghost(p)
	p.CanCollide, p.CanQuery, p.CanTouch = false, false, false
	return p
end

local function prompt(parent, action, object, hold, fn)
	local pr = Instance.new("ProximityPrompt")
	pr.ActionText = action
	pr.ObjectText = object
	pr.KeyboardKeyCode = Enum.KeyCode.E
	pr.HoldDuration = hold
	pr.MaxActivationDistance = 8
	pr.RequiresLineOfSight = false
	pr.Parent = parent
	pr.Triggered:Connect(fn)
	return pr
end

local function cellCenter(i: number, j: number): Vector3
	return O + Vector3.new((i - 0.5) * S, 0, (j - 0.5) * S)
end

---------------------------------------------------------------- laberinto

local function key(i, j)
	return i + (j - 1) * N
end

-- Backtracker recursivo (pila explícita). cells[k] = { E = abierto al este, S = abierto al sur (+Z) }
local function carve()
	local cells, visited = {}, {}
	for k = 1, N * N do
		cells[k] = { E = false, S = false }
	end
	local stack = { { 1, 1 } }
	visited[key(1, 1)] = true
	while #stack > 0 do
		local c = stack[#stack]
		local options = {}
		for _, d in { { 1, 0 }, { -1, 0 }, { 0, 1 }, { 0, -1 } } do
			local ni, nj = c[1] + d[1], c[2] + d[2]
			if ni >= 1 and ni <= N and nj >= 1 and nj <= N and not visited[key(ni, nj)] then
				table.insert(options, { ni, nj, d })
			end
		end
		if #options == 0 then
			table.remove(stack)
		else
			local n = options[math.random(#options)]
			local d = n[3]
			if d[1] == 1 then
				cells[key(c[1], c[2])].E = true
			elseif d[1] == -1 then
				cells[key(n[1], n[2])].E = true
			elseif d[2] == 1 then
				cells[key(c[1], c[2])].S = true
			else
				cells[key(n[1], n[2])].S = true
			end
			visited[key(n[1], n[2])] = true
			table.insert(stack, { n[1], n[2] })
		end
	end
	return cells
end

local function neighbors(cells, i, j)
	local out = {}
	if cells[key(i, j)].E then table.insert(out, { i + 1, j }) end
	if cells[key(i, j)].S then table.insert(out, { i, j + 1 }) end
	if i > 1 and cells[key(i - 1, j)].E then table.insert(out, { i - 1, j }) end
	if j > 1 and cells[key(i, j - 1)].S then table.insert(out, { i, j - 1 }) end
	return out
end

-- Celda más lejana desde (1,1) por BFS
local function farthest(cells)
	local dist = { [key(1, 1)] = 0 }
	local queue, head, best = { { 1, 1 } }, 1, { 1, 1 }
	while queue[head] do
		local c = queue[head]
		head += 1
		local d = dist[key(c[1], c[2])]
		if d > dist[key(best[1], best[2])] then
			best = c
		end
		for _, n in neighbors(cells, c[1], c[2]) do
			if not dist[key(n[1], n[2])] then
				dist[key(n[1], n[2])] = d + 1
				table.insert(queue, n)
			end
		end
	end
	return best
end

local flicker = {}

local function buildMaze()
	local folder = Instance.new("Folder")
	folder.Name = "Sewer"
	local cells = carve()
	local W = N * S
	local wallColor, floorColor = Color3.fromRGB(52, 46, 40), Color3.fromRGB(38, 34, 30)
	local slate = Enum.Material.Slate
	local mid = O + Vector3.new(W / 2, 0, W / 2)
	part(folder, Vector3.new(W + 2, 2, W + 2), CFrame.new(mid + Vector3.new(0, -1, 0)), floorColor, slate, "Floor")
	part(folder, Vector3.new(W + 2, 2, W + 2), CFrame.new(mid + Vector3.new(0, H + 1, 0)), Color3.fromRGB(30, 27, 24), slate, "Ceiling")
	part(folder, Vector3.new(1, H, W + 1), CFrame.new(O + Vector3.new(0, H / 2, W / 2)), wallColor, slate, "Wall")
	part(folder, Vector3.new(W + 1, H, 1), CFrame.new(O + Vector3.new(W / 2, H / 2, 0)), wallColor, slate, "Wall")

	local water = Color3.fromRGB(70, 0, 0)
	local function waterSlab(size, pos)
		local p = ghost(part(folder, size, CFrame.new(pos + Vector3.new(0, 0.15, 0)), water, Enum.Material.Glass, "Water"))
		p.Transparency, p.Reflectance = 0.15, 0.2
	end
	local goal = farthest(cells)
	for j = 1, N do
		for i = 1, N do
			local c, center = cells[key(i, j)], cellCenter(i, j)
			if not c.E then
				part(folder, Vector3.new(1, H, S + 1), CFrame.new(O + Vector3.new(i * S, H / 2, (j - 0.5) * S)), wallColor, slate, "Wall")
			else
				waterSlab(Vector3.new(S, 0.3, 3), center + Vector3.new(S / 2, 0, 0))
			end
			if not c.S then
				part(folder, Vector3.new(S + 1, H, 1), CFrame.new(O + Vector3.new((i - 0.5) * S, H / 2, j * S)), wallColor, slate, "Wall")
			else
				waterSlab(Vector3.new(3, 0.3, S), center + Vector3.new(0, 0, S / 2))
			end
			waterSlab(Vector3.new(4, 0.3, 4), center)
			local special = (i == 1 and j == 1) or (i == goal[1] and j == goal[2])
			if not special and math.random() < 1 / 6 then
				local off = Vector3.new(math.random(-3, 3), H - 0.2, math.random(-3, 3))
				local lamp = ghost(part(folder, Vector3.new(0.6, 0.3, 0.6), CFrame.new(center + off), Color3.fromRGB(120, 40, 20), Enum.Material.Neon, "Lamp"))
				local light = Instance.new("PointLight")
				light.Range = 8
				light.Brightness = 0.4
				light.Color = math.random() < 0.5 and Color3.fromRGB(200, 40, 25) or Color3.fromRGB(210, 100, 40)
				light.Parent = lamp
				if math.random() < 0.4 then
					table.insert(flicker, light)
				end
			end
		end
	end

	-- Inicio: escalera contra el muro oeste de (1,1) y una tapa en el techo
	local start = cellCenter(1, 1)
	local rust = Color3.fromRGB(70, 42, 28)
	local ladderX = O.X + 0.8
	for _, dz in { -0.9, 0.9 } do
		part(folder, Vector3.new(0.25, H, 0.25), CFrame.new(ladderX, O.Y + H / 2, start.Z + dz), rust, Enum.Material.CorrodedMetal, "Ladder")
	end
	for y = 1, H - 1, 1.2 do
		part(folder, Vector3.new(0.2, 0.15, 1.8), CFrame.new(ladderX, O.Y + y, start.Z), rust, Enum.Material.CorrodedMetal, "Rung")
	end
	local hatch = ghost(part(folder, Vector3.new(0.3, 3, 3), CFrame.new(ladderX + 1, O.Y + H - 0.1, start.Z) * CFrame.Angles(0, 0, math.rad(90)), rust, Enum.Material.CorrodedMetal, "Hatch"))
	hatch.Shape = Enum.PartType.Cylinder
	local glow = Instance.new("PointLight")
	glow.Range = 10
	glow.Brightness = 0.3
	glow.Color = Color3.fromRGB(200, 170, 130)
	glow.Parent = hatch
	exitPos = Vector3.new(ladderX + 0.5, O.Y + 3.5, start.Z)
	local exitPart = ghost(part(folder, Vector3.new(1, 1, 1), CFrame.new(exitPos), rust, nil, "Exit"))
	exitPart.Transparency = 1
	prompt(exitPart, "Subir", "Escalera", 0, function(player)
		Sewer.climb(player)
	end)
	startCF = CFrame.new(start + Vector3.new(1, 3, 0)) * CFrame.Angles(0, math.rad(-90), 0)

	-- Premio: algo que late
	goalPos = cellCenter(goal[1], goal[2])
	local heart = ghost(part(folder, Vector3.new(1.6, 1.6, 1.6), CFrame.new(goalPos + Vector3.new(0, 1.4, 0)), Color3.fromRGB(225, 180, 165), Enum.Material.Neon, "Algo que late"))
	heart.Shape = Enum.PartType.Ball
	heart.Transparency = 0.2
	local hl = Instance.new("PointLight")
	hl.Range = 9
	hl.Brightness = 0.5
	hl.Color = Color3.fromRGB(230, 150, 140)
	hl.Parent = heart
	local beat = TweenInfo.new(0.45, Enum.EasingStyle.Sine, Enum.EasingDirection.InOut, -1, true, 0.3)
	TweenService:Create(heart, beat, { Size = Vector3.new(1.95, 1.8, 1.9), Transparency = 0.45 }):Play()
	TweenService:Create(hl, beat, { Brightness = 0.15 }):Play()
	prompt(heart, "Tomar", "Algo que late", 0.6, function(player)
		Sewer.take(player)
	end)

	folder.Parent = workspace
end

---------------------------------------------------------------- entrada

local function removeEntrance()
	if entrance then
		entrance.model:Destroy()
		entrance = nil
	end
end

local function placeEntrance()
	removeEntrance()
	local half = Config.MAP_SIZE / 2 - Config.MAP_MARGIN
	local x, z
	for _ = 1, 40 do
		x, z = math.random(-half, half), math.random(-half, half)
		if (Vector3.new(x, 0, z) - Config.REFUGE_CENTER).Magnitude > Config.REFUGE_RADIUS + 40 then
			break
		end
	end
	local y = TerrainGen.groundAt(x, z)
	local pos = Vector3.new(x, y, z)
	appearances += 1
	local model = Instance.new("Model")
	model.Name = "Alcantarilla"
	local disc = part(model, Vector3.new(0.35, 4.5, 4.5), CFrame.new(pos + Vector3.new(0, 0.1, 0)) * CFrame.Angles(0, 0, math.rad(90)), Color3.fromRGB(62, 38, 26), Enum.Material.CorrodedMetal, "Tapa")
	disc.Shape = Enum.PartType.Cylinder
	for k = -1, 1 do
		part(model, Vector3.new(2.6, 0.05, 0.25), CFrame.new(pos + Vector3.new(0, 0.29, k * 0.8)), Color3.fromRGB(15, 8, 6), nil, "Ranura")
	end
	local vent = ghost(part(model, Vector3.new(2, 0.2, 2), CFrame.new(pos + Vector3.new(0, 0.4, 0)), Color3.new(), nil, "Vent"))
	vent.Transparency = 1
	local light = Instance.new("PointLight")
	light.Color = Color3.fromRGB(120, 10, 10)
	light.Brightness = 0.6
	light.Range = 7
	light.Parent = vent
	local steam = Instance.new("ParticleEmitter")
	steam.Color = ColorSequence.new(Color3.fromRGB(110, 15, 15))
	steam.Rate = 4
	steam.Lifetime = NumberRange.new(3, 5)
	steam.Speed = NumberRange.new(0.5, 1.2)
	steam.SpreadAngle = Vector2.new(15, 15)
	steam.Size = NumberSequence.new(1, 3.5)
	steam.Transparency = NumberSequence.new(0.6, 1)
	steam.RotSpeed = NumberRange.new(-20, 20)
	steam.EmissionDirection = Enum.NormalId.Top
	steam.Parent = vent
	local id = appearances
	prompt(vent, "Bajar", "Alcantarilla", 1, function(player)
		Sewer.enter(player, id)
	end)
	model.Parent = workspace
	entrance = { model = model, pos = pos, id = id }
	Remotes.Notify:FireAllClients("Huele a óxido en algún lugar del campo.")
end

local function surfaceCF(s): CFrame
	if entrance and entrance.id == s.entranceId then
		return CFrame.new(entrance.pos + Vector3.new(4, 3, 0))
	end
	return REFUGE_CF
end

---------------------------------------------------------------- el Ahogado

local PALE = Color3.fromRGB(200, 196, 184)

-- Parte delgada de a hasta b (coordenadas locales del modelo)
local function limb(model, base: CFrame, a: Vector3, b: Vector3, thick: number, color)
	local mid = (a + b) / 2
	return ghost(part(model, Vector3.new(thick, thick, (b - a).Magnitude), base * CFrame.lookAt(mid, b), color or PALE))
end

local function buildChaser(player: Player, pos: Vector3)
	local base = CFrame.new(pos)
	local model = Instance.new("Model")
	model.Name = "Ahogado_" .. player.UserId
	local root = ghost(part(model, Vector3.new(1, 1, 1), base, PALE, nil, "Root"))
	root.Transparency = 1
	model.PrimaryPart = root
	-- Piernas demasiado largas, tronco doblado hacia delante
	for _, sx in { -0.45, 0.45 } do
		limb(model, base, Vector3.new(sx, 0, 0.1), Vector3.new(sx * 0.8, 4.6, 0), 0.32)
	end
	local hip = CFrame.new(0, 4.6, 0) * CFrame.Angles(math.rad(-42), 0, 0)
	local torso = ghost(part(model, Vector3.new(0.9, 4.4, 0.55), base * hip * CFrame.new(0, 2.2, 0), PALE, nil, "Torso"))
	for k = 1, 5 do -- vértebras salidas
		ghost(part(model, Vector3.new(0.3, 0.3, 0.3), base * hip * CFrame.new(0, k * 0.8, 0.32), Color3.fromRGB(150, 140, 128), nil, "Spine")).Shape = Enum.PartType.Ball
	end
	local shoulder = (hip * CFrame.new(0, 4.2, 0)).Position
	-- Cabeza colgando, ladeada, sin ojos; solo una boca vertical negra
	local headCF = CFrame.new(shoulder + Vector3.new(0, 0.2, -0.9)) * CFrame.Angles(math.rad(25), 0, math.rad(14))
	local head = ghost(part(model, Vector3.new(0.85, 1.6, 0.85), base * headCF, Color3.fromRGB(210, 205, 194), nil, "Head"))
	limb(model, base, shoulder, (headCF * CFrame.new(0, -0.5, 0)).Position, 0.25)
	ghost(part(model, Vector3.new(0.1, 1.05, 0.05), head.CFrame * CFrame.new(0, -0.1, -0.44), Color3.new(0, 0, 0), nil, "Mouth"))
	-- Brazos larguísimos que se arrastran por el suelo
	for _, sx in { -1, 1 } do
		local a = shoulder + Vector3.new(sx * 0.6, 0, 0)
		local elbow = Vector3.new(sx * 1.2, 2.2, -3.4)
		local wrist = Vector3.new(sx * 1.0, 0.2, -1.6)
		limb(model, base, a, elbow, 0.26)
		limb(model, base, elbow, wrist, 0.22)
		for f = -1, 1 do
			limb(model, base, wrist, wrist + Vector3.new(f * 0.25 + sx * 0.1, 0, 1.3 + math.abs(f) * 0.3), 0.08, Color3.fromRGB(170, 160, 150))
		end
	end
	-- Goteo rojo oscuro
	for _, p in { torso, head } do
		local drip = Instance.new("ParticleEmitter")
		drip.Color = ColorSequence.new(Color3.fromRGB(80, 0, 0))
		drip.Rate = 18
		drip.Lifetime = NumberRange.new(0.8, 1.4)
		drip.Speed = NumberRange.new(0.2, 0.6)
		drip.Acceleration = Vector3.new(0, -25, 0)
		drip.Size = NumberSequence.new(0.14, 0.05)
		drip.LightEmission = 0
		drip.EmissionDirection = Enum.NormalId.Bottom
		drip.Parent = p
	end
	local light = Instance.new("PointLight")
	light.Color = Color3.fromRGB(150, 20, 20)
	light.Range = 7
	light.Brightness = 0.35
	light.Parent = torso
	local id, custom = Config.sound("Growl")
	local growl = Instance.new("Sound")
	growl.SoundId = id
	growl.Looped = true
	growl.Volume = 1.3
	growl.PlaybackSpeed = custom and 1 or 0.45
	growl.RollOffMinDistance = 6
	growl.RollOffMaxDistance = 70
	local dist = Instance.new("DistortionSoundEffect")
	dist.Level = 0.85
	dist.Parent = growl
	if not custom then
		local pitch = Instance.new("PitchShiftSoundEffect")
		pitch.Octave = 0.7
		pitch.Parent = growl
		local reverb = Instance.new("ReverbSoundEffect")
		reverb.DecayTime = 3
		reverb.Parent = growl
	end
	growl.Parent = torso
	model.Parent = workspace
	growl:Play()
	return model
end

local function destroyChaser(s)
	if s.chaser then
		s.chaser:Destroy()
		s.chaser = nil
	end
end

local function endSession(player: Player, state: string?)
	local s = sess[player]
	if not s then
		return
	end
	destroyChaser(s)
	sess[player] = nil
	if state then
		Remotes.SewerState:FireClient(player, state)
	end
end

local function caught(player: Player, s)
	s.state = "caught"
	destroyChaser(s)
	local profile = PlayerData.get(player)
	local lost = "No tenías nada. Se llevó tu nombre un rato."
	if profile then
		if profile.Money > 0 then
			lost = "Perdiste todo tu dinero ($" .. profile.Money .. ")" .. (#profile.Bag > 0 and " y lo que cargabas." or ".")
			profile.Money = 0
			table.clear(profile.Bag)
		else
			local owned = {}
			for id, level in profile.Upgrades do
				if level > 0 then
					table.insert(owned, id)
				end
			end
			if #owned > 0 then
				local id = owned[math.random(#owned)]
				profile.Upgrades[id] -= 1
				lost = "Perdiste un nivel de " .. Config.UPGRADES[id].name .. "."
			end
		end
		PlayerData.sync(player)
	end
	Remotes.SewerState:FireClient(player, "caught", { lines = { "Tu ambición te hizo perder más de tu humanidad.", lost } })
	collection().award(player, "ambicion")
	task.delay(3.5, function()
		if sess[player] == s then
			sess[player] = nil
			teleport(player, REFUGE_CF)
		end
	end)
end

local function flat(v: Vector3): Vector3
	return Vector3.new(v.X, O.Y + 0.5, v.Z)
end

local function stepChaser(player: Player, s, root: BasePart, dt: number, now: number)
	local step, pos = Config.SEWER_CHASER_SPEED * dt, s.pos
	while step > 0 and s.idx <= #s.crumbs do
		local d = flat(s.crumbs[s.idx]) - pos
		local m = d.Magnitude
		if m <= step then
			pos, step = pos + d, step - m
			s.idx += 1
		else
			pos, step = pos + d.Unit * step, 0
		end
		if m > 0.05 then
			s.dir = d.Unit
		end
	end
	s.pos = pos
	local bob = math.abs(math.sin(now * 9)) * 0.35
	local jitter = CFrame.Angles(math.rad(math.random(-5, 5)), math.rad(math.random(-7, 7)), math.rad(math.random(-5, 5)))
	s.chaser:PivotTo(CFrame.lookAt(pos, pos + s.dir) * CFrame.new(0, bob, 0) * jitter)
	if (flat(root.Position) - pos).Magnitude < CATCH then
		caught(player, s)
	end
end

---------------------------------------------------------------- flujo

function Sewer.enter(player: Player, id: number)
	if not entrance or entrance.id ~= id or sess[player] or used[player] == id or not rootOf(player) then
		return
	end
	used[player] = id
	sess[player] = { state = "in", entranceId = id }
	teleport(player, startCF)
	Remotes.SewerState:FireClient(player, "enter")
end

function Sewer.take(player: Player)
	local s, root = sess[player], rootOf(player)
	if not s or s.state ~= "in" or not root or (root.Position - goalPos).Magnitude > 12 then
		return
	end
	local profile = PlayerData.get(player)
	if not profile then
		return
	end
	local options = {}
	for _, id in Config.UPGRADE_ORDER do
		local def = Config.UPGRADES[id]
		if id ~= "Refuge" and def and (profile.Upgrades[id] or 0) < #def.costs then
			table.insert(options, id)
		end
	end
	local name
	if #options > 0 then
		local id = options[math.random(#options)]
		profile.Upgrades[id] = (profile.Upgrades[id] or 0) + 1
		name = Config.UPGRADES[id].name
	else
		profile.Money += 300
		name = "$300"
	end
	PlayerData.sync(player)
	s.state = "taken"
	s.crumbs, s.nextCrumb = {}, 0
	s.spawnAt = os.clock() + Config.SEWER_CHASE_DELAY
	Remotes.SewerState:FireClient(player, "reward", { name = name })
end

function Sewer.climb(player: Player)
	local s, root = sess[player], rootOf(player)
	if not s or not root or s.state == "caught" or (root.Position - exitPos).Magnitude > 12 then
		return
	end
	local cf = surfaceCF(s)
	if s.state == "in" then
		endSession(player, "exit")
		teleport(player, cf)
		return
	end
	endSession(player, "escaped")
	teleport(player, cf)
	local Collection = collection()
	Collection.award(player, "alcantarilla")
	Collection.rollCollectible(player, 0.5)
	require(script.Parent.Companion).deform(player)
	Remotes.Notify:FireClient(player, "Saliste. Algo de ti se quedó abajo.")
end

function Sewer.start()
	buildMaze()
	DayNight.DayStarted.Event:Connect(function()
		removeEntrance()
		if DayNight.getDay() >= Config.SEWER_FROM_DAY and math.random() < Config.SEWER_CHANCE then
			placeEntrance()
		end
	end)
	DayNight.NightStarted.Event:Connect(function()
		removeEntrance()
		-- La alcantarilla no es escondite: quien no tomó el premio sale escupido al anochecer
		for player, s in sess do
			if s.state == "in" then
				endSession(player, "exit")
				teleport(player, REFUGE_CF)
				Remotes.Notify:FireClient(player, "El agua subió. Te escupió afuera.")
			end
		end
	end)
	Players.PlayerRemoving:Connect(function(player)
		endSession(player)
		used[player] = nil
	end)

	RunService.Heartbeat:Connect(function(dt)
		local now = os.clock()
		for player, s in sess do
			local root = rootOf(player)
			if not root then
				endSession(player, "exit") -- murió o perdió el personaje
				continue
			end
			if s.state == "taken" or s.state == "chase" then
				if now >= s.nextCrumb then
					s.nextCrumb = now + CRUMB
					table.insert(s.crumbs, root.Position)
				end
				if s.state == "taken" and now >= s.spawnAt then
					s.state, s.idx = "chase", 1
					s.pos = flat(goalPos)
					s.dir = Vector3.new(0, 0, -1)
					s.chaser = buildChaser(player, s.pos)
					Remotes.SewerState:FireClient(player, "chase")
				elseif s.state == "chase" then
					stepChaser(player, s, root, dt, now)
				end
			end
		end
	end)

	task.spawn(function()
		while true do
			task.wait(0.12)
			for _, light in flicker do
				if math.random() < 0.25 then
					light.Enabled = math.random() < 0.6
				end
			end
		end
	end)
end

return Sewer
