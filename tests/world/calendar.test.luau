-- Las tablas de ambos lugares comparten el mismo lunes y el mismo cambio de fecha en UTC.
local loadPlace = require("../support/load-place")
local day = 24 * 60 * 60
local cases = {
	{ 1451260800, "2015-W53" },
	{ 1451865600, "2016-W01" },
	{ 1546214400, "2019-W01" },
	{ 1582502400, "2020-W09" }, -- incluye el 29 de febrero
	{ 1609113600, "2020-W53" },
	{ 1609718400, "2021-W01" },
	{ 1735516800, "2025-W01" },
	{ 1798416000, "2026-W53" },
	{ 1799020800, "2027-W01" },
}
for _, place in { "game", "lobby" } do
	local test = loadPlace(place)
	local daily = test.load(test.place.ReplicatedStorage.Common.Daily)
	for _, case in cases do
		local monday, key = table.unpack(case)
		assert(daily.weekKey(monday - 1) < key)
		for offset = 0, 6 do
			local start = monday + offset * day
			assert(daily.weekKey(start) == key, key .. " día " .. offset)
			assert(daily.weekKey(start + day - 1) == key)
		end
		assert(daily.weekKey(monday + 7 * day) > key)
	end
	assert(daily.daySeed(1798761599) == 20261231)
	assert(daily.dateKey(1798761600) == "20270101")
end
print("Semanas de lunes a domingo, cambio de año, día bisiesto y medianoche UTC.")

-- La subida a cuatro tablas puede empezar el domingo y acabar el lunes.
local open = require("../support/chapter-runtime")
local rt = open("game", true)
local clock = 1799020799
rt.test.overrides.os.time = function() return clock end
local written, attempts, lookups = {}, 0, 0
rt.test.services.DataStoreService = {
	GetOrderedDataStore = function(_, name)
		return {
			UpdateAsync = function(_, key, change)
				assert(key == "42")
				written[name] = change(written[name] or 0)
				clock += 1
			end,
			GetSortedAsync = function(_, ascending, count)
				assert(not ascending and count == 5)
				attempts += 1
				if attempts == 1 then error("la tabla no respondió") end
				return { GetCurrentPage = function() return { { key = "42", value = 12 } } end }
			end,
		}
	end,
}
rt.test.services.Players = {
	GetNameFromUserIdAsync = function(_, id)
		assert(id == 42)
		lookups += 1
		if lookups == 1 then error("el nombre no respondió") end
		return "Test"
	end,
}
local common = rt.game.ServerScriptService.Common
local hard = rt.req(common.HardTables).HardTables
local daily = rt.req(common.Records).Records
hard:submit({ UserId = 42 }, 12, 16.9)
assert(written["ObjetosPerdidos_Hard_Semana_2026-W53"] == 12)
assert(written.ObjetosPerdidos_Hard_Diario_20270103 == 12)
assert(written.ObjetosPerdidos_Hard_Puntaje_v1 == 1690)
assert(written.ObjetosPerdidos_Diario_20270103 == nil)
assert(#daily:top(5) == 0)
assert(daily:top(5)[1].name == "???")
assert(daily:top(3)[1].nights == 12 and attempts == 2)
rt.task.wait(61)
assert(daily:top(5)[1].name == "Test")
assert(hard:top("today", 5)[1].value == 12 and attempts == 4 and lookups == 2)
print("Fechas fijas al comenzar el envío, sin mezclar modos ni memorizar fallos.")
