-- Logros y coleccionables: lo ÚNICO que se guarda en el juego (DataStore).
local Players = game:GetService("Players")
local DataStoreService = game:GetService("DataStoreService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)

local Collection = {}

local ROOM_POS = Vector3.new(3000, -200, 3000)
local ROOM_RANGE = 40
local SAVE_DELAY = 5
local CLIENT_COOLDOWN = 1

local store = nil
local warned = false
local states = {} -- [player] = { ach, col, loaded, canSave, dirty, scheduled, pending, last }
local inRoom = {}
local saving = 0 -- guardados en curso (BindToClose los espera)

local achById, colById = {}, {}
for _, a in Config.ACHIEVEMENTS do
	achById[a.id] = a
end
for _, c in Config.COLLECTIBLES do
	colById[c.id] = c
end

local function snapshot(st)
	return { achievements = table.clone(st.ach), collectibles = table.clone(st.col) }
end

local function count(t): number
	local n = 0
	for _ in t do
		n += 1
	end
	return n
end

local function save(player, st)
	st.scheduled = false
	if not st.canSave or not st.dirty or not store then
		return
	end
	st.dirty = false
	saving += 1
	local ok, err = pcall(function()
		store:UpdateAsync("u_" .. st.userId, function(old)
			-- unión con lo guardado: nunca se pierde un logro
			local out = { achievements = {}, collectibles = {} }
			if type(old) == "table" then
				for k in old.achievements or {} do
					out.achievements[k] = true
				end
				for k in old.collectibles or {} do
					out.collectibles[k] = true
				end
			end
			for k in st.ach do
				out.achievements[k] = true
			end
			for k in st.col do
				out.collectibles[k] = true
			end
			return out
		end)
	end)
	saving -= 1
	if not ok then
		st.dirty = true
		warn("[Collection] no se pudo guardar:", err)
	end
end

local function markDirty(player, st)
	st.dirty = true
	if st.scheduled or not st.canSave then
		return
	end
	st.scheduled = true
	task.delay(SAVE_DELAY, function()
		save(player, st)
	end)
end

local function grant(player, st, kind, id)
	local set = if kind == "logro" then st.ach else st.col
	if set[id] then
		return
	end
	set[id] = true
	markDirty(player, st)
	Remotes.Award:FireClient(player, kind, id)
	Remotes.Collection:FireClient(player, snapshot(st))
end

function Collection.award(player: Player, id: string)
	local st = states[player]
	if not st or not achById[id] then
		return
	end
	if not st.loaded then
		table.insert(st.pending, { "logro", id })
		return
	end
	grant(player, st, "logro", id)
end

function Collection.rollCollectible(player: Player, chance: number)
	local st = states[player]
	if not st or not st.loaded or math.random() >= chance then
		return
	end
	local free = {}
	for _, c in Config.COLLECTIBLES do
		if not st.col[c.id] then
			table.insert(free, c.id)
		end
	end
	if #free == 0 then
		return
	end
	grant(player, st, "coleccionable", free[math.random(#free)])
	if count(st.col) >= 5 then
		grant(player, st, "logro", "coleccionista")
	end
end

-- Da un coleccionable concreto (recompensas de NPCs). Si aún no cargó, queda pendiente.
function Collection.give(player: Player, id: string)
	local st = states[player]
	if not st or not colById[id] or st.col[id] then
		return
	end
	if not st.loaded then
		table.insert(st.pending, { "coleccionable", id })
		return
	end
	grant(player, st, "coleccionable", id)
	if count(st.col) >= 5 then
		grant(player, st, "logro", "coleccionista")
	end
end

local function load(player: Player)
	local st = {
		ach = {},
		col = {},
		loaded = false,
		canSave = false,
		dirty = false,
		scheduled = false,
		pending = {},
		last = 0,
		userId = player.UserId,
	}
	states[player] = st
	if store then
		for attempt = 1, 3 do
			local ok, data = pcall(function()
				return store:GetAsync("u_" .. player.UserId)
			end)
			if ok then
				if type(data) == "table" then
					for k in data.achievements or {} do
						if achById[k] then
							st.ach[k] = true
						end
					end
					for k in data.collectibles or {} do
						if colById[k] then
							st.col[k] = true
						end
					end
				end
				st.canSave = true
				break
			end
			if attempt == 3 then
				warn("[Collection] no se pudo cargar a", player.Name, data)
			else
				task.wait(2 * attempt)
			end
		end
	end
	if not player.Parent then
		return
	end
	st.loaded = true
	Remotes.Collection:FireClient(player, snapshot(st))
	for _, p in st.pending do
		grant(player, st, p[1], p[2])
	end
	st.pending = {}
end

function Collection.start()
	local ok, ds = pcall(function()
		return DataStoreService:GetDataStore(Config.COLLECTION_DATASTORE)
	end)
	if ok then
		store = ds
	end
	-- Studio sin acceso a la API: GetAsync falla y se usa un perfil vacío sin guardar
	if not store and not warned then
		warned = true
		warn("[Collection] DataStore no disponible: logros sin guardar.")
	end

	local function onAdded(player: Player)
		if not states[player] then
			task.spawn(load, player)
		end
	end
	Players.PlayerAdded:Connect(onAdded)
	for _, p in Players:GetPlayers() do
		onAdded(p)
	end

	Players.PlayerRemoving:Connect(function(player)
		local st = states[player]
		states[player] = nil
		inRoom[player] = nil
		if st then
			save(player, st)
		end
	end)

	game:BindToClose(function()
		for player, st in states do
			task.spawn(save, player, st)
		end
		-- esperar también los guardados de PlayerRemoving (si no, el servidor se cierra a mitad)
		local deadline = os.clock() + 25
		while saving > 0 and os.clock() < deadline do
			task.wait(0.5)
		end
	end)

	Remotes.ClientEvent.OnServerEvent:Connect(function(player, id)
		if type(id) ~= "string" or not Config.CLIENT_ACHIEVEMENTS[id] then
			return
		end
		local st = states[player]
		if not st then
			return
		end
		local now = os.clock()
		if now - st.last < CLIENT_COOLDOWN then
			return
		end
		st.last = now
		Collection.award(player, id)
	end)

	-- Habitación amarilla (fuera del mapa)
	task.spawn(function()
		while true do
			task.wait(1)
			for _, player in Players:GetPlayers() do
				local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
				local near = root ~= nil and (root.Position - ROOM_POS).Magnitude < ROOM_RANGE
				if near and not inRoom[player] then
					Collection.award(player, "habitacion")
					Collection.rollCollectible(player, 0.2)
				end
				inRoom[player] = near
			end
		end
	end)
end

return Collection
