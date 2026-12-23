local Storage = game:GetService("ReplicatedStorage")
local C = require(Storage.Common.Theme).color
local Copy = require(Storage.Shared.Story.Dream)
local Gate = require(script.Parent.Gate)
local rgb, v = Color3.fromRGB, Vector3.new
local green, wood, steel = rgb(41,96,83), rgb(208,140,85), rgb(69,85,94)
local chalk = Enum.Material.Neon

local function desks(s)
	local panel = s:box("Blackboard",-17,7,-45.81,29,9,0.41,green)
	s:sign(panel,Copy.sign.lesson,C.paper,Enum.NormalId.Back,require(Storage.Common.Theme).font.hand)
	s:box("Ledge",-17,2.5,-45.37,30,0.38,0.9,wood)
	for x=-26,-6,10 do
		for z=-24,24,12 do
			local d = s:at(CFrame.new(x,0,z),"Desk")
			for _,dir in { -1,1 } do
				d:box("Leg",dir*2.25,1.32,0,0.25,2.64,2.5,steel,true)
				d:box("Leg",dir*1.18,1.03,3.71,0.26,2.06,1.56,steel,true)
			end
			d:box("Tray",0,2.43,0,5.1,0.3,3,wood,true)
			d:box("Seat",0,1.83,3.7,3.2,0.31,2.64,wood,true)
			d:box("Back",0,2.72,4.9,3.2,1.81,0.25,green,true)
			if x==-6 and z==(if s.variant==0 then -12 else 12) then
				d:detail("Lid"):box("Top",0,3,0,5.6,0.54,3.6,wood,true)
				d:detail("OpenDesk"):part("Top",CFrame.new(0,4,-2.11)*CFrame.Angles(1.25,0,0),v(5.6,0.44,3.6),wood,true)
				d:object("Diario",CFrame.new(0,2.59,0),2.6)
				d:view("Skip",v(7,7,3.8),v(0,3,0))
			else
				d:box("Top",0,3,0,5.6,0.54,3.6,wood,true)
			end
		end
	end
end

local function hopscotch(s)
	local skipped = if s.variant==0 then 3 else 7
	local layout = { {0,0}, {-1,1}, {1,1}, {0,2}, {0,3}, {-1,4}, {1,4}, {0,5}, {0,6} }
	for i,coord in layout do
		local x,z = 7+2.51*coord[1],16-5.02*coord[2]
		local p = s:box("Square",x,0.072,z,4.88,0.05,4.88,green)
		s:sign(p,tostring(i),C.paper,Enum.NormalId.Top)
		for _,dir in { -1,1 } do
			s:box("Chalk",x+2.46*dir,0.11,z,0.14,0.05,5,C.paper,false,chalk)
			s:box("Chalk",x,0.11,z+2.46*dir,5,0.05,0.14,C.paper,false,chalk)
		end
		if i==skipped then
			s.square = p.CFrame -- Se pisa. No tiene prompt que delate la respuesta.
		else
			p:SetAttribute("Hop",i)
		end
	end
	-- Dos pisadas sin nadie encima. Dejan ver el número al pasar.
	for _,side in { -1,1 } do
		for _,shape in { {-0.79,1.08,1.28}, {0.06,0.73,0.55}, {0.77,0.89,0.74} } do
			local offset = CFrame.new(0.84*side,0,side*0.24)*CFrame.Angles(0,-0.12*side,0)*CFrame.new(0,0,shape[1])
			local p = s:part("HopShadow",CFrame.new(7,0.17,16)*offset,v(shape[2],0.04,shape[3]),C.night)
			p.Transparency,p.CastShadow = 0.09,false
			p:SetAttribute("Foot",offset)
		end
	end
end

return function(s)
	s:box("Planks",0,-0.5,0,74,1,92,wood,true,Enum.Material.WoodPlanks)
	s:box("Ceiling",0,21.5,0,74,1,92,C.paper,true)
	for _,dir in { -1,1 } do
		s:box("Wall",37.5*dir,10,0,1,22,92,C.paper,true)
		s:box("Wall",0,10,46.5*dir,75,22,1,C.mint,true)
		s:box("Dado",36.94*dir,2,0,0.15,4,92,green)
		for i=-3,3 do
			local z = 12*i
			if dir<0 or i~=0 then
				s:box("Glass",36.81*dir,11,z,0.41,13,10,C.sky,false,chalk)
				s:box("Cross",36.47*dir,10,z,0.42,0.43,10,C.paper)
				s:box("Sill",36.12*dir,4.47,z,2,0.48,11,C.paper)
			end
		end
		for z=-30,30,20 do
			local p = s:box("Tube",dir*14,19,z,14,0.37,1,C.moon,false,chalk)
			s:lamp(p,if dir<0 then C.butter else C.mint,32,1.27,Enum.NormalId.Bottom)
		end
	end
	desks(s)
	hopscotch(s)
	-- Arriba, la escalera desaparece a través del techo.
	for i=1,16 do
		s:box("Stair",34-1.92*i,1.24*i,-40,2,1.28,11,green,true)
	end
	Gate.draw(s,"near",CFrame.new(7,0,45.28),"doors",wood)
	Gate.draw(s,"far",CFrame.new(13,0,-45.21)*CFrame.Angles(0,math.pi,0),"open",green)
	Gate.draw(s,"cross",CFrame.new(36.2,0,0)*CFrame.Angles(0,math.pi/2,0),"open",steel)
	if not s.routes.cross then
		s:box("Child",36,4.42,0,0.16,2.42,1.24,C.plum)
		s:box("Seat",36,3.27,0,0.16,0.26,2.35,C.butter)
	end
end
