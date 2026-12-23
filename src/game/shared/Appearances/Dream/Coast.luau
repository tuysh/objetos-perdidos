-- La carretera bordea el último trozo de hierba. La espuma blanca queda por debajo
-- del camino. Se puede dar un paso al vacío y el servidor se encarga del regreso.
local Storage = game:GetService("ReplicatedStorage")
local LP = require(Storage.Common.LowPoly)
local C = require(Storage.Common.Theme).color
local Copy = require(Storage.Shared.Story.Dream)
local v = Vector3.new
local rgb = Color3.fromRGB
local Coast = {}

-- Los últimos vértices del terreno se comparten con la pared del acantilado.
function Coast.round(p)
	if p.Z==110 and p.X<70 then
		return p+v(0,0,5.22*math.sin(0.05*p.X+0.91))
	end
	if p.X<70 or p.Z<70 then return p end
	local pivot = v(55,p.Y,55)
	return pivot+(p-pivot).Unit*(math.max(p.X,p.Z)-55)
end

function Coast.cliff(s,a,b)
	local function face(p,q,r,t,color)
		local props = s:props("Bluff",color)
		LP.triangle(s.cf*p,s.cf*q,s.cf*r,props)
		LP.triangle(s.cf*q,s.cf*r,s.cf*t,props)
	end
	local function foot(p)
		local pull = v(math.max(0,p.X-55),0,math.max(0,p.Z-55)).Unit
		return p-v(0,49,0)-pull*(2+math.sin(p.X+p.Z))
	end
	local c,d = a-v(0,1.5,0),b-v(0,1.5,0)
	face(a,b,c,d,rgb(128,174,79))
	face(c,d,foot(a),foot(b),rgb(103,113,148))
end

local function road(s)
	local lastA,lastB
	local function section(mid, across)
		local a,b = mid+across*7.5,mid-across*7.5
		if lastA then
			local p = s:props("Asphalt",rgb(128,122,135),Enum.Material.Asphalt)
			p.CanQuery = true
			LP.slab(s.cf*a,s.cf*b,s.cf*lastA,0.17,p)
			LP.slab(s.cf*b,s.cf*lastA,s.cf*lastB,0.17,p)
			for _,t in { 0.026,0.49,0.51,0.974 } do
				local edge = t<0.1 or t>0.9
				s:beam("Paint",a:Lerp(b,t),lastA:Lerp(lastB,t),if edge then 0.18 else 0.11,if edge then C.paper else C.butter)
			end
		end
		lastA,lastB = a,b
	end
	local y = 8.066
	section(v(-380,y,88),v(0,0,1))
	for i=-12,0 do
		local x = 40+i*16
		section(v(x,y,88+5.8*math.sin(math.pi*i/9)^2),v(0,0,1))
	end
	for i=1,14 do
		local a = i*math.pi/28
		local dir = v(math.sin(a),0,math.cos(a))
		section(v(40,y,40)+dir*48,dir)
	end
	section(v(88,y,-380),v(1,0,0))
	local sign = s:at(CFrame.new(22,8,99)*CFrame.Angles(0,-1.43,0))
	sign:box("Post",0,4.22,0,0.26,8.44,0.26,C.inkSoft,true,Enum.Material.Metal)
	sign:box("Trim",0,7.71,-0.18,3.84,4.34,0.22,C.ink)
	local panel = sign:box("Drop",0,7.71,-0.31,3.51,4.01,0.1,C.paper)
	s:sign(panel,Copy.sign.drop,C.ink)
	local back = sign:box("Drop",0,7.71,0.13,3.51,4.01,0.1,C.paper)
	s:sign(back,Copy.sign.drop,C.ink,Enum.NormalId.Back)
end

local function banks(s)
	local base = rgb(207,221,253)
	s:box("CloudSea",0,-18,0,1200,10,1200,base).CastShadow = false
	for i=0,1 do
		local function point(x,y,z)
			return s.cf*CFrame.new(if i==0 then v(x,y,z) else v(z,y,x))
		end
		for row=1,3 do
			local step = ({20,36,62})[row]
			for j=-math.ceil(160/step),math.ceil(135/step) do
				local x = j*step
				local depth = 111+step*(row-0.63)+6*math.sin(j*7.4)
				local h = -14+3*math.cos(j*8.93+row)
				local col = base:Lerp(C.paper,0.58+0.31*math.sin(j*17+row))
				local p = s:props("CloudBank",col)
				p.CastShadow = false
				local cf = point(x,h,depth)*CFrame.Angles(0,j,0)
				LP.blob(cf,v(1.97*step,20+5*math.cos(j),1.81*step),p,{openBottom=true})
				if row==1 then
					LP.blob(cf*CFrame.new(-7,6,1),v(19,13,23),p,{detail="octa",openBottom=true})
				end
			end
		end
	end
end

function Coast.draw(s)
	road(s)
	banks(s)
end

return Coast
