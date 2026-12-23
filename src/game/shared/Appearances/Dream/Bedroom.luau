-- Vuelve la habitación del vestíbulo. Cada devolución deja algo físico en ella.
local Storage = game:GetService("ReplicatedStorage")
local C = require(Storage.Common.Theme).color
local F = require(Storage.Common.Furniture)
local Items = require(Storage.Shared.Appearances.Items)
local Copy = require(Storage.Shared.Story.Dream)
local Gate = require(script.Parent.Gate)
local v = Vector3.new
local colors = { [1]=C.pink, [2]=C.mint, [4]=C.lavender, [6]=C.sky }

local function traces(s)
	local chalk = s:detail("Trace_Diario"):box("Chalk",-8.7,5.4,16.84,9,1.45,0.05,C.inkSoft)
	s:sign(chalk,Copy.sign.chalk,C.paper)
	local chains = s:detail("Trace_Reloj")
	for _,dir in { -1,1 } do
		chains:box("Scuff",dir*1.4,0.14,0,0.26,0.05,5.4,C.inkSoft)
	end
	local ring = s:detail("Trace_Anillo")
	for i=1,12 do
		local cf = CFrame.new(1.9,7.45,-16.6)*CFrame.Angles(0,0,i*math.pi/6)*CFrame.new(0,0.68,0)
		ring:part("Circle",cf,v(0.36,0.078,0.05),C.paper)
	end
	Items.build("Vela",s.cf*CFrame.new(2.4,3.16,-16.08),1.34,s:detail("Trace_Caja").parent)
	local ticket = s:detail("Trace_Medalla")
	ticket:box("Ticket",0,3.15,-16.11,1.7,0.06,0.76,C.butter)
	ticket:box("Stamp",0.43,3.19,-16.11,0.1,0.05,0.76,C.rose)
	local sand = s:detail("Trace_Brujula")
	for i=1,23 do
		sand:box("Sand",4.2+math.cos(i*8)*2,0.08,-14+math.sin(i)*2,0.23,0.14,0.3,C.butter)
	end
end

-- Tras la pared se puede entrar hasta el cristal. El paisaje al otro lado es una maqueta.
local function lookout(s, beds, wallpaper)
	s:box("Wall",14.5,7,-7.5,1,14,19,wallpaper,true)
	s:box("Wall",14.5,7,13.5,1,14,7,wallpaper,true)
	s:box("Arch",14.5,11.5,6,1,5,8,wallpaper,true)
	s:detail("Sealed"):box("Wall",14.5,4.5,6,1,9,8,wallpaper,true)
	local room = s:at(CFrame.new(14,0,6)*CFrame.Angles(0,-math.pi/2,0),"Lookout")
	room:box("Floor",0,-0.5,-5,10,1,10,C.ink,true)
	room:box("Roof",0,14.5,-5,10,1,10,C.ink,true)
	for _,x in { -4.5,4.5 } do
		room:box("Wall",x,7,-5,1,14,10,C.plum,true)
	end
	room:box("Frame",0,1.22,-10,10,2.44,0.5,C.plum,true)
	room:box("Frame",0,11.64,-10,10,4.88,0.5,C.plum,true)
	room:box("Glass",0,5.7,-10,10,7,0.2,C.moon,true).Transparency = 0.91
	room:box("Sky",0,9,-45,70,40,1,C.sky,false,Enum.Material.Neon)
	room:box("Grass",0,-2.4,-25,70,3,40,C.ok,true)
	for _,x in { -9,9 } do room:box("Pole",x,3,-28,0.22,8,0.22,C.ink) end
	room:box("Line",0,7,-28,18,0.12,0.12,C.ink)
	for i=-2,2 do room:box("Sheet",3.35*i,4.72,-28,3,4.5,0.14,C.paper) end
	-- La misma mesa y la misma vela, vistas desde la casa a escala de maqueta.
	room:box("Desk",0,0.48,-24.4,4.12,0.25,1.85,C.inkSoft)
	room:box("Cloth",0,0.64,-24.4,1.86,0.06,1.94,C.butter)
	for _,x in { -1.75,1.75 } do room:box("Leg",x,-0.18,-24.4,0.21,1.47,0.7,C.inkSoft) end
	Items.build("Vela",room.cf*CFrame.new(1.53,0.65,-24.4),0.87,room.parent)
	for i=1,beds do
		local x = (i-(beds+1)/2)*1.81
		local bed = room:at(CFrame.new(x,0,-17.44)*CFrame.Angles(0,if beds==1 then 0.83 else 0.12,0))
		bed:box("Pillow",0,-0.71,0,1.57,0.32,1.13,C.paper)
		bed:box("Hair",0,-0.25,0,1.01,0.73,0.89,C.inkSoft)
		bed:box("Face",0,0.03,-0.083,0.92,0.45,0.81,C.peach)
		bed:box("Pajamas",0,-0.48,-1.21,1.01,0.84,1.44,wallpaper)
		for _,dir in { -1,1 } do
			bed:box("Sleeve",dir*0.67,-0.54,-1.13,0.32,0.58,1.13,wallpaper)
			bed:box("Eye",dir*0.215,0.28,-0.04,0.2,0.055,0.087,C.ink)
			bed:box("Leg",dir*0.265,-0.55,-2.51,0.47,0.66,1.26,wallpaper)
			bed:box("Slipper",dir*0.265,-0.39,-3.14,0.52,0.94,0.45,C.rose)
		end
	end
	room:action("Window",0,4,-9.5)
	room:view("Window",v(1.41,7.38,-9.37),v(0,0.29,-19.3))
end

return function(s, beds)
	local wallpaper = colors[beds]:Lerp(C.paper,0.27)
	s:box("Floor",0,-0.5,0,28,1,34,C.paperDim,true)
	s:box("Ceiling",0,14.5,0,29,1,34,C.paper,true)
	s:box("Wall",-14.5,7,0,1,14,34,wallpaper,true)
	for _,z in { -17.5,17.5 } do
		s:box("Wall",0,7,z,30,14,1,wallpaper,true)
		for i=-6,6 do
			s:box("Stripe",i*2,7,z*0.97,0.43,14,0.07,colors[beds])
		end
	end
	lookout(s,beds,wallpaper)
	local window = s.cf*CFrame.new(0,6.45,-16.83)*CFrame.Angles(0,math.pi,0)
	local glass = F.window(window,Vector2.new(8,5.5),C.paper,s.parent)
	glass.Color,glass.Material = C.sky,Enum.Material.Neon
	s:lamp(glass,C.sky,22,1.12,Enum.NormalId.Front)
	s:box("Rug",0,0.04,0,11,0.08,15,C.lavender,false,Enum.Material.Fabric)
	for i=1,beds do
		local cf = CFrame.new(-13.8,0,(i-(beds+1)/2)*math.min(8,30/beds))*CFrame.Angles(0,-math.pi/2,0)
		F.bed(s.cf*cf,wallpaper,s.parent)
	end
	-- Alguien ha puesto una silla a mirar la pared.
	F.chair(s.cf*CFrame.new(8,0,-14.87),C.inkSoft,s.parent)
	local extra = s:detail("ExtraBed",CFrame.new(13.8,0,-5)*CFrame.Angles(0,math.pi/2,0))
	F.bed(extra.cf,C.paper,extra.parent)
	s:object("Llave",CFrame.new(11.79,2.49,-5)*CFrame.Angles(0,1.57,0),2)
	local stand = F.nightstand(s.cf*CFrame.new(11.5,0,-9)*CFrame.Angles(0,math.pi,0),C.peach,s.parent)
	F.lamp(stand,C.butter,s.parent)
	F.plant(s.cf*CFrame.new(-5.4,0,-14),C.rose,C.ok,s.parent)
	local cloud = s:box("String",0,12.5,0,0.06,3,0.06,C.ink)
	for i=-1,1 do s:blob("Cloud",v(i*1.52,10.76-i*i*0.43,0),v(3.6,2.6,2.5),C.paper,Enum.Material.Neon) end
	s:lamp(cloud,C.peach,24,0.97)
	for _,dir in { -1,1 } do
		s:blob("Eye",v(0.56*dir,10.78,0.94),v(0.56,0.76,0.56),C.ink)
		s:box("Fringe",dir*4.9,0.09,0,0.28,0.03,15,C.moon)
		for i=0,2 do
			local x,y = (4+2.53*i)*dir,8.4+i*1.34
			s:box("String",x,(14+y)/2,0,0.036,14-y,0.036,C.inkSoft)
			s:part("Star",CFrame.new(x,y,0)*CFrame.Angles(0,0,math.pi/4),v(1,1,0.24),C.butter,false,Enum.Material.Neon)
		end
	end
	traces(s)
	s.routes = { home = { room="Field" } }
	Gate.draw(s,"home",CFrame.new(0,0,16.2),"doors",C.inkSoft)
	s.spawn = s.cf*CFrame.new(0,0,8)
	s.model:SetAttribute("Photo",s.cf*CFrame.lookAt(v(1,6.7,15),v(0,5,-9)))
	s:view("Bed",v(12,3.61,-5),v(-11,3,0))
end
