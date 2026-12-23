-- Una luz bajo una de las puertas proyecta el tendedero del Campo.
local Storage = game:GetService("ReplicatedStorage")
local C = require(Storage.Common.Theme).color
local Copy = require(Storage.Shared.Story.WorldCopy)
local Gate = require(script.Parent.Gate)
local rgb = Color3.fromRGB
local v = Vector3.new
local brass, oak, walnut = rgb(242,183,109), rgb(145,86,63), rgb(80,46,49)
local wallpaper, velvet = rgb(244,205,156), rgb(139,53,76)
local neon = Enum.Material.Neon

local function clue(s)
	local light = s:box("Sun",0,0.17,-0.35,5.2,0.28,0.2,C.butter,false,neon)
	s:lamp(light,C.butter,10,2.4)
	s:box("Ray",0,0.113,-3.5,5.1,0.03,6.3,C.butter,false,neon).Transparency = 0.22
	s:box("Clothesline",0,0.14,-2,5.1,0.03,0.067,walnut)
	for i = -1, 1 do
		local z = if i == 0 then 1.3 else 0.87
		local shadow = s:box("Laundry",1.59*i,0.14,-2-z,1.36,0.03,z*2,walnut)
		shadow:SetAttribute("Draft",i)
		s:box("Pin",1.59*i-0.38,0.14,-1.9,0.11,0.04,0.52,walnut)
	end
	s:action("Lift",1.93,3.5,-0.6,6)
	local paper = s:detail("HallCorner",CFrame.new(4.16,3.4,0.38))
	paper:part("Peel",CFrame.new(0,0.77,-0.52)*CFrame.Angles(0.63,0,0),v(2.4,1.8,0.085),C.paper)
	paper:box("Gap",0,0,0,2.3,2,0.1,walnut)
	paper:box("Polaroid",0,-0.26,-0.19,1.67,1.34,0.12,C.paper,false,neon)
	paper:box("Sky",0,-0.16,-0.26,1.45,0.9,0.04,C.sky)
	paper:box("Roof",0.36,-0.47,-0.29,0.72,0.29,0.04,C.rose)
	paper:action("HallCorner",0,0,-0.83)
end

local function door(s, number, chosen)
	for _, x in { -2.82,2.82 } do
		s:box("Frame",x,4.31,0,0.4,8.62,0.6,walnut)
	end
	s:box("Crown",0,8.7,0,6.36,0.45,0.79,walnut)
	s:box("Oak",0,4.37,0,5.28,8.25,0.37,oak)
	for _, y in { 2.12,6.65 } do
		s:box("Trim",0,y,-0.21,4.36,2.83,0.12,walnut)
		s:box("Panel",0,y,-0.25,4.16,2.63,0.1,oak)
	end
	local plate = s:box("Brass",0,6.58,-0.36,2.38,1.33,0.1,brass)
	s:sign(plate,Copy.hallDoorNumber,C.ink)
	s:box("Lock",1.95,3.51,-0.28,0.47,1.23,0.25,brass)
	s:box("Handle",1.61,3.61,-0.51,0.87,0.17,0.28,brass)
	if chosen then
		clue(s)
	else
		s:action("Door"..number,1.94,3.5,-0.6,4.7)
	end
end

-- Una sola silueta pasa entre las láminas de una misma pared.
local function walker(s)
	local function cut(x,y,w,h,stride)
		local piece = s:box("Walker",0,6,0,w,h,0.038,C.plum)
		piece.Transparency,piece.CastShadow = 1,false
		piece:SetAttribute("Print",v(x,y,stride or 0))
	end
	cut(0,0.38,0.41,0.41)
	cut(0,-0.062,0.37,0.56)
	for _,d in { -1,1 } do
		cut(d*0.238,0,0.09,0.38,-d)
		cut(d*0.095,-0.49,0.14,0.38,d)
	end
end

return function(s)
	walker(s)
	s:box("Floor",0,-0.5,0,19,1,114,oak,true,Enum.Material.Wood)
	s:box("Runner",0,0.015,0,11,0.03,112,velvet,false,Enum.Material.Fabric).CanQuery = true
	s:box("Ceiling",0,12.53,0,19,1,114,C.paper,true)
	for _, side in { -1,1 } do
		s:box("End",0,6,56.5*side,19,12,1,wallpaper,true)
		s:box("Paper",9.5*side,6,0,1,12,112,wallpaper,true)
		s:box("Dado",8.89*side,1.75,0,0.26,3.5,112,oak)
		s:box("Rail",8.8*side,3.51,0,0.46,0.29,112,walnut)
		s:box("Moulding",8.82*side,11.67,0,0.41,0.7,112,C.paper)
		for j=1,2 do
			s:box("Braid",side*(5.14-j*0.31),0.04,0,0.17,0.024,112,brass)
		end
		for i=-27,27 do
			s:box("Stripe",8.98*side,7.5,i*2,0.06,8,0.38,rgb(233,179,136))
		end
		for i=1,6 do
			local z = 56-16*i
			local cf = CFrame.new(8.31*side,0,z)*CFrame.Angles(0,side*math.pi/2,0)
			if side==1 and i==3 then
				Gate.draw(s,"cross",cf,"closet",C.paper)
			else
				local chosen = if s.variant == 0 then side==-1 and i==4 else side==1 and i==5
				door(s:at(cf,"204"),i+(side+1)*3,chosen)
			end
		end
	end
	for i=-3,3 do
		local z = i*16
		s:box("Fixture",0,11.9,z,4.9,0.54,3.4,walnut)
		local lamp = s:box("MilkGlass",0,11.51,z,4.48,0.32,3.08,C.butter,false,neon)
		s:lamp(lamp,C.butter,22,1.14,Enum.NormalId.Bottom)
		if i==-1 then lamp:SetAttribute("Fault",true) end
		for _, side in { -1,1 } do
			local art = s:at(CFrame.new(8.8*side,6.8,z)*CFrame.Angles(0,side*math.pi/2,0))
			art:box("Frame",0,0,0,3.6,3.1,0.3,walnut)
			local canvas = art:box("Sky",0,0,-0.16,3.12,2.6,0.06,C.sky)
			if side==(if s.variant==0 then -1 else 1) then canvas:SetAttribute("Canvas",i+4) end
			art:box("Field",0,-0.82,-0.2,3.12,0.96,0.04,C.ok)
			art:box("Sun",0.73,0.53,-0.22,0.59,0.59,0.04,C.butter)
		end
	end
	-- El biombo quiebra la línea de visión y deja paso por ambos lados.
	for i=-1,1 do
		local panel = s:at(CFrame.new(1.75+i*2.69,0,-46+i%2*0.3)*CFrame.Angles(0,(i%2-0.5)*0.66,0))
		panel:box("Oak",0,4.4,0,2.86,8.8,0.22,oak,true)
		panel:box("Screen",0,4.4,0,2.59,8.32,0.29,C.peach)
		for y=2,8,2 do panel:box("Rail",0,y,0,2.62,0.08,0.33,oak) end
	end
	Gate.draw(s,"near",CFrame.new(0,0,55.25),"doors",C.paper)
	Gate.draw(s,"far",CFrame.new(0,0,-55.25)*CFrame.Angles(0,math.pi,0),"velvet",brass)
end
