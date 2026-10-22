-- El Nido del hijo: el cráter de pasto negro (siempre está) que se ABRE con el evento "Nido"
-- (docs/diseno-loop.md 6.1). Abierto: la respiración sube cada EVENT.Nido.breathEvery s; si
-- sigues dentro a los EVENT.Nido.wakeAfter s, el hijo despierta aunque sea de día. Hay ropa y
-- huesos de ciclos anteriores (se venden ×2) y, si el encargo de la Oculista está activo, su ojo.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Dialogues = require(ReplicatedStorage.Shared.Story.NpcDialogues)
local ItemsLook = require(ReplicatedStorage.Shared.Appearances.Items)
local MapIcons = require(ReplicatedStorage.Shared.MapIcons)

local Nest = {}

local RADIUS = 25
local LEAVE = 60
local CHASE_TIME = 10
local CHASE_SPEED = 20
local HIT_DISTANCE = 4

local Npcs
local center: Vector3? = nil
local breath: Sound? = nil
local opened = false
local loot = nil :: Folder?
local inside = {} -- [Player] = segundos dentro (abierto)
local chasing = {} -- [Player] = true
local lastHit = {} -- [Player] = os.clock()
local seen = {} -- [Player] = true: ya recibió el fragmento al entrar

local function server(name: string)
	return require(script.Parent.Parent[name])
end

local function build()
	local part = Npcs.part
	local y = Npcs.ground(Config.NEST_POS.X, Config.NEST_POS.Z)
	local c = Vector3.new(Config.NEST_POS.X, y, Config.NEST_POS.Z)
	center = c
	-- Pasto negro alrededor del cráter
	server("TerrainGen").paint(c, RADIUS + 6, Color3.fromRGB(26, 22, 26), 0.95)
	local region = Region3.new(c - Vector3.new(RADIUS + 6, 30, RADIUS + 6), c + Vector3.new(RADIUS + 6, 30, RADIUS + 6)):ExpandToGrid(4)
	for _, mat in { Enum.Material.Grass, Enum.Material.LeafyGrass } do
		workspace.Terrain:ReplaceMaterial(region, 4, mat, Enum.Material.Basalt) -- con el terreno de vóxeles
	end
	local nest = Instance.new("Model")
	nest.Name = "Nido"
	nest.Parent = workspace
	MapIcons.add(nest, "nest")
	local root = Color3.fromRGB(14, 11, 10)
	for i = 1, 36 do
		local a = i / 36 * math.pi * 2 + math.random() * 0.2
		local r = 10 + math.random() * 8
		local x, z = c.X + math.cos(a) * r, c.Z + math.sin(a) * r
		local len = 5 + math.random() * 7
		local p = part(nest, "Raiz", Vector3.new(len, 0.6 + math.random(), 0.6 + math.random()), CFrame.new(x, Npcs.ground(x, z) + 0.8, z) * CFrame.Angles(0, -a + math.rad(90 + math.random(-30, 30)), math.rad(math.random(-40, 40))), root, Enum.Material.Wood, Enum.PartType.Cylinder)
		p.CanCollide = true
	end
	local bone = Color3.fromRGB(215, 205, 185)
	for _ = 1, 22 do
		local a, r = math.random() * math.pi * 2, math.random() * 16
		local x, z = c.X + math.cos(a) * r, c.Z + math.sin(a) * r
		part(nest, "Hueso", Vector3.new(1.5 + math.random() * 1.5, 0.35, 0.35), CFrame.new(x, Npcs.ground(x, z) + 0.2, z) * CFrame.Angles(0, math.random() * 6, math.rad(math.random(-20, 20))), bone, Enum.Material.SmoothPlastic, Enum.PartType.Cylinder)
	end
	local anchor = part(nest, "Respira", Vector3.one, CFrame.new(c + Vector3.new(0, 1, 0)), Color3.new(), nil)
	anchor.Transparency = 1
	breath = Npcs.sound(anchor, "son.breath", 0, true, 0.8, 70)
	breath:Play()
end

-- Ropa y huesos de ciclos anteriores (y el ojo, si alguien tiene el encargo).
local function spawnLoot()
	local c = center :: Vector3
	loot = Instance.new("Folder")
	loot.Name = "NidoAbierto"
	loot.Parent = workspace
	for i = 1, Config.EVENT.Nido.loot do
		local a, r = i / Config.EVENT.Nido.loot * math.pi * 2, 6 + math.random() * 10
		local x, z = c.X + math.cos(a) * r, c.Z + math.sin(a) * r
		local m = server("Digging").makeLoose(Vector3.new(x, 0, z), "uncommon", "Huesos") -- se vende ×2
		m.Parent = loot
	end
	if Npcs.Oculista.questActive() then
		local eye = Npcs.part(loot, "OjoCaido", Vector3.new(0.9, 0.9, 0.9), CFrame.new(c + Vector3.new(0, 0.5, 0)), Color3.fromRGB(240, 235, 230), Enum.Material.SmoothPlastic, Enum.PartType.Ball)
		Npcs.part(loot, "Iris", Vector3.new(0.05, 0.45, 0.45), eye.CFrame * CFrame.new(0, 0.1, -0.44) * CFrame.Angles(0, math.rad(90), math.rad(-80)), Color3.fromRGB(150, 20, 30), Enum.Material.Neon, Enum.PartType.Cylinder)
		local glow = Instance.new("PointLight")
		glow.Color, glow.Range, glow.Brightness = Color3.fromRGB(255, 200, 200), 7, 0.8
		glow.Parent = eye
		local prompt = Instance.new("ProximityPrompt")
		prompt.ActionText = "Tomar"
		prompt.ObjectText = Config.QUEST_ITEMS.Oculista.name
		prompt.HoldDuration = 1.5
		prompt.RequiresLineOfSight = false
		prompt.MaxActivationDistance = 8
		prompt.Parent = eye
		prompt.Triggered:Connect(function(player)
			Npcs.Oculista.takeEye(player)
		end)
	end
	-- Se ve la "boca": un hueco oscuro al centro, con huesos más chicos
	ItemsLook.build("Huesos", CFrame.new(c + Vector3.new(2, 0.1, -3)), 2, loot)
end

function Nest.open()
	if opened or not center then
		return
	end
	opened = true
	table.clear(inside)
	spawnLoot()
	Remotes.Notify:FireAllClients(Dialogues.notifies.nestOpen)
end

function Nest.close()
	opened = false
	table.clear(inside)
	if loot then
		loot:Destroy()
		loot = nil
	end
end

function Nest.isOpen(): boolean
	return opened
end

-- El hijo sale de la tierra y persigue a quien se quedó demasiado.
local function chase(player: Player)
	chasing[player] = true
	local root = Npcs.getRoot(player)
	if not root or not center then
		chasing[player] = nil
		return
	end
	local growl = Npcs.sound(breath and breath.Parent or workspace, "son.scream", 1, false, 0.7, 120)
	growl:Play()
	game:GetService("Debris"):AddItem(growl, 6)
	Remotes.Notify:FireClient(player, Dialogues.notifies.nestAwake)
	local back = root.Position - root.CFrame.LookVector * 8
	local child = Npcs.childModel(Vector3.new(back.X, Npcs.ground(back.X, back.Z), back.Z))
	local rise = child:GetPivot()
	for i = 1, 10 do
		child:PivotTo(rise * CFrame.new(0, (i - 10) * 0.7, 0))
		task.wait(0.05)
	end
	Npcs.sound(child.PrimaryPart, "son.growl", 0.8, true, nil, 150):Play()
	local t0 = os.clock()
	while os.clock() - t0 < CHASE_TIME and player.Parent do
		local r, humanoid = Npcs.getRoot(player)
		if not r or not humanoid or Npcs.flatDist(r.Position, center) > LEAVE then
			break
		end
		Npcs.stepChild(child, r.Position, CHASE_SPEED, 0.1)
		local now = os.clock()
		if Npcs.flatDist(child:GetPivot().Position, r.Position) <= HIT_DISTANCE and (not lastHit[player] or now - lastHit[player] >= Config.SON_HIT_COOLDOWN) then
			lastHit[player] = now
			player.Character:SetAttribute("LastHit", "Criatura")
			humanoid:TakeDamage(Config.SON_DAMAGE)
		end
		task.wait(0.1)
	end
	local sink = child:GetPivot()
	for i = 1, 10 do
		child:PivotTo(sink * CFrame.new(0, -i * 0.8, 0))
		task.wait(0.05)
	end
	child:Destroy()
	inside[player] = 0
	chasing[player] = nil
end

function Nest.tick(dt: number)
	if not breath or not center then
		return
	end
	local cfg = Config.EVENT.Nido
	local worst, closest = 0, math.huge
	for _, player in Players:GetPlayers() do
		local root = Npcs.getRoot(player)
		local d = root and Npcs.flatDist(root.Position, center) or math.huge
		closest = math.min(closest, d)
		if opened and d <= RADIUS then
			if not seen[player] then
				seen[player] = true
				server("Run").fragment("el_nido")
			end
			local before = inside[player] or 0
			inside[player] = before + dt
			if math.floor(inside[player] / cfg.breathEvery) > math.floor(before / cfg.breathEvery) then
				Remotes.Notify:FireClient(player, Dialogues.notifies.nestBreath)
			end
			if inside[player] >= cfg.wakeAfter and not chasing[player] then
				task.spawn(chase, player)
			end
		elseif not chasing[player] then
			inside[player] = 0
		end
		worst = math.max(worst, inside[player] or 0)
	end
	if not opened then
		breath.Volume = 0
		return
	end
	-- la respiración sube a saltos, cada breathEvery segundos de quien esté dentro más tiempo
	local step = math.floor(worst / cfg.breathEvery)
	breath.PlaybackSpeed = 0.3 + step * 0.06
	breath.Volume = (if closest <= RADIUS then 0.8 + step * 0.15 else 0.4) * (0.6 + 0.4 * math.sin(os.clock() * (1.5 + step * 0.4)))
end

function Nest.init(core)
	Npcs = core
	task.spawn(build)
	Players.PlayerRemoving:Connect(function(player)
		inside[player], chasing[player], lastHit[player], seen[player] = nil, nil, nil, nil
	end)
end

return Nest
