-- Aproxima el rayo de Director.cross sobre los bloques y cuñas del place compilado.
-- Interseca el segmento con los semiespacios locales de cada pieza sólida.
local v = require("@lune/roblox").Vector3.new
local down = v(0,-1,0)
local function surface(p,start)
	local localStart = p.CFrame:PointToObjectSpace(start)
	local dir = p.CFrame:VectorToObjectSpace(down)
	local h = p.Size*0.5
	local near,far,up = 0,5,0
	local function clip(n,limit)
		local dist = limit-localStart:Dot(n)
		local slope = dir:Dot(n)
		if math.abs(slope)<0.000001 then return dist>=-0.0001 end
		local t = dist/slope
		if slope>0 then
			far = math.min(far,t)
		elseif t>near then
			near,up = t,-slope/n.Magnitude
		end
		return near<=far+0.0001
	end
	if not clip(v(1,0,0),h.X) or not clip(v(-1,0,0),h.X) then return end
	if not clip(v(0,1,0),h.Y) or not clip(v(0,-1,0),h.Y) then return end
	if not clip(v(0,0,1),h.Z) or not clip(v(0,0,-1),h.Z) then return end
	if p:IsA("WedgePart") and not clip(v(0,1/h.Y,-1/h.Z),0) then return end
	return near,up
end

return function(room,arrival)
	local origin = arrival.Position+v(0,2.5,0)
	local closest,normal = math.huge,0
	for _,p in room.model:GetDescendants() do
		if p:IsA("BasePart") and p.CanCollide then
			local hit,up = surface(p,origin)
			if hit and hit<closest then closest,normal = hit,up end
		end
	end
	assert(math.abs(closest-2.5)<1 and normal>0.5,room.name.." sin suelo de llegada en "..tostring(arrival.Position))
end
