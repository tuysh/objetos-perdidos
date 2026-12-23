local ReplicatedStorage = game:GetService("ReplicatedStorage")
local C = require(ReplicatedStorage.Common.Theme).color
local Items = require(ReplicatedStorage.Shared.Appearances.Items)
local Copy = require(ReplicatedStorage.Shared.Story.WorldCopy)
local Gate = require(script.Parent.Gate)
local Hills = require(script.Parent.Hills)
local v = Vector3.new
local rgb = Color3.fromRGB
local wood = rgb(153,89,65)

local function clothesline(s)
	local frame = CFrame.new(-40,8,-60)*CFrame.Angles(0,math.pi,0)
	local rack = s:at(frame,"Laundry")
	for _, dir in { -1,1 } do
		rack:box("Post", 14*dir,4.9,0, 0.38,10.5,0.38,wood,true)
		rack:box("Cap",14*dir,10.2,0, 0.64,0.3,0.64,C.paper)
		rack:beam("Line",v(0,8.7,0),v(14*dir,9.7,0),0.088,C.ink)
		for i = 1,2 do
			local wide = i==1 and 4.35 or 3.6
			local height = i==1 and 6 or 4.3
			local wash = rack:at(CFrame.new((i*4.9+0.9)*dir,8.7+i*0.35,0)*CFrame.Angles(0,0,dir*0.07))
			for j = 1,5 do
				local color = if i==1 then C.paper elseif dir==1 then C.sky else C.peach
				local p = wash:box("Sheet", (j-3)*wide/5,-height/2,0.05*(j%2), wide/5+0.015,height,0.09, color:Lerp(C.ink,j%2*0.07))
				p:SetAttribute("Flutter",j+dir)
			end
			for _, r in { -1, 1 } do
				wash:box("Pin",r*wide*0.39,0.05,-0.11,0.21,0.64,0.33,C.butter)
			end
		end
	end
	-- Hay una segunda almohada solo después de devolver la fotografía.
	for i, shelf in { rack, rack:detail("ExtraPillow") } do
		local x = if i==1 then -10.6 else 10.6
		shelf:box("Pillow", x,3.3,-0.4, 3.4,2.1,0.67, C.paper)
		shelf:box("Stripe", x-1.12,3.3,-0.75, 0.27,2.1,0.04, C.rose)
	end
	Gate.draw(s,"line",frame,"linen",C.paper)
end

local function stairwell(s)
	local tile = rgb(95,182,205)
	local base = s:at(CFrame.new(40,8,-50),"Below")
	-- Encaja con el hueco de Hills. Los laterales son césped a la altura de la loma.
	for _, dir in { -1,1 } do
		local x = dir*7
		base:box("Lawn",x,-3.6,-10,6,7.2,20,rgb(151,202,77),true)
		base:box("Lip",dir*4.4,0.08,-10,1,0.16,20,C.paper,true)
		base:box("Ceramic",dir*4,-3.2,-10,0.18,6.4,20,tile,true)
		for i=1,5 do
			base:box("Grout",dir*3.9,-i,-10,0.04,0.075,20,C.sky)
		end
		for i=1,3 do
			local z = -1-(i-1)*5
			base:box("Rail",dir*4.25,1.63,z,0.18,3.2,0.18,C.paper,true,Enum.Material.Metal)
		end
		base:box("Rail",dir*4.25,3.21,-6,0.22,0.22,10.4,C.paper,true,Enum.Material.Metal)
	end
	for i=1,10 do
		local y = -0.64*i
		base:box("Step",0,y-0.42,0.5-i,8,0.84,1,C.sky,true)
		base:box("Lip",0,y+0.015,0.91-i,8,0.05,0.13,C.paper)
	end
	base:box("Landing",0,-6.9,-15,8,1,10,C.sky,true)
	base:box("Wall",0,-2.6,-19.9,8,9,0.2,tile,true)
	base:box("Awning",0,2.27,-19.3,9,0.47,3,C.paper,true)
	Gate.draw(s,"stairs",CFrame.new(40,1.6,-69.1)*CFrame.Angles(0,math.pi,0),"curtain",C.sky)
end

local function tableOfSol(s)
	s:box("Desk",0,2.52,0,7,0.38,3.3,wood,true)
	s:box("Cloth",0,2.73,0,3.6,0.05,3.36,C.butter)
	for _, x in { -3,3 } do
		for _, z in { -1.26,1.26 } do
			s:box("Leg",x,1.2,z,0.32,2.4,0.32,wood,true)
		end
	end
	local plaque = s:box("Drawer",0,1.93,1.5,3.4,0.96,0.3,C.paper)
	s:sign(plaque,Copy.refuge.sellSign,C.ink,Enum.NormalId.Back)
	Items.build("Foto",s.cf*CFrame.new(0.9,2.78,-0.44)*CFrame.Angles(0,math.pi,0),1.55,s.parent)
	s:part("Note",CFrame.new(-0.65,2.79,0)*CFrame.Angles(0,0.27,0),v(1.57,0.06,2.1),C.paper)
	for i = 1,5 do
		s:part("Ink",CFrame.new(-0.65,2.83,0)*CFrame.Angles(0,0.27,0)*CFrame.new(0,0,i*0.23-0.8), v(1+i%2*0.3,0.02,0.04),C.inkSoft)
	end
	Items.build("Vela",s.cf*CFrame.new(2.83,2.75,0.54),1.46,s.parent)
	s:action("Table",0,3.3,0.6,8)
	s:action("Eco",-8,2,-2)
end

return function(s)
	Hills.build(s)
	clothesline(s)
	stairwell(s)
	tableOfSol(s)
	s.spawn = s.cf*CFrame.new(0,0,11)
end
