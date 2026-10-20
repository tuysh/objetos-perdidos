-- Lo ÚNICO que se guarda entre partidas (DataStore Catalog.COLLECTION_DATASTORE). Lo usan
-- los dos places: el juego otorga y el lobby muestra. Nada de esto da poder de combate.
--
-- Perfil guardado (todas las claves son opcionales: los datos viejos solo tienen las dos primeras):
--   achievements, collectibles, fragments, skins, requests   conjuntos { [id] = true }
--   counters  { visitorBelieved, sewerVisits, runsFinished, ... } números (al unir: el mayor)
--   records   { best, bestScore, week, weekBest }    noches sobrevividas; bestScore = con modificadores
--   lastRun   { money, at }                          para «El cuerpo con tu ropa»
--   equipped  { eco, lamp, wallpaper, hat }          cosméticos puestos (gana el más reciente)
--
-- API del servidor:
--   award(p, id) · give(p, id) · rollCollectible(p, chance) · fragment(p, id) · skin(p, id) · request(p, id)
--   has(p, set, id) · count(p, set) · counter(p, key) · addCounter(p, key, delta)
--   record(p, nights, score) · setLastRun(p, money) · lastRun(p) · equipped(p) · equip(p, slot, id)
--   isLoaded(p) · Loaded (BindableEvent: player) · snapshot(p)
local Players = game:GetService("Players")
local DataStoreService = game:GetService("DataStoreService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Catalog = require(ReplicatedStorage.Common.Catalog)
local Fragments = require(ReplicatedStorage.Common.Fragments)
local Daily = require(ReplicatedStorage.Common.Daily)
local Remotes = require(ReplicatedStorage.Common.CollectionRemotes)

local Collection = {}
Collection.Loaded = Instance.new("BindableEvent")

local SAVE_DELAY = 5
local CLIENT_COOLDOWN = 1

-- Conjuntos guardados → catálogo que los valida y "kind" con el que se avisa al cliente.
local SETS = {
	achievements = { valid = Catalog.achievementById, kind = "logro" },
	collectibles = { valid = Catalog.collectibleById, kind = "coleccionable" },
	fragments = { valid = Fragments.byId, kind = "fragmento" },
	skins = { valid = Catalog.skinById, kind = "cosmetico" },
	requests = { valid = nil, kind = nil }, -- peticiones del visitante (ids libres, sin aviso)
}

local store = nil
local states = {} -- [player] = { data, loaded, canSave, dirty, scheduled, pending, last, userId }
local saving = 0 -- guardados en curso (BindToClose los espera)

local function emptyData()
	local d = { counters = {}, records = {}, lastRun = nil, equipped = {} }
	for name in SETS do
		d[name] = {}
	end
	return d
end

local function count(t): number
	local n = 0
	for _ in t do
		n += 1
	end
	return n
end

-- Copia segura de lo guardado (o de lo que viene del cliente): solo claves conocidas y válidas.
local function sanitize(raw): typeof(emptyData())
	local d = emptyData()
	if type(raw) ~= "table" then
		return d
	end
	for name, def in SETS do
		if type(raw[name]) == "table" then
			for id in raw[name] do
				if type(id) == "string" and (not def.valid or def.valid[id]) then
					d[name][id] = true
				end
			end
		end
	end
	if type(raw.counters) == "table" then
		for k, v in raw.counters do
			if type(k) == "string" and type(v) == "number" then
				d.counters[k] = v
			end
		end
	end
	if type(raw.records) == "table" then
		for _, k in { "best", "bestScore", "weekBest" } do
			if type(raw.records[k]) == "number" then
				d.records[k] = raw.records[k]
			end
		end
		if type(raw.records.week) == "string" then
			d.records.week = raw.records.week
		end
	end
	if type(raw.lastRun) == "table" and type(raw.lastRun.money) == "number" and type(raw.lastRun.at) == "number" then
		d.lastRun = { money = raw.lastRun.money, at = raw.lastRun.at }
	end
	if type(raw.equipped) == "table" then
		for slot, id in raw.equipped do
			if type(slot) == "string" and type(id) == "string" then
				d.equipped[slot] = id
			end
		end
	end
	return d
end

-- Une lo guardado con lo de esta sesión: nunca se pierde un logro ni baja un récord.
local function merge(old, mine)
	local out = sanitize(old)
	for name in SETS do
		for id in mine[name] do
			out[name][id] = true
		end
	end
	for k, v in mine.counters do
		out.counters[k] = math.max(out.counters[k] or 0, v)
	end
	out.records.best = math.max(out.records.best or 0, mine.records.best or 0)
	out.records.bestScore = math.max(out.records.bestScore or 0, mine.records.bestScore or 0)
	if mine.records.week and mine.records.week ~= out.records.week and mine.records.week > (out.records.week or "") then
		out.records.week, out.records.weekBest = mine.records.week, mine.records.weekBest
	elseif mine.records.week == out.records.week then
		out.records.weekBest = math.max(out.records.weekBest or 0, mine.records.weekBest or 0)
	end
	if mine.lastRun and (not out.lastRun or mine.lastRun.at >= out.lastRun.at) then
		out.lastRun = mine.lastRun
	end
	for slot, id in mine.equipped do
		out.equipped[slot] = id
	end
	return out
end

function Collection.snapshot(player: Player)
	local st = states[player]
	if not st then
		return nil
	end
	local d = st.data
	local snap = { counters = table.clone(d.counters), records = table.clone(d.records), equipped = table.clone(d.equipped) }
	for name in SETS do
		snap[name] = table.clone(d[name])
	end
	return snap
end

local function push(player: Player)
	local snap = Collection.snapshot(player)
	if snap then
		Remotes.Collection:FireClient(player, snap)
	end
end

local function save(st)
	st.scheduled = false
	if not st.canSave or not st.dirty or not store then
		return
	end
	st.dirty = false
	saving += 1
	local ok, err = pcall(function()
		store:UpdateAsync("u_" .. st.userId, function(old)
			return merge(old, st.data)
		end)
	end)
	saving -= 1
	if not ok then
		st.dirty = true
		warn("[Collection] no se pudo guardar:", err)
	end
end

local function markDirty(player: Player, st)
	st.dirty = true
	push(player)
	if st.scheduled or not st.canSave then
		return
	end
	st.scheduled = true
	task.delay(SAVE_DELAY, function()
		save(st)
	end)
end

-- Cambios que llegan antes de que cargue el perfil quedan en cola y se aplican al cargar.
local function whenLoaded(player: Player, fn: (st: any) -> ())
	local st = states[player]
	if not st then
		return
	end
	if st.loaded then
		fn(st)
	else
		table.insert(st.pending, fn)
	end
end

-- Agrega un id a un conjunto. Avisa al cliente si es nuevo y el conjunto tiene "kind".
local function grant(player: Player, set: string, id: string): boolean
	local st = states[player]
	if not st or not st.loaded or st.data[set][id] then
		return false
	end
	st.data[set][id] = true
	markDirty(player, st)
	if SETS[set].kind then
		Remotes.Award:FireClient(player, SETS[set].kind, id)
	end
	return true
end

local function checkCollector(player: Player, st)
	if count(st.data.collectibles) >= 5 then
		grant(player, "achievements", "coleccionista")
	end
end

function Collection.award(player: Player, id: string)
	if not Catalog.achievementById[id] then
		return
	end
	whenLoaded(player, function()
		grant(player, "achievements", id)
	end)
end

function Collection.give(player: Player, id: string)
	if not Catalog.collectibleById[id] then
		return
	end
	whenLoaded(player, function(st)
		if grant(player, "collectibles", id) then
			checkCollector(player, st)
		end
	end)
end

function Collection.rollCollectible(player: Player, chance: number)
	local st = states[player]
	if not st or not st.loaded or math.random() >= chance then
		return
	end
	local free = {}
	for _, c in Catalog.COLLECTIBLES do
		if not st.data.collectibles[c.id] then
			table.insert(free, c.id)
		end
	end
	if #free > 0 and grant(player, "collectibles", free[math.random(#free)]) then
		checkCollector(player, st)
	end
end

function Collection.fragment(player: Player, id: string)
	if Fragments.byId[id] then
		whenLoaded(player, function()
			grant(player, "fragments", id)
		end)
	end
end

function Collection.skin(player: Player, id: string)
	if Catalog.skinById[id] then
		whenLoaded(player, function()
			grant(player, "skins", id)
		end)
	end
end

-- Petición del visitante cumplida (cuenta una vez para siempre).
function Collection.request(player: Player, id: string)
	whenLoaded(player, function()
		grant(player, "requests", id)
	end)
end

function Collection.isLoaded(player: Player): boolean
	local st = states[player]
	return st ~= nil and st.loaded
end

function Collection.has(player: Player, set: string, id: string): boolean
	local st = states[player]
	return st ~= nil and st.data[set] ~= nil and st.data[set][id] == true
end

function Collection.count(player: Player, set: string): number
	local st = states[player]
	return if st and st.data[set] then count(st.data[set]) else 0
end

function Collection.counter(player: Player, key: string): number
	local st = states[player]
	return st and st.data.counters[key] or 0
end

function Collection.addCounter(player: Player, key: string, delta: number)
	whenLoaded(player, function(st)
		st.data.counters[key] = (st.data.counters[key] or 0) + delta
		markDirty(player, st)
	end)
end

-- Récord de noches. `score` = noches × multiplicador de modificadores (tabla aparte).
function Collection.record(player: Player, nights: number, score: number?)
	whenLoaded(player, function(st)
		local r = st.data.records
		local week = Daily.weekKey()
		local changed = false
		if nights > (r.best or 0) then
			r.best, changed = nights, true
		end
		if score and score > (r.bestScore or 0) then
			r.bestScore, changed = score, true
		end
		if r.week ~= week then
			r.week, r.weekBest, changed = week, nights, true
		elseif nights > (r.weekBest or 0) then
			r.weekBest, changed = nights, true
		end
		if changed then
			markDirty(player, st)
		end
	end)
end

function Collection.records(player: Player): { best: number, bestScore: number, weekBest: number }
	local st = states[player]
	local r = st and st.data.records or {}
	local sameWeek = r.week == Daily.weekKey()
	return { best = r.best or 0, bestScore = r.bestScore or 0, weekBest = if sameWeek then r.weekBest or 0 else 0 }
end

function Collection.setLastRun(player: Player, money: number)
	whenLoaded(player, function(st)
		st.data.lastRun = { money = math.max(0, math.floor(money)), at = os.time() }
		markDirty(player, st)
	end)
end

function Collection.lastRun(player: Player): { money: number, at: number }?
	local st = states[player]
	return st and st.data.lastRun or nil
end

function Collection.equipped(player: Player): { [string]: string }
	local st = states[player]
	return if st then table.clone(st.data.equipped) else {}
end

-- Pone un cosmético (debe estar desbloqueado; id vacío = quitar).
function Collection.equip(player: Player, slot: string, id: string)
	whenLoaded(player, function(st)
		if id == "" then
			st.data.equipped[slot] = nil
		else
			local def = Catalog.skinById[id]
			if not def or def.slot ~= slot or not st.data.skins[id] then
				return
			end
			st.data.equipped[slot] = id
		end
		markDirty(player, st)
	end)
end

local function load(player: Player)
	local st = {
		data = emptyData(),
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
				st.data = sanitize(data)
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
	push(player)
	for _, fn in st.pending do
		fn(st)
	end
	st.pending = {}
	Collection.Loaded:Fire(player)
end

function Collection.start()
	local ok, ds = pcall(function()
		return DataStoreService:GetDataStore(Catalog.COLLECTION_DATASTORE)
	end)
	if ok then
		store = ds
	else
		-- Studio sin acceso a la API: perfil vacío sin guardar
		warn("[Collection] DataStore no disponible: nada se guarda.")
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
		if st then
			save(st)
		end
	end)

	game:BindToClose(function()
		for _, st in states do
			task.spawn(save, st)
		end
		-- esperar también los guardados de PlayerRemoving (si no, el servidor se cierra a mitad)
		local deadline = os.clock() + 25
		while saving > 0 and os.clock() < deadline do
			task.wait(0.5)
		end
	end)

	Remotes.ClientEvent.OnServerEvent:Connect(function(player, id)
		if type(id) ~= "string" or not Catalog.CLIENT_ACHIEVEMENTS[id] then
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
	Remotes.Equip.OnServerEvent:Connect(function(player, slot, id)
		if type(slot) == "string" and type(id) == "string" then
			Collection.equip(player, slot, id)
		end
	end)
end

return Collection
