-- Muerte: duele pero no hunde (docs/diseno-loop.md, sección 9).
--   · Bulto: la bolsa y los objetos perdidos que cargabas caen donde moriste, marcados con su
--     destello, hasta el siguiente atardecer. Uno por jugador: si mueres otra vez, el viejo se pierde
--     (sus objetos perdidos vuelven a esconderse). Los objetos ya entregados a Sol nunca se pierden.
--   · Una mejora al azar queda agrietada (−1 nivel efectivo): se arregla en la tienda o sola.
--   · Grietas: cada muerte abre una; con GRIETAS_MAX quedas fuera (espectador) y se guarda el récord.
--   · Regreso: de día, en el refugio enseguida con DAY_RESPAWN_HEALTH; de noche, al amanecer.
--   · Cualquiera puede rescatar el bulto de otro y traerlo al refugio (+BUNDLE_RESCUE_BONUS de su valor).
-- Los personajes NO aparecen solos (Players.CharacterAutoLoads = false en game.project.json):
-- este módulo decide cuándo se carga cada uno.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerScriptService = game:GetService("ServerScriptService")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local ItemsLook = require(ReplicatedStorage.Shared.Appearances.Items)
local Collection = require(ServerScriptService.Common.Collection)
local Run = require(script.Parent.Run)
local PlayerData = require(script.Parent.PlayerData)
local DayNight = require(script.Parent.DayNight)
local TerrainGen = require(script.Parent.TerrainGen)

local Death = {}
-- (player, cause) murió alguien (métricas, Eco)
Death.Died = Instance.new("BindableEvent")
-- Todos quedaron fuera: la partida terminó (Endings)
Death.AllOut = Instance.new("BindableEvent")

local folder = Instance.new("Folder")
folder.Name = "Bundles"
folder.Parent = workspace

local bundles = {} -- [userId] = { model, owner, ownerId, items, lost, carrier: Player?, born }
local waiting = {} -- [Player] = "day" | "dawn": esperando para volver
local hooked = {} -- [Player] = true

local function bundleValue(b): number
	local v = 0
	for _, item in b.items do
		v += item.value
	end
	return v
end

local function marker(key: string, pos: Vector3?, label: string?)
	Remotes.Marker:FireAllClients(key, pos, label)
end

-- Quita un bulto. lostToo = sus objetos perdidos vuelven a esconderse (se perdió sin rescatar).
local function removeBundle(ownerId: number, lostToo: boolean)
	local b = bundles[ownerId]
	if not b then
		return
	end
	bundles[ownerId] = nil
	if b.model then
		b.model:Destroy()
	end
	marker("bundle_" .. ownerId, nil)
	if lostToo then
		for _, id in b.lost do
			Run.setLost(id, "free")
		end
	end
end

-- Devuelve el contenido del bulto al dueño (lo que no quepa en la bolsa se vende solo).
local function restore(owner: Player, b)
	local profile = PlayerData.get(owner)
	if not profile then
		return 0
	end
	local overflow = 0
	for _, item in b.items do
		if not PlayerData.addToBag(owner, item) then
			overflow += item.value
		end
	end
	if overflow > 0 then
		PlayerData.addMoney(owner, overflow)
	end
	for _, id in b.lost do
		Run.setLost(id, "carried")
		PlayerData.carry(owner, id) -- recuperar del bulto no reinicia la piedad
	end
	PlayerData.sync(owner)
	return overflow
end

local function takeBundle(player: Player, b)
	if not b.model or not b.model.Parent or b.carrier then
		return
	end
	if player.UserId == b.ownerId then
		removeBundle(b.ownerId, false)
		restore(player, b)
		Remotes.Notify:FireClient(player, Lines.death.bundleBack)
		return
	end
	-- Rescate: lo cargas tú hasta el refugio
	b.carrier = player
	b.model:Destroy()
	b.model = nil
	marker("bundle_" .. b.ownerId, nil)
	player:SetAttribute("CarryBundle", b.ownerId)
	Remotes.Notify:FireClient(player, string.format(Lines.death.bundleCarry, b.ownerName))
end

local function makeBundle(player: Player, pos: Vector3)
	local profile = PlayerData.get(player)
	if not profile then
		return
	end
	local items = table.clone(profile.Bag)
	local lost = table.clone(profile.Carried)
	table.clear(profile.Bag)
	table.clear(profile.Carried)
	PlayerData.sync(player)
	-- Solo uno por jugador: el viejo se pierde
	if bundles[player.UserId] then
		removeBundle(player.UserId, true)
	end
	if #items == 0 and #lost == 0 then
		return
	end
	local at = Vector3.new(pos.X, TerrainGen.groundAt(pos.X, pos.Z), pos.Z)
	if math.max(math.abs(pos.X), math.abs(pos.Z)) > Config.MAP_SIZE / 2 + 50 then
		at = Config.REFUGE_CENTER + Vector3.new(-6, 0.4, 20) -- murió fuera del campo: el bulto aparece en el refugio
	end
	for _, id in lost do
		Run.setLost(id, "bundle")
	end
	local model = ItemsLook.build("Bulto", CFrame.new(at) * CFrame.Angles(0, math.random() * 6, 0), 1.4, nil)
	local hit = Instance.new("Part")
	hit.Name = "Hitbox"
	hit.Anchored, hit.CanCollide, hit.Transparency = true, false, 1
	hit.Size = Vector3.new(3, 3, 3)
	hit.Position = at + Vector3.new(0, 1.2, 0)
	hit.Parent = model
	model.PrimaryPart = hit
	local light = Instance.new("PointLight")
	light.Color, light.Range, light.Brightness = Color3.fromRGB(220, 190, 255), 10, 1.2
	light.Parent = hit
	local b = { model = model, ownerId = player.UserId, ownerName = player.DisplayName, items = items, lost = lost, carrier = nil, born = os.clock() }
	local prompt = Instance.new("ProximityPrompt")
	prompt.ActionText = Lines.death.bundleTake
	prompt.ObjectText = string.format(Lines.death.bundleOf, player.DisplayName)
	prompt.HoldDuration = 0.8
	prompt.MaxActivationDistance = 9
	prompt.RequiresLineOfSight = false
	prompt.Parent = hit
	prompt.Triggered:Connect(function(who)
		takeBundle(who, b)
	end)
	model.Parent = folder
	bundles[player.UserId] = b
	marker("bundle_" .. player.UserId, at, string.format(Lines.death.bundleOf, player.DisplayName))
	return b
end

-- Quien trae el bulto de otro al refugio se lo devuelve y cobra el rescate.
local function rescueTick()
	for ownerId, b in bundles do
		local carrier = b.carrier
		if carrier then
			local root = carrier.Character and carrier.Character:FindFirstChild("HumanoidRootPart")
			if not carrier.Parent then
				removeBundle(ownerId, true)
			elseif root and Config.isInRefuge(root.Position) then
				carrier:SetAttribute("CarryBundle", nil)
				removeBundle(ownerId, false)
				local owner = Players:GetPlayerByUserId(ownerId)
				local reward = math.floor(bundleValue(b) * Config.BUNDLE_RESCUE_BONUS + 0.5)
				if owner then
					restore(owner, b)
					Remotes.Notify:FireClient(owner, string.format(Lines.death.rescued, carrier.DisplayName))
				else
					restore(carrier, b) -- el dueño se fue: se lo queda quien lo trajo
				end
				PlayerData.addMoney(carrier, reward)
				Remotes.Notify:FireClient(carrier, string.format(Lines.death.rescueReward, reward))
			end
		end
	end
end

-- Mejora al azar (no del refugio) que queda agrietada. Devuelve su id o nil.
local function crackOne(profile): string?
	local options = {}
	for _, id in Config.UPGRADE_ORDER do
		if (profile.Upgrades[id] or 0) > 0 and not profile.Cracked[id] then
			table.insert(options, id)
		end
	end
	if #options == 0 then
		return nil
	end
	local id = options[math.random(#options)]
	profile.Cracked[id] = true
	return id
end

local function allOut(): boolean
	local any = false
	for _, player in Players:GetPlayers() do
		local profile = PlayerData.get(player)
		if profile then
			any = true
			if not profile.Out then
				return false
			end
		end
	end
	return any
end

local function loadCharacter(player: Player, health: number?)
	if not player.Parent then
		return
	end
	waiting[player] = nil
	player:SetAttribute("Spectating", nil)
	player:LoadCharacter()
	if health then
		local character = player.Character
		local humanoid = character and character:FindFirstChildOfClass("Humanoid")
		if humanoid then
			task.defer(function()
				humanoid.Health = humanoid.MaxHealth * health
			end)
		end
	end
end

local function onDied(player: Player, character: Model)
	local profile = PlayerData.get(player)
	if not profile then
		return
	end
	local hit = character:GetAttribute("LastHit")
	local cause = if hit == "Criatura" or hit == "Mina" or hit == "Luz" or hit == "Agua" then hit else "Otro"
	if cause == "Criatura" then
		Collection.award(player, "devorado")
	end
	local root = character:FindFirstChild("HumanoidRootPart")
	local pos = if root then root.Position else Config.REFUGE_CENTER
	local messages = {}
	local hadSomething = #profile.Bag > 0 or #profile.Carried > 0
	makeBundle(player, pos)
	if hadSomething then
		table.insert(messages, Lines.death.bundle)
	end
	local cracked = crackOne(profile)
	if cracked then
		table.insert(messages, string.format(Lines.death.cracked, Config.UPGRADES[cracked].name))
	end
	local night = DayNight.getPhase() == "Night"
	profile.Stats.deaths = (profile.Stats.deaths or 0) + 1
	profile.Streak = 0
	profile.CleanNights = 0
	if night then
		profile.PrevDiedNight = profile.DiedNight
		profile.DiedNight = DayNight.getDay()
	end
	profile.Grietas += 1
	local max = PlayerData.maxGrietas()
	table.insert(messages, string.format(Lines.death.grietas, profile.Grietas, max))
	if profile.Grietas >= max then
		profile.Out = true
		table.insert(messages, Lines.death.out)
	end
	require(script.Parent.Digging).forget(player)
	PlayerData.sync(player)
	local respawn = if profile.Out then "never" elseif night then "dawn" else "now"
	Remotes.DeathScreen:FireClient(player, cause, messages, respawn)
	Death.Died:Fire(player, cause)

	task.delay(Config.DEATH_SCREEN_TIME, function()
		if character.Parent then
			character:Destroy()
		end
		if not player.Parent then
			return
		end
		if profile.Out then
			player:SetAttribute("Spectating", "out")
			if allOut() then
				Death.AllOut:Fire()
			end
		elseif respawn == "now" and DayNight.getPhase() == "Day" then
			loadCharacter(player, Config.DAY_RESPAWN_HEALTH)
		else
			waiting[player] = "dawn"
			player:SetAttribute("Spectating", "night")
		end
	end)
end

local function hookPlayer(player: Player)
	if hooked[player] then
		return
	end
	hooked[player] = true
	player.CharacterAdded:Connect(function(character)
		local humanoid = character:WaitForChild("Humanoid", 10)
		if humanoid then
			(humanoid :: Humanoid).Died:Connect(function()
				onDied(player, character)
			end)
		end
	end)
	-- Primera aparición: si entra de noche, espera al amanecer como los demás (salvo la Noche 1).
	task.spawn(function()
		PlayerData.get(player)
		if DayNight.getPhase() == "Night" and DayNight.getDay() > 1 then
			waiting[player] = "dawn"
			player:SetAttribute("Spectating", "night")
		else
			loadCharacter(player)
		end
	end)
end

function Death.isWaiting(player: Player): boolean
	return waiting[player] ~= nil
end

-- Partida nueva: todos vuelven (sin bultos ni grietas).
function Death.reset()
	for ownerId in bundles do
		removeBundle(ownerId, false)
	end
	for _, player in Players:GetPlayers() do
		player:SetAttribute("CarryBundle", nil)
		loadCharacter(player)
	end
end

function Death.start()
	Players.CharacterAutoLoads = false
	Players.PlayerAdded:Connect(hookPlayer)
	for _, player in Players:GetPlayers() do
		hookPlayer(player)
	end
	Players.PlayerRemoving:Connect(function(player)
		waiting[player] = nil
		hooked[player] = nil
	end)
	-- Amanecer: vuelven los que murieron de noche
	DayNight.DayStarted.Event:Connect(function()
		for player in table.clone(waiting) do
			loadCharacter(player)
		end
	end)
	-- Atardecer: los bultos viejos se pierden
	DayNight.DuskStarted.Event:Connect(function()
		local now = os.clock()
		for ownerId, b in bundles do
			if not b.carrier and now - b.born > 30 then
				removeBundle(ownerId, true)
			end
		end
	end)
	task.spawn(function()
		while true do
			task.wait(0.5)
			rescueTick()
		end
	end)
end

return Death
