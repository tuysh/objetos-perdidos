local Storage = game:GetService("ReplicatedStorage")
local C = require(Storage.Common.Theme).color
local F = require(Storage.Common.Furniture)
local Copy = require(Storage.Shared.Story.Dream)
local Gate = require(script.Parent.Gate)
local v = Vector3.new
local metal, neon = Enum.Material.Metal, Enum.Material.Neon
local teal, glass, chrome = Color3.fromRGB(36,103,124), Color3.fromRGB(87,150,161), C.inkSoft

local function jeweller(s)
	local dir = if s.variant==0 then 1 else -1
	local wall = s:at(CFrame.new(-34,0,0)*CFrame.Angles(0,-math.pi/2,0))
	local sign = wall:box("Shop",0,13,0,16,2.44,0.6,C.rose,false,neon)
	wall:sign(sign,Copy.sign.shop,C.ink)
	for _,x in { -14,0,14 } do
		wall:box("Mirror",x,6,-0.52,13.7,10.81,0.36,glass,true)
		wall:box("Display",x,1.34,-2.12,12.5,2.68,3.5,teal,true)
		wall:box("Ledge",x,2.76,-2.15,12.8,0.17,3.61,C.mint,false,neon)
		for _,a in { -1,1 } do
			wall:part("Shine",CFrame.new(x+4*a,7,-0.74)*CFrame.Angles(0,0,-0.41),v(0.29,6,0.09),C.sky)
		end
	end
	local figure = wall:at(CFrame.new(0,4.4,-0.92),"Reflection")
	figure:box("Head",0,2,0,1.6,1.5,0.28,C.plum)
	figure:box("Torso",0,0,0,1.78,2.64,0.24,C.plum)
	for _,a in { -1,1 } do
		figure:box("Arm",1.14*a,0,0,0.45,2.4,0.17,C.plum)
	end
	figure.parent:SetAttribute("Reflection",dir)
	-- Basta con parar. Las huellas miran al cristal de la vitrina central.
	s.still = wall.cf*CFrame.new(0,0,-7.45)
	local plate = wall:box("Plate",0,1.49,-3.95,8.7,1.62,0.18,C.plum)
	wall:sign(plate,Copy.sign.wait,C.paper)
	for _,side in { -1,1 } do
		local foot = wall:at(CFrame.new(side*0.77,0.04,-7.45)*CFrame.Angles(0,0.13*side,0))
		foot:box("Heel",0,0,-0.68,0.82,0.05,0.53,C.plum)
		foot:box("Sole",0,0,0.39,1.04,0.05,1.27,C.plum)
		foot:box("Toe",0,0,1.09,0.72,0.05,0.24,C.plum)
	end
	wall:view("Reflection",v(dir*4,5,-14),v(dir*7,4,0))
	wall:box("Cushion",dir*14,3.1,-2.3,3.3,0.5,2.4,C.rose)
	wall:object("Anillo",CFrame.new(dir*14,3.38,-2.28),2.6)
end

local function escalator(s)
	for i=1,26 do
		local z,y = 2-1.14*i,0.55*i
		s:box("Riser",18,y/2,z,9,y,1.14,chrome,true,metal)
		s:box("Stripe",18,y+0.033,z+0.5,9,0.067,0.13,C.butter)
	end
	for _,x in { 13.35,22.65 } do
		local side = CFrame.new(x,7.29,-13.4)*CFrame.Angles(0.45,0,0)
		s:part("Panel",side,v(0.53,6,33),teal,true)
		s:part("Rail",side*CFrame.new(0,3,0),v(0.67,0.21,33),C.ink,true)
	end
	s:box("Landing",18,13.81,-33,10,1,10,teal,true)
	local closed = s:box("Sign",18,17.31,-38,12,6,0.6,C.paper,true)
	s:sign(closed,Copy.sign.hours,C.rose,Enum.NormalId.Back)
end

return function(s)
	s:box("Floor",0,-0.53,0,70,1,116,C.paper,true,Enum.Material.Marble)
	for i=-5,5 do
		for j=-9,9 do
			if (i+j)%2==0 then s:box("Tile",i*6,-0.018,j*6,6,0.05,6,C.sky) end
		end
	end
	s:box("Roof",0,29,0,70,1,116,C.sky,true)
	for _,dir in { -1,1 } do
		s:box("Wall",0,14,58.5*dir,71,30,1,teal,true)
		s:box("Wall",35.5*dir,14,0,1,30,116,teal,true)
		s:box("Balcony",31*dir,16,0,8,1.7,116,C.paper,true)
		s:box("Tube",27*dir,15.98,0,0.19,0.77,116,C.pink,false,neon)
		for i=-3,3 do
			local z = 16*i
			if (dir>0 and i~=2) or (dir<0 and math.abs(i)>1) then
				for y=0,12 do s:box("Shutter",34.64*dir,y+0.57,z,0.63,0.9,14,chrome,true,metal) end
			end
			s:box("Pillar",32*dir,8,z-7.8,2,16,1.32,C.paper,true)
		end
		for _,z in { 33,-36 } do F.plant(s.cf*CFrame.new(9*dir,0,z),teal,C.ok,s.parent) end
	end
	for z=-48,48,16 do
		s:box("Truss",0,27,z,70,3,1.5,teal)
		local glassRoof = s:box("Light",0,28.3,z,18,0.55,14,C.mint,false,neon)
		s:lamp(glassRoof,if z%32==0 then C.sky else C.pink,43,1.2,Enum.NormalId.Bottom)
	end
	jeweller(s)
	escalator(s)
	for y=9,15 do s:box("Shutter",0,y,56.84,11,0.9,0.56,chrome,true,metal) end
	Gate.draw(s,"near",CFrame.new(0,0,57.17),"open",chrome)
	Gate.draw(s,"far",CFrame.new(0,0,-57.17)*CFrame.Angles(0,math.pi,0),"doors",C.sky)
	local booth = CFrame.new(34.13,0,32)*CFrame.Angles(0,math.pi/2,0)
	local frame = s:at(booth)
	local label = frame:box("Sign",0,10,0,9,2,0.64,C.paper)
	s:sign(label,Copy.sign.photo,C.rose)
	for _,x in { -4.24,4.24 } do frame:box("Booth",x,4.7,-1.7,1.18,9.4,4.5,C.rose,true) end
	Gate.draw(s,"cross",booth,"velvet",C.rose)
	if not s.routes.cross then
		frame:box("PhotoStrip",0,2.41,-0.39,1.51,4.2,0.09,C.paper)
		for i=1,3 do
			frame:box("Print",0,i*1.23,-0.45,1.32,1.06,0.06,C.ink)
			frame:box("Candle",0,i*1.23,-0.51,0.13,0.6,0.07,C.butter,false,neon)
		end
	end
end
