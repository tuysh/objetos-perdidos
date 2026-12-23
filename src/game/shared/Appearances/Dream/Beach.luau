local Storage = game:GetService("ReplicatedStorage")
local C = require(Storage.Common.Theme).color
local Copy = require(Storage.Shared.Story.Dream)
local Gate = require(script.Parent.Gate)
local LP = require(Storage.Common.LowPoly)
local rgb, v = Color3.fromRGB, Vector3.new
local sand, sea, coral = rgb(249,212,152), rgb(48,158,186), rgb(213,88,83)
local neon = Enum.Material.Neon

local function hangar(s)
	local function point(i)
		local a = i*math.pi/16
		return v(62*math.cos(a),18+34*math.sin(a),0)
	end
	for i=1,16 do
		local a,b = point(i-1),point(i)
		local back = (a-b).Unit
		local cf = CFrame.fromMatrix((a+b)/2,v(0,0,1),back:Cross(v(0,0,1)),back)
		local glass = i%4==1
		s:part("Curve",cf,v(142,0.75,(b-a).Magnitude+0.19),if glass then C.sky else C.paper,true,if glass then neon else nil)
		for z=-69,69,23 do s:beam("Rib",a+v(0,-1,z),b+v(0,-1,z),1.29,sea) end
	end
	for _,dir in { -1,1 } do
		s:box("Side",dir*62.5,9,0,1,19,140,C.sky,true)
		s:box("Wall",0,26,dir*70.5,126,53,1,C.sky,true)
		for z=-45,45,30 do
			local p = s:box("Glow",dir*26,41,z,4,0.79,19,C.moon,false,neon)
			s:lamp(p,if dir<0 then C.sky else C.butter,60,1.45,Enum.NormalId.Bottom)
		end
	end
	s:box("Sand",0,-0.5,0,124,1,140,sand,true,Enum.Material.Sand)
	local water = s:box("Sea",-43,0.035,0,38,0.061,140,sea)
	water.CanQuery = true
	water:SetAttribute("ShallowWater",true)
	for i=1,14 do
		local wave = s:box("Foam",-24+math.sin(i),0.16,10*i-75,6,0.18,10,C.paper)
		wave:SetAttribute("Wave",i)
		s:box("Pier",-61,9,10*i-75,1,18,1,C.paper)
	end
end

local function lighthouse(s)
	local t = s:at(CFrame.new(12,0,-58),"Beacon")
	for _,x in { -6.08,6.08 } do t:box("Pier",x,5,0,4.87,10,16,C.paper,true) end
	t:box("Wall",0,5,-6.69,15,10,2,C.paper,true)
	for i=0,3 do
		local w = 18-1.66*i
		LP.bevelBox(t.cf*CFrame.new(0,12.5+5*i,0)*CFrame.Angles(math.pi/2,0,0),v(w,w,5),w*0.26,t:props("Tower",if i%2==0 then coral else C.paper))
	end
	t:box("Rail",0,30.29,0,16,0.65,16,C.ink)
	t:box("Light",0,33,0,9.86,5,9.86,C.butter,false,neon)
	t:box("Roof",0,35.93,0,12,1.2,12,coral)
	for _,x in { -5,5 } do t:box("Rail",x,33,5,0.35,5,0.35,C.ink) end
	local target = v(if s.variant==0 then -12 else 34,0.16,7)
	s:box("SweepSpot",target.X,0.06,target.Z,6.3,0.08,6.3,C.butter,false,neon).Transparency = 0.43
	local beam = s:beam("Beam",v(12,33,-53),target,2.57,C.butter,neon)
	beam.Transparency = 0.74
	beam:SetAttribute("Sweep",s.cf*v(12,33,-53))
	beam:SetAttribute("Target",s.cf*target)
	s:lamp(beam,C.butter,60,2.3,Enum.NormalId.Front)
	s:action("Beacon",12,3,-45.6,7)
	s:view("Beacon",v(10,10,-47),target)
	local home = s.gates.near.Position
	local aim = s.cf:PointToObjectSpace(home)
	s:object("Brujula",CFrame.lookAt(target,v(aim.X,target.Y,aim.Z)),3.4)
	Gate.draw(s,"far",CFrame.new(12,0,-52)*CFrame.Angles(0,math.pi,0),"open",coral)
end

local function parasol(s,x,z)
	local p = s:at(CFrame.new(x,0,z))
	p:box("Pole",0,5,0,0.33,10,0.33,C.paper,true)
	for i=0,11 do
		local function point(j)
			return p.cf*v(7*math.cos(j*math.pi/6),8,7*math.sin(j*math.pi/6))
		end
		LP.triangle(point(i),point(i+1),p.cf*v(0,11,0),s:props("Fabric",if i%2==0 then C.paper else coral))
	end
	p:box("Towel",2,0.05,3,3.51,0.08,8,C.rose)
end

return function(s)
	hangar(s)
	for _,z in { -23,33 } do parasol(s,-11,z) end
	parasol(s,34,45)
	Gate.draw(s,"near",CFrame.new(-12,0,67),"curtain",C.paper)
	for _,dir in { -1,1 } do
		s:box("Canvas",-12+dir*9,4.21,67,11,8.42,0.27,C.mint,true)
		s:box("Hut",56,5.14,dir*6,10.54,10.28,1,C.paper,true)
	end
	s:box("Roof",56,10.78,0,12,1,14,coral,true)
	local sign = s:box("Sign",56,11.89,0,9,1.67,0.35,C.paper)
	s:sign(sign,Copy.sign.waves,C.ink,Enum.NormalId.Back)
	Gate.draw(s,"cross",CFrame.new(61.21,0,0)*CFrame.Angles(0,math.pi/2,0),"linen",coral)
	lighthouse(s)
end
