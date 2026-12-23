-- La misma casa al fondo del Campo y al otro extremo de la pasarela.
-- A diferencia de la silueta del modo supervivencia tiene un hueco real en el frente.
local C = require(game:GetService("ReplicatedStorage").Common.Theme).color
local v, rgb = Vector3.new, Color3.fromRGB
local red, cream, edge = rgb(185,50,39), rgb(248,238,213), rgb(109,73,67)
local neon = Enum.Material.Neon

local function window(s,x,y,z,w,h,lit)
	local glass = if lit then C.butter else C.night
	s:box("Trim",x,y,z,w+0.85,h+0.85,0.71,cream)
	local pane = s:box("Pane",x,y,z+0.38,w,h,0.21,glass,false,if lit then neon else nil)
	if lit then
		s:lamp(pane,C.butter,16,1.25,Enum.NormalId.Back)
		local child = s:box("Watching",x-1.48,y-1.2,z+0.55,1.94,3.04,0.17,C.plum)
		child:SetAttribute("Watching",true)
	end
	s:box("Mullion",x,y,z+0.67,0.28,h,0.27,cream)
	s:box("Mullion",x,y-0.32,z+0.67,w,0.23,0.27,cream)
	s:box("Sill",x,y-h/2-0.33,z+0.61,w+1.47,0.52,1.21,cream)
end

local function gable(s)
	local wing = s:at(CFrame.new(-17.6,0,-8))
	wing:box("Wing",0,8,0,22,16,22,cream,true)
	wing:box("Foundation",0,-0.65,0,22,1.3,22,edge,true)
	for i=1,13 do
		wing:box("Plank",0,1.16*i,11.07,22,0.09,0.14,C.paperDim)
	end
	local angle = math.atan(15/11)
	for _,dir in { -1,1 } do
		local slope = CFrame.new(5.5*dir,23.5,0)*CFrame.Angles(0,0,-angle*dir)
		wing:part("Roof",slope,v(21.36,1.11,24),red)
		wing:part("Fascia",slope*CFrame.new(0,0,12.11),v(21.36,1.28,0.3),edge)
	end
	for i=1,15 do
		wing:box("Gable",0,15.5+i,0,22*(15.5-i)/15,1,22,cream)
	end
	wing:box("Finial",0,32.1,11.25,0.37,4.66,0.38,edge)
	wing:blob("Tip",v(0,34.21,11.25),v(1.2,2.32,1.2),edge)
	window(wing,0,8.23,11.16,7.8,9.65,false)
	window(wing,0,20.55,11.16,4.57,5.73,true)
end

local function door(house)
	local door = house:at(CFrame.identity,"ChapterDoor")
	door:box("Door",0,5.04,0,7.08,9.72,0.54,rgb(51,43,53),true,Enum.Material.Wood)
	for _,x in { -1.66,1.66 } do
		door:box("Panel",x,5,0.3,2.8,8.76,0.19,edge)
		door:box("Inset",x,5,0.42,2.5,8.44,0.11,C.plum)
	end
	door:box("Plate",2.78,4.06,0.51,0.66,1.41,0.21,C.butter)
	door:blob("Latch",v(2.78,4.23,0.81),v(0.74,0.76,0.78),C.butter)
	for _,x in { -3.78,3.78 } do
		house:box("Jamb",x,5,0,0.42,10,1.29,cream,true)
	end
	house:box("Hood",0,10.26,0,8.26,0.51,2.43,cream)
	house:box("Sill",0,0,-3.8,7.24,0.31,8.44,C.paper,true)
	house:box("Beyond",0,5.9,-8.19,7.5,11.84,0.5,C.paper,true,neon)
	house:box("Ceiling",0,10.5,-4,8,1,10,cream,true)
	house:action("EnterHouse",0,4.27,0.92,7.21)
end

return function(s,cf)
	local house = s:at(cf,"House")
	s.threshold = house.cf
	gable(house)
	house:box("Wall",-5.16,6,-12,3.19,12,24,cream,true)
	house:box("Wall",14.83,6,-12,22.47,12,24,cream,true)
	house:box("Wall",0,11,-12,8,2,24,cream,true)
	for i=1,10 do house:box("Clapboard",15,i*1.1,0.09,22,0.08,0.14,C.paperDim) end
	for _,dir in { -1,1 } do
		local slope = CFrame.new(9,17.66,-12+dir*6.53)*CFrame.Angles(0.757*dir,0,0)
		house:part("Roof",slope,v(36.84,1.14,18.56),red)
	end
	house:box("Ridge",9,24,-12,37,0.86,0.86,edge)
	window(house,17.43,6.78,0.1,4.2,3.95,false)
	door(house)
end
