local C = require(game:GetService("ReplicatedStorage").Common.Theme).color
local Gate = require(script.Parent.Gate)
local rgb, v = Color3.fromRGB, Vector3.new
local rubber, rust, bark = rgb(65,131,124), rgb(188,74,71), rgb(114,76,70)
local neon = Enum.Material.Neon

local function swings(s)
	s:box("Mat",0,0.058,1,37,0.1,21,rgb(78,106,142))
	for _,dir in { -1,1 } do
		for _,z in { -5,5 } do
			s:beam("Strut",v(16*dir,0,z),v(dir*16,14,0),0.62,rust)
		end
	end
	s:box("Beam",0,14,0,34,0.67,0.74,C.butter)
	local pick = if s.variant==0 then -10 else 10
	for x=-10,10,10 do
		for _,dir in { -1,1 } do
			s:box("Chain",x+1.74*dir,8,0,0.12,12,0.12,C.ink)
		end
		s:box("Swing",x,2,0,3.96,0.34,1.87,C.butter,true)
		local shadow = s:box("SwingShade",x,0.145,-4,4,0.04,2,C.night)
		if x==pick then
			shadow:SetAttribute("Sway",true)
			s:action("Swing",x,2.65,0,5)
			s:view("Swing",v(x,4.7,0),v(x*1.2,2,-22))
		else
			s:action("Rest"..(x/10+2),x,2.65,0,5)
		end
	end
	for _,x in { -12,12 } do
		local tree = s:at(CFrame.new(x,0,-24),"Tree")
		tree:box("Trunk",0,10,0,4,20,4,bark,true)
		for i=1,5 do
			local a = i*math.pi*0.4
			tree:beam("Root",v(0,2,0),v(5*math.sin(a),0,5*math.cos(a)),1.2,bark)
			tree:blob("Leaves",v(5*math.sin(a),20+math.sin(2*a)*3,5*math.cos(a)),v(18,16,16),if i%2==0 then C.ok else rubber)
		end
		if x*pick>0 then
			tree:object("Reloj",CFrame.new(1.7,0.07,3.15)*CFrame.Angles(0,math.pi,0),2.4)
		end
	end
end

local function perimeter(s)
	s:box("Rubber",0,-0.5,0,96,1,96,rubber,true,Enum.Material.Rubber)
	s:box("Town",0,-1.72,0,480,2,480,C.inkSoft)
	for i=1,4 do
		local face = s:at(CFrame.Angles(0,math.pi/2*i,0))
		face:box("Fence",0,6,47.69,96,12,0.51,C.moon,true).Transparency = 1
		for _,y in { 0.85,4.25 } do face:box("Fence",0,y,47.75,96,0.2,0.3,C.ink) end
		for k=-12,12 do
			face:box("Post",k*4,2.45,47.7,0.21,4.9,0.26,C.ink)
		end
		for j=-2,2 do
			local h,x = 32+(i+j)%3*12,j*36
			face:box("Block",x,h/2,99,32,h,38,C.inkSoft)
			for k=0,2 do
				for row=1,4 do
					local lit = (row*k+i+j)%5==0
					face:box("Window",x+(k-1)*8,h-6*row,79.9,4,3.7,0.28,if lit then C.butter else C.night,false,if lit then neon else nil)
				end
			end
		end
	end
end

return function(s)
	perimeter(s)
	swings(s)
	for _,dir in { -1,1 } do
		local x = dir*27
		s:box("Pole",x,11,11,0.45,22,0.45,C.ink,true)
		local bulb = s:box("Lamp",x,21.8,11,3,1.65,3,C.peach,false,neon)
		s:lamp(bulb,C.peach,41,2.1)
		s:box("Slat",dir*33,1.94,-7,2.6,0.46,12,bark,true)
		for _,z in { -12,-2 } do s:box("Leg",dir*33,0.91,z,1.84,1.8,0.43,C.ink,true) end
	end
	local roof = s:box("Hut",20,9.91,-42,17,1.26,12,bark,true)
	s:lamp(roof,C.butter,21,1.45,Enum.NormalId.Bottom)
	for _,dir in { -1,1 } do
		s:box("Post",20+dir*7,4.71,-37,1,9.42,1,bark,true)
		s:box("Tube",-16+dir*4.7,4.56,41,2.3,9.4,12,rust,true)
	end
	s:box("Slide",-16,9.73,41,12,1.11,12,C.butter,true)
	local chute = s:at(CFrame.lookAt(v(-29,5.14,40),v(-38,0.53,40)))
	chute:box("Chute",0,0,0,5,0.43,20,C.butter)
	for _,x in { -2.5,2.5 } do chute:box("Rim",x,0.46,0,0.39,1.33,20,rust) end
	s:box("Tail",-39,0.33,40,4,0.51,5,C.butter)
	local sky = s:box("Lamp",0,13.5,0,2.4,0.37,0.77,C.butter,false,neon)
	s:lamp(sky,C.butter,28,1.64,Enum.NormalId.Bottom)
	Gate.draw(s,"near",CFrame.new(-16,0,46.84),"open",C.butter)
	Gate.draw(s,"far",CFrame.new(20,0,-46.84)*CFrame.Angles(0,math.pi,0),"open",bark)
	Gate.draw(s,"cross",CFrame.new(-46.84,0,0)*CFrame.Angles(0,-math.pi/2,0),"open",C.ink)
end
