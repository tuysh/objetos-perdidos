-- Criatura nocturna (el hijo de Sol y la Luna) y penalización por muerte.
local Players = game:GetService("Players")
local PhysicsService = game:GetService("PhysicsService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local PlayerData = require(script.Parent.PlayerData)
local DayNight = require(script.Parent.DayNight)
local World = require(script.Parent.World)

local Creature = {}

local HIT_DISTANCE = 4
local EDGE = Config.REFUGE_RADIUS + 3 -- la criatura nunca pasa de aquí hacia el centro
local HIP_HEIGHT = 2

local models = {} -- [Model] = true (varias criaturas desde ciertas noches)
local lastHit = {} -- [Player] = os.clock()
local breaching = false -- durante una irrupción la criatura puede entrar al refugio
local night = 0 -- contador de noches, para cancelar irrupciones de noches pasadas

-- Grupos de colisión (World puede haberlos registrado ya).
local function setupGroups()
	for _, name in { "Refuge", "Creature" } do
		if not PhysicsService:IsCollisionGroupRegistered(name) then
			PhysicsService:RegisterCollisionGroup(name)
		end
	end
	PhysicsService:CollisionGroupSetCollidable("Refuge", "Creature", false)
end

local function Nights()
	return require(script.Parent.Nights)
end

-- El hijo de Sol y la Luna: demasiado alto, flaco, encorvado, con la carita de bebé que Sol le dio
-- (demasiado chica para la cabeza) y la mandíbula colgando. Las soldaduras "Twitch" las anima CreatureFx.
local SKIN = Color3.fromRGB(14, 12, 14)
local MASK = Color3.fromRGB(236, 226, 212)

local function shape(position: Vector3, silent: boolean): Model
	local m = Instance.new("Model")
	m.Name = "Criatura"

	local root = Instance.new("Part")
	root.Name = "HumanoidRootPart"
	root.Size = Vector3.new(2, 2, 1)
	root.Transparency = 1
	root.CanCollide = true
	root.CFrame = CFrame.new(position + Vector3.new(0, HIP_HEIGHT + 1, 0))
	root.Parent = m

	-- offset relativo al root (Y = 0 está 3 studs sobre el suelo; -Z es el frente)
	local function piece(name: string, size: Vector3, offset: CFrame, color: Color3, twitch: boolean, ball: boolean?): Part
		local p = Instance.new("Part")
		p.Name = name
		p.Size = size
		p.Color = color
		p.Material = Enum.Material.SmoothPlastic
		p.CanCollide, p.CanQuery, p.CanTouch, p.Massless = false, false, false, true
		if ball then
			p.Shape = Enum.PartType.Ball
		end
		p.CFrame = root.CFrame * offset
		local weld = Instance.new("Weld")
		weld.Name = if twitch then "Twitch" else "Weld"
		weld.Part0, weld.Part1, weld.C0 = root, p, offset
		weld.Parent = p
		p.Parent = m
		return p
	end
	local rad = math.rad
	local function at(x, y, z, rx, rz)
		return CFrame.new(x, y, z) * CFrame.Angles(rad(rx or 0), 0, rad(rz or 0))
	end

	piece("Pelvis", Vector3.new(1.3, 0.8, 0.8), at(0, 0.4, 0.2), SKIN, false)
	local spine = piece("Spine", Vector3.new(1, 2.6, 0.7), at(0, 1.9, 0, -20), SKIN, false)
	piece("Back", Vector3.new(1.4, 2.4, 0.9), at(0, 3.8, -0.9, -45), SKIN, true)
	piece("Shoulders", Vector3.new(2.8, 0.55, 0.7), at(0, 4.7, -1.7, -10), SKIN, false)
	for i = 1, 4 do -- costillas que se marcan
		piece("Rib", Vector3.new(1.6, 0.12, 0.8), at(0, 2.4 + i * 0.5, -0.4 - i * 0.3, -30), Color3.fromRGB(32, 26, 28), false)
	end
	piece("Neck", Vector3.new(0.35, 1.3, 0.35), at(0, 5.3, -2.3, -55), SKIN, true)
	local head = piece("Head", Vector3.new(1.9, 1.9, 1.9), at(0, 5.9, -3, 0, 8), SKIN, false, true)
	local mask = piece("Face", Vector3.new(0.75, 0.85, 0.1), at(0, 6.05, -3.93, 0, 8), if silent then Color3.fromRGB(20, 20, 20) else MASK, true)
	mask.Transparency = 1 -- solo se ve la carita redonda de la SurfaceGui
	local gui = Instance.new("SurfaceGui")
	gui.Face = Enum.NormalId.Front
	gui.LightInfluence = 0.3
	gui.CanvasSize = Vector2.new(80, 90)
	gui.Parent = mask
	local function dot(x, y, w, h, color: Color3)
		local f = Instance.new("Frame")
		f.AnchorPoint = Vector2.new(0.5, 0.5)
		f.Position, f.Size = UDim2.fromScale(x, y), UDim2.fromScale(w, h)
		f.BackgroundColor3, f.BorderSizePixel = color, 0
		Instance.new("UICorner", f).CornerRadius = UDim.new(0.5, 0)
		f.Parent = gui
	end
	dot(0.5, 0.5, 1, 1, if silent then Color3.fromRGB(20, 20, 20) else MASK) -- carita redonda
	dot(0.32, 0.4, 0.18, 0.2, Color3.new(0, 0, 0)) -- ojos: dos huecos
	dot(0.68, 0.42, 0.16, 0.18, Color3.new(0, 0, 0))
	dot(0.5, 0.72, 0.12, 0.08, Color3.fromRGB(60, 10, 10)) -- boquita
	piece("Jaw", Vector3.new(0.8, 1.1, 0.35), at(0, 4.9, -3.4, 25), SKIN, true)
	piece("Mouth", Vector3.new(0.6, 0.8, 0.2), at(0, 5.1, -3.65, 20), Color3.fromRGB(70, 0, 0), false)

	for _, sx in { -1, 1 } do
		piece("UpperArm", Vector3.new(0.3, 3.2, 0.3), at(sx * 1.5, 3.2, -1.9, 10, sx * 8), SKIN, true)
		piece("Forearm", Vector3.new(0.25, 3.2, 0.25), at(sx * 1.85, 0.1, -2.3, -15, sx * 4), SKIN, true)
		for f = -1, 1 do -- dedos larguísimos
			piece("Finger", Vector3.new(0.08, 1.3, 0.08), at(sx * 1.95 + f * 0.12, -2, -2.1 + f * 0.1, -10), SKIN, true)
		end
		piece("Thigh", Vector3.new(0.35, 2, 0.35), at(sx * 0.5, -0.5, 0.1, -25), SKIN, true)
		piece("Shin", Vector3.new(0.3, 2, 0.3), at(sx * 0.55, -2.1, 0.1, 25), SKIN, true)
	end

	if not silent then -- Noche silenciosa: negro absoluto, sin humo ni luz
		local smoke = Instance.new("ParticleEmitter")
		smoke.Color = ColorSequence.new(Color3.new(0, 0, 0))
		smoke.LightEmission = 0
		smoke.Size = NumberSequence.new(1.5, 4)
		smoke.Transparency = NumberSequence.new(0.4, 1)
		smoke.Lifetime = NumberRange.new(1, 2.5)
		smoke.Rate = 25
		smoke.Speed = NumberRange.new(0.5, 2)
		smoke.SpreadAngle = Vector2.new(180, 180)
		smoke.Parent = spine
		local rim = Instance.new("PointLight")
		rim.Color, rim.Range, rim.Brightness = Color3.fromRGB(140, 0, 0), 10, 2
		rim.Parent = head
		local hl = Instance.new("Highlight")
		hl.FillTransparency = 1
		hl.OutlineColor = Color3.fromRGB(90, 0, 0)
		hl.OutlineTransparency = 0.5
		hl.DepthMode = Enum.HighlightDepthMode.Occluded
		hl.Parent = m
	end
	m.PrimaryPart = root
	return m
end

-- Para otros módulos: el mismo aspecto, sin IA, sin padre (se puede anclar y animar).
function Creature.buildModel(position: Vector3): Model
	local m = shape(position, false)
	m.Name = "HijoDeSolYLuna"
	m.PrimaryPart.Anchored = true
	return m
end

local function distorted(name: string, parent: Instance, looped: boolean, volume: number): Sound
	local id, custom = Config.sound(name)
	local s = Instance.new("Sound")
	s.SoundId, s.Looped, s.Volume = id, looped, volume
	s.RollOffMode = Enum.RollOffMode.InverseTapered
	s.RollOffMinDistance, s.RollOffMaxDistance = 8, 120
	if not custom then
		s.PlaybackSpeed = if name == "Scream" then 0.7 else 0.35
		Instance.new("PitchShiftSoundEffect", s).Octave = 0.6
	end
	Instance.new("DistortionSoundEffect", s).Level = 0.85
	local eq = Instance.new("EqualizerSoundEffect")
	eq.LowGain, eq.MidGain, eq.HighGain = 10, 5, -4
	eq.Parent = s
	s.Parent = parent
	return s
end

local function build(position: Vector3, silent: boolean): Model
	local m = shape(position, silent)
	local root = m.PrimaryPart :: BasePart
	distorted("Growl", root, true, 1):Play()

	local humanoid = Instance.new("Humanoid")
	humanoid.RigType = Enum.HumanoidRigType.R15 -- sin piernas reales: R15 usa HipHeight para flotar
	humanoid.HipHeight = HIP_HEIGHT
	humanoid.RequiresNeck = false
	humanoid.WalkSpeed = Nights().creatureSpeed()
	humanoid.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
	humanoid.HealthDisplayType = Enum.HumanoidHealthDisplayType.AlwaysOff
	humanoid.Parent = m

	for _, d in m:GetDescendants() do
		if d:IsA("BasePart") then
			d.CollisionGroup = "Creature"
		end
	end
	m.Parent = workspace
	root:SetNetworkOwner(nil)
	return m
end

local function edgePosition(side: number): Vector3
	local half = Config.MAP_SIZE / 2 - 5
	local t = math.random(-half, half)
	if side == 1 then
		return Vector3.new(half, 0, t)
	elseif side == 2 then
		return Vector3.new(-half, 0, t)
	elseif side == 3 then
		return Vector3.new(t, 0, half)
	end
	return Vector3.new(t, 0, -half)
end

local function flat(v: Vector3): Vector3
	return Vector3.new(v.X, 0, v.Z)
end

local function findTarget(from: Vector3)
	local best, bestDist = nil, math.huge
	for _, player in Players:GetPlayers() do
		local character = player.Character
		local humanoid = character and character:FindFirstChildOfClass("Humanoid")
		local root = character and character:FindFirstChild("HumanoidRootPart")
		local away = math.max(math.abs(root and root.Position.X or 0), math.abs(root and root.Position.Z or 0)) > Config.MAP_SIZE / 2 + 50
		if humanoid and root and not away and not player:GetAttribute("InVision") and humanoid.Health > 0 and (breaching or not Config.isInRefuge(root.Position)) then
			local d = (flat(root.Position) - flat(from)).Magnitude
			if d < bestDist then
				best, bestDist = { player = player, humanoid = humanoid, root = root }, d
			end
		end
	end
	return best, bestDist
end

-- Devuelve un objetivo de movimiento que nunca entra en el refugio.
local function safeGoal(from: Vector3, goal: Vector3): Vector3
	if breaching then
		return goal
	end
	local center = flat(Config.REFUGE_CENTER)
	local toGoal = flat(goal) - flat(from)
	if toGoal.Magnitude < 0.1 then
		return goal
	end
	local fromC = flat(from) - center
	local dir = toGoal.Unit
	-- Cerca del borde y avanzando hacia dentro: rodear por la tangente.
	if fromC.Magnitude < EDGE + 4 and dir:Dot(-fromC.Unit) > 0 then
		local tangent = Vector3.new(-fromC.Z, 0, fromC.X).Unit
		if tangent:Dot(dir) < 0 then
			tangent = -tangent
		end
		return center + (fromC.Unit * (EDGE + 1)) + tangent * 6
	end
	if (flat(goal) - center).Magnitude < EDGE then
		return center + (flat(goal) - center).Unit * EDGE
	end
	return goal
end

local function damageFraction(player: Player): number
	local profile = PlayerData.get(player)
	local level = profile and profile.Upgrades.Health or 0
	return math.max(0.10, Config.BASE_DAMAGE_FRACTION - Config.DAMAGE_REDUCTION_PER_LEVEL * level) + Nights().damageBonus()
end

local function despawn()
	for m in models do
		m:Destroy()
	end
	table.clear(models)
end

local function spawnCreature(side: number)
	local pos = edgePosition(side)
	local m = build(pos + Vector3.new(0, require(script.Parent.TerrainGen).groundAt(pos.X, pos.Z), 0), Nights().mod() == "Silenciosa")
	models[m] = true
	local humanoid = m:FindFirstChildOfClass("Humanoid") :: Humanoid
	local root = m.PrimaryPart :: BasePart
	local base = humanoid.WalkSpeed
	local seen = {} -- [Player] = true: ya gritó al verlo
	local nextSprint, burstUntil, burstMult, stareUntil, nextStare = os.clock() + 6, 0, 1, 0, os.clock() + 10
	task.spawn(function()
		while models[m] and m.Parent do
			local now = os.clock()
			-- Seguro: si de algún modo entró al refugio, sacarla al borde.
			local fromC = flat(root.Position) - flat(Config.REFUGE_CENTER)
			if not breaching and fromC.Magnitude < EDGE - 1 then
				local out = fromC.Magnitude > 0.1 and fromC.Unit or Vector3.new(1, 0, 0)
				m:PivotTo(CFrame.new(flat(Config.REFUGE_CENTER) + out * EDGE + Vector3.new(0, HIP_HEIGHT + 1, 0)))
			end

			local target, dist = findTarget(root.Position)
			if target then
				local player = target.player
				if not seen[player] and dist < 60 then
					seen[player] = true
					local scream = distorted("Scream", root, false, 2)
					scream:Play()
					game:GetService("Debris"):AddItem(scream, 6)
				end
				-- Ritmo del pánico: ráfagas de carrera, y a veces se detiene a mirarte y se lanza.
				if now >= stareUntil and now >= nextStare and dist > 14 and dist < 40 and math.random() < 0.15 then
					stareUntil, nextStare = now + 1 + math.random() * 0.6, now + 12 + math.random() * 8
				end
				if now < stareUntil then
					humanoid.WalkSpeed = 0
					local look = flat(target.root.Position) - flat(root.Position)
					if look.Magnitude > 0.1 then
						root.CFrame = CFrame.lookAt(root.Position, root.Position + look)
					end
					burstUntil, burstMult = stareUntil + 0.9, 1.8 -- al terminar de mirar: embestida
				else
					if now >= nextSprint then
						nextSprint, burstUntil, burstMult = now + 5 + math.random() * 2, now + 1.5, 1.3
					end
					humanoid.WalkSpeed = base * (if now < burstUntil then burstMult else 1)
					humanoid:MoveTo(safeGoal(root.Position, target.root.Position))
				end
				if dist <= HIT_DISTANCE and (not lastHit[player] or now - lastHit[player] >= Config.CREATURE_HIT_COOLDOWN) then
					lastHit[player] = now
					target.player.Character:SetAttribute("LastHit", "Criatura")
					target.humanoid:TakeDamage(target.humanoid.MaxHealth * damageFraction(player))
				end
			else
				humanoid.WalkSpeed = base
				table.clear(seen)
				-- Nadie afuera: espera junto a la cerca (así una irrupción la encuentra cerca).
				local out = flat(root.Position) - flat(Config.REFUGE_CENTER)
				local post = if out.Magnitude > 0.1 then flat(Config.REFUGE_CENTER) + out.Unit * (EDGE + 2) else root.Position
				humanoid:MoveTo(safeGoal(root.Position, post))
			end
			task.wait(0.25)
		end
	end)
end

local function isNight(id: number): boolean
	return night == id and DayNight.getPhase() == "Night"
end

-- Irrupción: con suerte (según el nivel del refugio) la criatura entra al refugio un rato.
local function rollBreach()
	night += 1
	local id = night
	breaching = false
	local level = World.getRefugeLevel()
	local chance = math.clamp((Config.BREACH_CHANCE[level + 1] or 0) + (level < 3 and Nights().breachBonus() or 0), 0, 0.95)
	if Nights().number() <= 1 then
		chance *= 0.5 -- primera noche: aprender, no morir
	end
	if math.random() >= chance then
		return
	end
	local latest = math.max(20, Config.NIGHT_LENGTH - Config.BREACH_DURATION - Config.BREACH_WARNING - 10)
	task.delay(math.random(10, latest - 10), function() -- la alarma llega 10 s después
		if not isNight(id) then
			return
		end
		Remotes.Notify:FireAllClients("Algo rasca la cerca...")
		task.wait(10)
		if not isNight(id) then
			return
		end
		Remotes.Alarm:FireAllClients("¡La criatura está entrando al refugio! ¡CORRE!")
		task.wait(Config.BREACH_WARNING)
		if not isNight(id) then
			return
		end
		breaching = true
		task.wait(Config.BREACH_DURATION)
		if night == id and breaching then
			breaching = false
			Remotes.Notify:FireAllClients("La criatura se fue... por ahora.")
		end
	end)
end

local function onNight()
	despawn()
	local sides = { 1, 2, 3, 4 }
	for i = 1, math.min(4, Nights().creatureCount()) do
		spawnCreature(table.remove(sides, math.random(#sides)))
	end
	rollBreach()
end

local function onDay()
	breaching = false
	despawn()
end

-- Muerte: pierdes la bolsa y una mejora u objeto perdido al azar.
local function onDied(player: Player, character: Model)
	Nights().markDied(player)
	local hit = character:GetAttribute("LastHit")
	local cause = if hit == "Criatura" or hit == "Mina" then hit else "Otro"
	if cause == "Criatura" then
		require(script.Parent.Collection).award(player, "devorado")
	end
	local profile = PlayerData.get(player)
	if not profile then
		return
	end
	local messages = {}
	if #profile.Bag > 0 then
		table.clear(profile.Bag)
		table.insert(messages, "Perdiste todo lo que cargabas en la bolsa.")
	end

	local options = {}
	for id, level in profile.Upgrades do
		if level > 0 then
			table.insert(options, { kind = "up", id = id })
		end
	end
	for id in profile.Found do
		table.insert(options, { kind = "lost", id = id })
	end
	if #options > 0 then
		local pick = options[math.random(#options)]
		if pick.kind == "up" then
			profile.Upgrades[pick.id] -= 1
			local up = Config.UPGRADES[pick.id]
			table.insert(messages, "Perdiste un nivel de " .. (up and up.name or pick.id) .. ".")
		else
			profile.Found[pick.id] = nil
			require(script.Parent.Digging).forget(player, pick.id)
			local item = Config.getLostItem(pick.id)
			table.insert(messages, "Perdiste " .. (item and item.name or pick.id) .. ". Volvió a su escondite...")
		end
	end

	PlayerData.sync(player)
	for _, text in messages do
		Remotes.Notify:FireClient(player, text)
	end
	Remotes.DeathScreen:FireClient(player, cause, messages)
end

local function hookPlayer(player: Player)
	local function onCharacter(character: Model)
		local humanoid = character:WaitForChild("Humanoid", 10)
		if humanoid then
			(humanoid :: Humanoid).Died:Connect(function()
				onDied(player, character)
			end)
		end
	end
	player.CharacterAdded:Connect(onCharacter)
	if player.Character then
		task.spawn(onCharacter, player.Character)
	end
end

function Creature.start()
	setupGroups()
	DayNight.NightStarted.Event:Connect(onNight)
	DayNight.DayStarted.Event:Connect(onDay)
	if DayNight.getPhase() == "Night" then
		task.defer(onNight)
	end

	Players.PlayerAdded:Connect(hookPlayer)
	for _, player in Players:GetPlayers() do
		hookPlayer(player)
	end
	Players.PlayerRemoving:Connect(function(player)
		lastHit[player] = nil
	end)
end

return Creature
