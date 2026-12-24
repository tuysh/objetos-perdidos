-- Comprueba el suelo y la línea de visión sobre bloques y cuñas del place compilado.
-- Interseca el segmento con los semiespacios locales de cada pieza.
local r = require("@lune/roblox")
local v = r.Vector3.new
local down = v(0,-1,0)
local function surface(p,start,direction,length)
	local localStart = p.CFrame:PointToObjectSpace(start)
	local dir = p.CFrame:VectorToObjectSpace(direction)
	local h = p.Size*0.5
	local near,far,up = 0,length,0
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

local function landing(room,arrival,solids)
	local origin = arrival.Position+v(0,2.5,0)
	local closest,normal = math.huge,0
	for _,p in solids or room.model:GetDescendants() do
		if p:IsA("BasePart") and p.CanCollide then
			local hit,up = surface(p,origin,down,5)
			if hit and hit<closest then closest,normal = hit,up end
		end
	end
	assert(math.abs(closest-2.5)<1 and normal>0.5,room.name.." sin suelo de llegada en "..tostring(arrival.Position))
end

local function plaque(field)
	local house = field.model.House
	local number = house.Number
	assert(number.Sign.TextLabel.Text=="204" and number.Sign.Face==r.Enum.NormalId.Back)
	-- Comprobar también el tejado y el alero, aunque no tengan colisión.
	local parts = house:GetDescendants()
	for _,z in {7,15,30} do
		local eye = field.threshold*v(0,5,z)
		for _,y in {-0.35,0,0.35} do
			local face = number.CFrame*v(0,number.Size.Y*y,0.5*number.Size.Z)
			local ray = face-eye
			for _,p in parts do
				if p~=number and p:IsA("BasePart") and p.Transparency<1 then
					local hit = surface(p,eye,ray.Unit,ray.Magnitude)
					assert(not hit,p.Name.." tapa el 204 desde la pasarela")
				end
			end
		end
	end
end

return {landing=landing,plaque=plaque}
