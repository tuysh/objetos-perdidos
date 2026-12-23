local Storage = game:GetService("ReplicatedStorage")
local Copy = require(Storage.Shared.Story.Dream)
local C = require(Storage.Common.Theme).color
local LP = require(Storage.Common.LowPoly)
local Gate = require(script.Parent.Gate)
local v, rgb = Vector3.new, Color3.fromRGB
local metal, neon = Enum.Material.Metal, Enum.Material.Neon
local asphalt, paint, seat = rgb(70,65,80), rgb(227,130,69), rgb(85,131,160)

-- Dos puertas abiertas al andén. El pasillo del autobús acaba en la cabina de la playa.
local function bus(s)
	local zHint = if s.variant==0 then -9 else 9
	local b = s:at(CFrame.new(27,0,0),"Bus")
	b:box("Floor",0,0.98,0,17,1.1,60,C.ink,true)
	b:box("Roof",0,13,0,17,1.28,60,paint,true)
	b:box("Wall",8.1,7,0,0.8,12,60,paint,true)
	b:box("Front",0,7,29.72,17,12,0.56,paint,true)
	b:box("Glass",0,8,30.1,15,5,0.34,C.plum)
	b:box("Bumper",0,2.4,30.11,17,1.15,0.49,C.ink)
	local label = b:box("Bus",0,11.89,30.22,14,2,0.2,C.plum)
	b:sign(label,Copy.sign.bus,C.butter,Enum.NormalId.Back)
	b:box("Back",0,7,-29.77,17,12,0.46,paint,true)
	for _,dir in { -1,1 } do
		b:box("Lamp",dir*5.8,4,30.24,2.63,1.43,0.28,C.butter,false,neon)
		b:box("Step",-9,0.39,dir*19,2,0.78,9,C.paper,true)
		b:box("Panel",-8.1,7,dir*26.75,0.85,12,6.5,paint,true)
		for _,side in { -1,1 } do
			local wheel = b.cf*CFrame.new(side*8.52,2.39,dir*26.31)*CFrame.Angles(0,math.pi/2,0)
			LP.bevelBox(wheel,v(5.35,5.35,1.46),1.55,b:props("Wheel",C.ink))
			LP.bevelBox(wheel,v(2.95,2.95,1.51),0.89,b:props("Hub",C.inkSoft,metal))
		end
		local tube = b:box("Tube",0,12.11,dir*12,1.3,0.36,18,C.sky,false,neon)
		b:lamp(tube,C.sky,21,1.24,Enum.NormalId.Bottom)
	end
	for _,y in { 3.08,11.24 } do b:box("Panel",-8.1,y,0,0.86,3.3,29,paint,true) end
	b:box("Windows",-8.1,7,0,0.31,5.52,29,C.sky,true).Transparency = 0.77
	for z=-12,12,6 do
		b:box("Pillar",-8.1,7,z,0.67,5.5,0.35,C.ink)
	end
	for z=-9,9,6 do
		for _,dir in { -1,1 } do
			b:box("Seat",dir*5.44,3.06,z,4.11,0.72,3.26,seat,true)
			b:box("Back",dir*5.44,4.47,z-1.47,4.11,4.05,0.62,seat,true)
			b:box("Foot",dir*5.44,2.11,z,0.58,1.19,1.73,C.ink,true)
		end
		b:box("Ray",-13,0.095,z,10.4,0.075,5.65,C.peach,false,neon)
	end
	local head = b.cf*CFrame.new(-14.59,0.17,zHint)*CFrame.Angles(math.pi/2,0,0)
	LP.bevelBox(head,v(2.39,2.14,0.08),0.7,b:props("Head",C.night))
	b:box("Neck",-13.17,0.16,zHint,0.9,0.08,1.09,C.night)
	b:box("Coat",-11.1,0.17,zHint,3.88,0.08,3.66,C.night)
	b:action("Shadow",-14,0.43,zHint,6)
	b:view("Shadow",v(-14.3,8.82,zHint+2.78),v(-5.4,3.67,zHint))
	b:box("Letter",-5.4,3.48,zHint,2.63,0.13,1.87,C.paper)
	b:object("Medalla",CFrame.new(-5.4,3.58,zHint),1.94)
	Gate.draw(b,"cross",CFrame.new(0,1.53,-28.72)*CFrame.Angles(0,math.pi,0),"doors",C.ink)
end

return function(s)
	s:box("Street",0,-0.5,0,86,1,120,asphalt,true)
	s:box("Roof",0,28,0,86,1,120,C.night,true)
	for _,dir in { -1,1 } do
		s:box("Wall",43.5*dir,13,0,1,30,120,C.ink,true)
		s:box("Wall",0,13,60.5*dir,87,30,1,C.ink,true)
		for z=-48,48,16 do
			local p = s:box("Fluorescent",dir*17,24,z,17,0.49,0.86,C.sky,false,neon)
			s:lamp(p,if dir<0 then C.peach else C.sky,35,1.31,Enum.NormalId.Bottom)
			s:box("Lane",dir*6,0.03,z,0.42,0.06,11,C.butter)
		end
	end
	local board = s:at(CFrame.new(-42.43,11,0)*CFrame.Angles(0,-math.pi/2,0))
	board:sign(board:box("Times",0,0,0,28,12,1,C.night),Copy.sign.times,C.butter)
	for i=-2,2 do
		local z=i*21
		local post = s:box("Platform",-18,8,z,2.88,16,2.95,C.inkSoft,true)
		local sign = s:box("Sign",-18,14.2,z+1.62,9,3.6,0.54,C.butter)
		s:sign(sign,Copy.sign.stop.." "..tostring(i+3),C.ink,Enum.NormalId.Back)
		s:lamp(post,C.peach,13,0.62)
		s:box("Bench",-30,1.64,z,4,0.52,14,seat,true)
		for _,dir in { -1,1 } do s:box("Leg",-30,0.79,z+dir*6,2,1.58,0.95,C.ink,true) end
	end
	bus(s)
	Gate.draw(s,"near",CFrame.new(0,0,59.18),"doors",C.sky)
	for _,x in { -4.51,4.51 } do s:box("Turnstile",x,2.32,-55,2.62,4.64,7,C.inkSoft,true,metal) end
	Gate.draw(s,"far",CFrame.new(0,0,-59.18)*CFrame.Angles(0,math.pi,0),"open",C.butter)
end
