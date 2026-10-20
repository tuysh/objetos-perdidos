-- Tabla diaria de noches sobrevividas (semilla del día: todos juegan el mismo mazo y el
-- mismo mapa de hoyos ese día). Un OrderedDataStore por fecha UTC. El récord personal y el
-- semanal viven en Collection (records).
--   submitDaily(player, nights)  el juego lo llama al amanecer (solo sube si es mejor)
--   topDaily(n)                  el lobby lo muestra: { { name, nights } } (con caché corta)
local Players = game:GetService("Players")
local DataStoreService = game:GetService("DataStoreService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Daily = require(ReplicatedStorage.Common.Daily)

local Records = {}

local PREFIX = "ObjetosPerdidos_Diario_"
local CACHE_SECONDS = 60

local cache = { key = "", at = 0, rows = {} }
local names = {} -- [userId] = nombre

local function store(key: string): OrderedDataStore?
	local ok, ds = pcall(function()
		return DataStoreService:GetOrderedDataStore(PREFIX .. key)
	end)
	return if ok then ds else nil
end

function Records.submitDaily(player: Player, nights: number)
	local ds = store(Daily.dateKey())
	if not ds then
		return
	end
	local userId = player.UserId
	task.spawn(function()
		local ok, err = pcall(function()
			ds:UpdateAsync(tostring(userId), function(old)
				return math.max(tonumber(old) or 0, math.floor(nights))
			end)
		end)
		if not ok then
			warn("[Records] no se pudo subir la noche diaria:", err)
		end
	end)
end

local function nameOf(userId: number): string
	if names[userId] then
		return names[userId]
	end
	local ok, name = pcall(function()
		return Players:GetNameFromUserIdAsync(userId)
	end)
	names[userId] = if ok then name else "???"
	return names[userId]
end

function Records.topDaily(n: number): { { name: string, nights: number } }
	local key = Daily.dateKey()
	if cache.key == key and os.clock() - cache.at < CACHE_SECONDS then
		return cache.rows
	end
	local rows = {}
	local ds = store(key)
	if ds then
		local ok, pages = pcall(function()
			return ds:GetSortedAsync(false, n)
		end)
		if ok and pages then
			for _, entry in pages:GetCurrentPage() do
				table.insert(rows, { name = nameOf(tonumber(entry.key) or 0), nights = entry.value })
			end
		end
	end
	cache = { key = key, at = os.clock(), rows = rows }
	return rows
end

function Records.start() end

return Records
