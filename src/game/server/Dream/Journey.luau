-- Una sola partida por servidor. Ningún hallazgo pertenece a un Player.
-- Cada operación se completa sin ceder el hilo, incluso si dos jugadores llegan a la vez.
local Journey = {}
Journey.__index = Journey

local clues = {
	Lift = "HallCorner", Board = "PoolCorner",
	Skip = "Diario", Swing = "Reloj", Reflection = "Anillo",
	Chair = "Caja", Shadow = "Medalla", Beacon = "Brujula",
}
local needs = {}
for clue, item in clues do
	needs[item] = clue
end

function Journey.new(map, stitch)
	return setmetatable({
		map = map, stitch = stitch, first = nil, crossed = {},
		flags = {}, found = {}, delivered = {}, count = 0,
	}, Journey)
end

-- Se comparte la parte dibujada del plano, nunca los otros extremos aún por descubrir.
function Journey:album()
	local positions = { Field = { 1.5, 0 } }
	local links = {}
	for i, pair in self.map.links do
		if self.crossed[i] then
			table.insert(links,pair)
		end
	end
	for row, pair in self.map.rows do
		for side, room in pair do
			for _, step in self.map.routes[room] do
				if self.crossed[step.id] then
					positions[room] = { side, row }
				end
			end
		end
	end
	return {
		positions = positions, links = links, count = self.count, flags = self.flags,
		found = self.found, delivered = self.delivered,
	}
end

function Journey:photo()
	return self.flags.HallCorner and self.flags.PoolCorner
end

-- Sirve para los grupos de geometría y para las acciones que contienen.
function Journey:visible(id)
	if id == "Latch" then
		return self.count<8
	elseif id == "LastPath" or id == "EnterHouse" then
		return self.count==8
	elseif id == "ExtraPillow" or id == "ExtraBed" then
		return self.delivered.Foto
	elseif id:sub(1,6) == "Trace_" then
		return self.delivered[id:sub(7)]
	elseif id == "Lid" then
		return not self.flags.Skip
	elseif id == "OpenDesk" then
		return self.flags.Skip
	elseif id == "Llave" then
		return self.count == 7 and not self.found.Llave
	elseif id == "Sealed" then
		return not self.found.Llave
	elseif id == "Window" then
		return self.found.Llave
	elseif needs[id] then
		return self.flags[needs[id]] and not self.found[id] and not self.flags[id]
	end
	return false
end

-- No dejar dos interacciones en la misma tecla al levantar el papel o
-- descubrir la caja bajo la mesa. Las otras vistas se repiten hasta recoger la pista.
function Journey:available(id)
	if id=="Window" or id=="EnterHouse" then return self:visible(id)==true end
	if id=="Chair" or id=="Lift" then return not self.flags[id] end
	if id:match("^Door%d+$") then return not self.flags.Lift end
	if id:match("^Rest%d$") then return not self.flags.Swing end
	local target = clues[id]
	return not target or not (self.flags[target] or self.found[target])
end

-- Se llama DESPUÉS de confirmar la llegada. La foto no añade un atajo ficticio al plano.
function Journey:arrive(origin, step)
	if origin == "Bedroom" then
		if not self:photo() or self.found.Foto then return end
		self.found.Foto = true
		return "Foto",true
	end
	if not step then return end
	local fresh = not self.crossed[step.id]
	self.crossed[step.id] = true
	if step.id == self.stitch then
		if not self.first then
			self.first = origin
		elseif self.first ~= origin and not self.flags.Memory then
			self.flags.Memory = true
			return "Memory",true
		end
	end
	return nil,fresh
end

-- Devuelve el relato que se debe mostrar y si hay que replicar un cambio al grupo.
function Journey:act(id)
	if id == "Table" then
		local before = self.count
		for item in self.found do
			if not self.delivered[item] then
				self.delivered[item] = true
				self.count += 1
			end
		end
		if before == self.count then
			if self.count==8 then return "Path" end
			if self.count==7 then return "Under" end
			if self:photo() and not self.found.Foto then return "Together" end
			return "Note"
		end
		if self.count == 8 then return "Path", true end
		if self.count == 7 then return "Under", true end
		if self.delivered.Foto and not self.flags.Pillow then
			self.flags.Pillow = true
			return "Pillow", true
		end
		return "Given", true
	elseif id == "Lock" or id == "Eco" or id:match("^Rest%d$") or id:match("^Door%d+$") then
		return id
	elseif clues[id] then
		local first = not self.flags[id]
		self.flags[id] = true
		return id, first
	elseif self:visible(id) then
		if id == "HallCorner" or id == "PoolCorner" then
			self.flags[id] = true
			return if self:photo() then "Together" else id, true
		elseif needs[id] or id == "Llave" then
			self.found[id] = true
			return id, true
		elseif id == "EnterHouse" then
			return "End"
		elseif id == "Window" then
			return id
		end
	end
	return nil
end

return Journey
