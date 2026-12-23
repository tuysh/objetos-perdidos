local Storage = game:GetService("ReplicatedStorage")
local C = require(Storage.Common.Theme).color
local F = require(Storage.Common.Furniture)
local LP = require(Storage.Common.LowPoly)
local Copy = require(Storage.Shared.Story.Dream)
local Gate = require(script.Parent.Gate)
local rgb, v = Color3.fromRGB, Vector3.new
local colors = { C.pink,C.mint,C.butter,C.sky,C.rose }
local neon = Enum.Material.Neon

local function garland(s, z)
	local function point(i)
		return v(i*3,15+i*i*0.045,z)
	end
	for i=-12,11 do
		local a,b = point(i),point(i+1)
		s:beam("Cord",a,b,0.087,C.inkSoft)
		LP.triangle(s.cf*a,s.cf*b,s.cf*((a+b)/2-v(0,2.7,0)),s:props("Flag",colors[1+i%5]))
	end
end

-- Octógonos de siete piezas, incluso vistos desde arriba.
local function layer(s, name, x, y, z, radius, height, color)
	local pose = s.cf*CFrame.new(x,y,z)*CFrame.Angles(math.pi/2,0,0)
	LP.bevelBox(pose,v(radius*2,radius*2,height),radius*0.58,s:props(name,color))
end

local function supper(s)
	s:box("Table",0,3.95,0,14,0.4,34,C.paper,true)
	for _,side in { -1,1 } do
		for _,z in { -15,15 } do s:box("Leg",6*side,1.97,z,0.53,3.94,0.53,C.inkSoft,true) end
		s:box("Lace",6.93*side,3.56,0,0.24,1.27,34,C.pink)
		for i=-2,2 do
			local x,z = side*9.44,i*6.5
			if i==0 and side~=(if s.variant==0 then -1 else 1) then continue end
			local chair = CFrame.new(x,0,z)*CFrame.Angles(0,side*math.pi/2,0)
			F.chair(s.cf*chair,if i==0 then C.rose else C.mint,s.parent)
			if i==0 then
				s:action("Chair",x,2.98,z,5)
				s:view("Chair",v(x-1.39*side,2.23,0),v(0,0,0))
				s:object("Caja",CFrame.new(5.41*side,0.1,0)*CFrame.Angles(0,-side*math.pi/2,0),2.42)
			else
				layer(s,"Plate",5*side,4.23,z,1.2,0.13,C.sky)
				s:box("Cake",5*side,4.64,z,0.84,0.8,1,C.peach)
				s:box("Icing",5*side,5.05,z,0.94,0.12,1.1,C.rose)
			end
		end
	end
	for i=1,3 do
		local radius = 3.8-0.68*i
		layer(s,"Cake",0,3.56+1.2*i,0,radius,1.2,C.peach)
		layer(s,"Frosting",0,4.1+1.2*i,0,radius+0.09,0.42,C.pink)
	end
	s:box("Candle",0,8.78,0,0.47,1.73,0.47,C.mint)
	local flame = s:box("Flame",0,10.05,0,0.31,0.84,0.33,C.butter,false,neon)
	s:lamp(flame,C.butter,19,2.35)
end

return function(s)
	s:box("Carpet",0,-0.5,0,74,1,94,rgb(118,70,131),true,Enum.Material.Fabric)
	s:box("Ceiling",0,24.5,0,74,1,94,C.plum,true)
	for _,dir in { -1,1 } do
		s:box("Wall",37.5*dir,12,0,1,24,95,C.lavender,true)
		s:box("Wall",0,12,47.5*dir,74,24,1,C.pink,true)
		for _,z in { -35,-9,17,39 } do
			local lamp = s:box("Light",dir*19,22,z,5,0.53,5,C.peach,false,neon)
			s:lamp(lamp,if z>0 then C.pink else C.sky,34,1.36,Enum.NormalId.Bottom)
		end
		for i=1,10 do
			local x,z = dir*(15.71+14*math.sin(i*0.28)),34*math.cos(i*1.71)
			s:part("Confetti",CFrame.new(x,0.04,z)*CFrame.Angles(0,i,0),v(1.85,0.04,0.7),colors[1+i%5])
		end
		s:box("Present",-8*dir,4.83,43,8.94,9.66,7.3,C.peach,true)
		s:box("Ribbon",-8*dir,4.83,39.26,1.32,9.66,0.28,C.rose)
	end
	s:box("GiantTable",0,9.63,43,26,0.74,8,C.paper,true)
	for z=-25,25,25 do garland(s,z) end
	supper(s)
	local card = s:box("Birthday",0,17,-46.31,28,3.75,0.2,C.paper)
	s:sign(card,Copy.sign.cake,C.rose,Enum.NormalId.Back)
	for i=0,18 do
		local a = i*math.pi/18
		s:blob("Balloon",v(8*math.cos(a),2+10*math.sin(a),-42+0.52*(i%2)),v(3.51,4.08,3.41),colors[1+i%5])
	end
	Gate.draw(s,"near",CFrame.new(0,0,46.24),"linen",C.peach)
	Gate.draw(s,"far",CFrame.new(0,0,-46.24)*CFrame.Angles(0,math.pi,0),"open",C.butter)
	Gate.draw(s,"cross",CFrame.new(-36.2,0,0)*CFrame.Angles(0,-math.pi/2,0),"velvet",C.rose)
end
