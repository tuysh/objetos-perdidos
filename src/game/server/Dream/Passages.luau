-- La autorización siempre se calcula en el marco del cuarto de origen.
local Config = require(game:GetService("ReplicatedStorage").Shared.Config).DREAM
local Passages = {}

function Passages.at(room, position)
	for port, frame in room.gates do
		local p = frame:PointToObjectSpace(position)
		if math.abs(p.X)<3.15 and math.abs(p.Z)<=Config.trigger and p.Y>0 and p.Y<8.4 then
			return room.routes[port]
		end
	end
	return nil
end

function Passages.onSquare(room, position)
	if not room.square then return false end
	local p = room.square:PointToObjectSpace(position)
	return math.abs(p.X)<2.45 and math.abs(p.Z)<2.45 and p.Y>0 and p.Y<3.9
end

-- La referencia se queda en el primer punto, así no se puede resolver caminando
-- despacio. Cada persona mide su propia pausa y la pista se resuelve para todos.
function Passages.paused(room, state, position, grounded, now)
	local p = room.still:PointToObjectSpace(position)
	if not grounded or math.abs(p.X)>5.6 or math.abs(p.Z)>3.8 or p.Y<=0 or p.Y>4.1 then
		state.pause = nil
		return false
	end
	local pause = state.pause
	if not pause or (position-pause.at).Magnitude>Config.stillRadius then
		state.pause = { at=position, started=now }
		return false
	end
	return now-pause.started>=Config.stillTime
end

function Passages.landing(room, port)
	if not port then return room.spawn end
	return room.gates[port]*CFrame.new(0,0,-Config.landing)
end

-- La valla ya tiene colisión. Si dos avatares se dan impulso o se rodea
-- el último poste por el precipicio, la ladera del decorado no tiene salidas.
function Passages.beyondFence(field, position, open)
	local p = field.cf:PointToObjectSpace(position)
	if p.X < -111 then return true end
	if p.Z >= -111 then return false end
	if not open then return true end
	local door = field.threshold:PointToObjectSpace(position)
	return math.abs(door.X)>7 or door.Z < -9
end

function Passages.inReach(room, action, position)
	return action.part:IsDescendantOf(room.model)
		and (action.part.CFrame.Position-position).Magnitude<=action.radius+0.75
end

return Passages
