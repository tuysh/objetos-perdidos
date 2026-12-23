-- Dos lomas a la vista desde la mesa. La segunda tiene un hueco de 20 x 20
-- para que se pueda bajar al vestuario sin atravesar el terreno.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local LP = require(ReplicatedStorage.Common.LowPoly)
local House = require(ReplicatedStorage.Shared.Appearances.DistantHouse)
local C = require(ReplicatedStorage.Common.Theme).color
local v = Vector3.new
local rgb = Color3.fromRGB
local Hills = {}
local Coast = require(script.Parent.Coast)
local xAxis = { -380,-260,-205,-150,-110,-90,-70,-50,-30,-10,10,30,50,70,90,110 }
local zAxis = { -380,-270,-230,-210,-190,-170,-150,-130,-110,-90,-70,-50,-30,-10,10,30,50,70,90,110 }
local path = { [-270]=27, [-230]=27, [-210]=22, [-190]=11, [-170]=3, [-150]=0, [-130]=0, [-110]=2 }

local function height(x, z)
	local dx, dz = math.abs(x), math.abs(z)
	if x>=70 or z>=70 then return 8 end
	if dx<=50 and path[z] then return path[z] end
	if dx <= 70 and z >= -90 and z <= -30 then
		return if dx < 20 then 2 else if z == -30 then 4 else 8
	end
	if dx <= 30 and dz <= 30 then
		return 0
	end
	local d = math.max(dx, dz)
	return 4 + 3*math.sin(0.07*x+1) + 5*math.cos(0.049*z+x*0.024)
		+ math.max(0, d-70)*(0.17 + 0.09*math.sin(0.03*x+z*0.05))
end

local function meadow(s)
	local function point(i, j)
		local x, z = xAxis[i], zAxis[j]
		return Coast.round(v(x,height(x,z),z))
	end
	for i = 1, #xAxis-1 do
		for j = 1, #zAxis-1 do
			if xAxis[i] == 30 and zAxis[j] == -70 then
				continue
			end
			local a,b,d,e = point(i,j),point(i+1,j),point(i+1,j+1),point(i,j+1)
			if i==#xAxis-1 then Coast.cliff(s,b,d) end
			if j==#zAxis-1 then Coast.cliff(s,e,d) end
			local y = (a.Y+b.Y+d.Y+e.Y)/4
			local tint = rgb(103,184,75):Lerp(rgb(181,224,86), math.clamp(0.32+y/37+0.06*math.cos(i+j),0,1))
			local props = s:props("Meadow",tint)
			props.CanCollide, props.CanQuery = true, true
			LP.slab(s.cf*a,s.cf*b,s.cf*d,1.2,props)
			props.Color = tint:Lerp(C.mint,0.06)
			LP.slab(s.cf*a,s.cf*d,s.cf*e,1.2,props)
		end
	end
	for _, dir in { -1 } do
		s:box("Edge", 109*dir,29,0, 2,72,220, C.moon,true).Transparency = 1
		s:box("Edge", 0,29,109*dir, 220,72,2, C.moon,true).Transparency = 1
	end
end

local function cloud(s, pos, size, watching)
	local center = s.cf * CFrame.lookAt(pos,v(0,pos.Y*0.5,0))
	local props = s:props("Cloud",rgb(255,244,239))
	props.CastShadow = false
	for _, p in { {-0.29,0,0.5}, {0,0.08,0.72}, {0.31,0.01,0.47} } do
		LP.blob(center*CFrame.new(p[1]*size,p[2]*size,0), v(1,0.55,0.57)*p[3]*size, props)
	end
	if watching then
		local face = s:at(s.cf:ToObjectSpace(center))
		for _, dir in { -1,1 } do
			face:blob("Eye",v(0.099*dir,0.054,-0.188)*size, v(0.074,0.115,0.059)*size,C.ink)
			face:blob("Glint",v(0.099*dir-0.009,0.073,-0.212)*size, v(0.021,0.027,0.022)*size,C.paper, Enum.Material.Neon)
		end
	end
end

function Hills.build(s)
	meadow(s)
	Coast.draw(s)
	local house, refs = House.build(1.34)
	local pose = s.cf*CFrame.new(0,22.8,-205)*CFrame.Angles(0,math.pi,0)
	for _, p in house:GetChildren() do
		if p:IsA("BasePart") then
			p.CFrame = pose * p.CFrame
		end
	end
	refs.figure:SetAttribute("Watching",true)
	house.Parent = s.parent
	for i, p in { v(-129,60,-155), v(97,46,-155), v(-37,72,-210), v(18,64,148), v(-164,43,42), v(178,54,21) } do
		cloud(s,p,if i==3 then 43 else 57, i==1 or i==4)
	end
	-- Pequeñas margaritas en el llano. Unos pétalos angulares bastan.
	for i = 1, 56 do
		local x, z = 26*math.sin(i*13.17), 24*math.cos(i*7.77)
		if math.abs(x) < 6 then continue end
		local h = 0.28+0.12*math.cos(i)
		s:box("Stem", x,h/2,z, 0.07,h,0.07, rgb(77,142,68))
		for k = 1, 2 do
			s:part("Petals", CFrame.new(x,h,z)*CFrame.Angles(0,i+k*math.pi/2,0), v(0.54,0.07,0.18), C.paper)
		end
		s:box("Pollen",x,h+0.06,z, 0.18,0.08,0.18,C.butter)
	end
end

return Hills
