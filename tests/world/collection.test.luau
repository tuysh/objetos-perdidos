-- Se ejecuta el servidor compilado con un almacén de prueba. Ningún acceso a cuentas ni a Roblox.
local r = require("@lune/roblox")
local open = require("../support/chapter-runtime")
local closes, snapshots, awards = {}, {}, {}
r.implementMethod("DataModel", "BindToClose", function(place, callback)
	closes[place] = callback
end)
r.implementMethod("Players", "GetPlayers", function(players)
	return players:GetChildren()
end)
r.implementMethod("RemoteEvent", "FireClient", function(event, who, value)
	if event.Name == "Snapshot" then snapshots[who] = value end
	if event.Name == "Award" then awards[who] = (awards[who] or 0) + 1 end
end)

local function session(initial)
	local rt = open("lobby", true)
	local db = { data = initial, reads = 0, writes = 0, failReads = 0, failWrites = 0 }
	function db:GetAsync(key)
		assert(key == "u_42")
		self.reads += 1
		if self.reads <= self.failReads then error("lectura simulada") end
		return self.data
	end
	function db:UpdateAsync(key, change)
		assert(key == "u_42" and not self.writing)
		self.writes += 1
		self.writing = true
		if self.duringSave then
			local callback = self.duringSave
			self.duringSave = nil
			callback()
		end
		self.writing = false
		if self.writes <= self.failWrites then error("escritura simulada") end
		self.data = change(self.data)
		-- Una transformación puede ejecutarse varias veces antes de confirmar la escritura.
		self.data = change(self.data)
		if self.loseReply then
			self.loseReply = false
			error("se perdió la confirmación")
		end
		return self.data
	end
	rt.test.services.DataStoreService = { GetDataStore = function() return db end }
	rt.test.overrides.warn = function() end
	local player = r.Instance.new("Player")
	player.Name, player.UserId = "Test", 42
	player.Parent = rt.game:GetService("Players")
	local collection = rt.req(rt.game.ServerScriptService.Common.Collection).Collection
	return rt, db, player, collection
end

do
	local rt, db, p, collection = session({
		versionFutura = { valor = 12 },
		skins = { lampara_rosa = true, manta = true },
		equipped = { lamp = "lampara_rosa", hat = "manta" },
		records = { best = 18, bestScore = 29, week = "2020-W10", weekBest = 16 },
		hardRecords = { best = 9, week = "9999-W01", weekBest = 3 },
	})
	collection:start()
	assert(collection:isLoaded(p) and collection:equipped(p, "lamp") == "lampara_rosa")
	assert(snapshots[p].saveState == nil)
	assert(snapshots[p].records.weekBest == 0 and snapshots[p].hardRecords.weekBest == 0)
	local equip = rt.game.ReplicatedStorage.CollectionRemotes.Equip.OnServerEvent
	for _, bad in { { "hat", "lampara_rosa" }, { "hat", "gorro_batida" }, { "otra", "" }, { "hat", {} } } do
		equip:Fire(p, table.unpack(bad))
	end
	equip:Fire(p, "hat", "manta")
	rt.task.wait(8)
	assert(db.writes == 0 and collection:equipped(p, "hat") == "manta")
	equip:Fire(p, "lamp", "")
	assert(not collection:equipped(p, "lamp"))
	-- Un guardado de otra sesión dejó otro gorro y otra preferencia de fantasma.
	db.data.equipped.hat = "gorro_batida"
	db.data.skins.gorro_batida = true
	db.data.hardGhostOff = true
	collection:submitRecord(p, 4, 5, "normal")
	collection:submitRecord(p, 8, 12, "hard")
	rt.task.wait(8)
	assert(not db.data.equipped.lamp and db.data.equipped.hat == "gorro_batida")
	assert(db.data.hardGhostOff and db.data.skins.lampara_rosa)
	assert(db.data.versionFutura.valor == 12)
	assert(db.data.records.best == 18 and db.data.records.weekBest == 4)
	assert(db.data.hardRecords.best == 9 and db.data.hardRecords.weekBest == 8)
	assert(db.data.records.bestScore == 29 and db.data.hardRecords.bestScore == 12)
end

do
	local rt, db, p, collection = session({ records = { best = 99 } })
	db.failReads = 3
	collection:start()
	assert(snapshots[p].saveState == "temporary")
	collection:giveSkin(p, "manta")
	rt.task.wait(30)
	rt.game.Players.PlayerRemoving:Fire(p)
	closes[rt.game]()
	assert(db.reads == 3 and db.writes == 0 and db.data.records.best == 99)
end

do
	local rt, db, p, collection = session(nil)
	db.failReads, db.failWrites = 2, 2
	collection:start()
	collection:giveSkin(p, "manta")
	collection:giveSkin(p, "manta")
	collection:equip(p, "hat", "manta")
	rt.task.wait(25)
	assert(db.reads == 3 and db.writes == 3 and db.data.equipped.hat == "manta")
	assert(awards[p] == 1)
	db.duringSave = function()
		collection:equip(p, "hat", "")
		collection:addCounter(p, "sewerVisits", 1)
		rt.game.Players.PlayerRemoving:Fire(p)
	end
	collection:addCounter(p, "sewerVisits", 1)
	rt.task.wait(25)
	closes[rt.game]()
	assert(db.data.counters.sewerVisits == 2 and not db.data.equipped.hat)
	assert(db.writes == 5)
	assert(not collection:isLoaded(p))
end

do
	local rt, db, p, collection = session({
		skins = { manta = true },
		equipped = { lamp = "manta", hat = "gorro_batida", otro = "manta" },
	})
	collection:start()
	assert(next(snapshots[p].equipped) == nil)
	db.failWrites = 3
	collection:equip(p, "hat", "manta")
	collection:setGhostOff(p, true)
	rt.task.wait(90)
	assert(db.writes == 3 and snapshots[p].saveState == "delayed")
	db.loseReply = true
	collection:addCounter(p, "runsFinished", 1)
	closes[rt.game]()
	rt.task.wait(90)
	assert(db.writes == 5 and db.data.counters.runsFinished == 1)
	assert(db.data.hardGhostOff and db.data.equipped.hat == "manta" and not db.data.equipped.lamp)
end

do
	local rt, db, p, collection = session({ skins = { manta = true } })
	collection:start()
	collection:equip(p, "hat", "manta")
	db.duringSave = function()
		collection:equip(p, "hat", "")
		collection:setGhostOff(p, true)
	end
	rt.task.wait(6)
	assert(db.writes == 1 and db.data.equipped.hat == "manta" and not db.data.hardGhostOff)
	rt.task.wait(6)
	assert(db.writes == 2 and not db.data.equipped.hat and db.data.hardGhostOff)
	-- Volver a entrar lee exactamente lo que terminó en el almacén.
	local _, _, other, lobby = session(db.data)
	lobby:start()
	assert(lobby:ghost(other).off and not lobby:equipped(other, "hat") and lobby:has(other, "skins", "manta"))
end


do
	local rt, db, p, collection = session(nil)
	collection:start()
	db.failWrites = 3
	collection:giveSkin(p, "manta")
	rt.task.wait(12)
	assert(snapshots[p].saveState == "delayed" and snapshots[p].skins.manta)
	collection:addCounter(p, "runsFinished", 1)
	rt.task.wait(6)
	assert(snapshots[p].saveState == nil and db.writes == 4 and db.data.skins.manta)
end
print("Colección, retirada de cosméticos, récords separados, lecturas fallidas, reintentos y salida.")
