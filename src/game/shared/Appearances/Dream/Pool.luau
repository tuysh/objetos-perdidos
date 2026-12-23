local C = require(game:GetService("ReplicatedStorage").Common.Theme).color
local Gate = require(script.Parent.Gate)
local rgb, v = Color3.fromRGB, Vector3.new
local sea, tile, ink = rgb(55,163,188), rgb(123,219,222), rgb(34,84,131)
local neon, ceramic = Enum.Material.Neon, Enum.Material.SmoothPlastic

-- El vaso está seco, aunque en las paredes se siga moviendo el reflejo del agua.
local function bath(s)
	s:box("Tile",0,-0.56,0,52,1.12,64,tile,true,ceramic)
	for i=-12,12 do s:box("Grout",i*2,0.01,0,0.053,0.02,64,C.moon) end
	for j=-15,15 do s:box("Grout",0,0.01,j*2,52,0.02,0.053,C.moon) end
	for _,dir in { -1,1 } do
		s:box("Deck",33*dir,2.5,0,14,7,96,C.paper,true)
		s:box("Deck",0,2.5,40*dir,52,7,16,C.paper,true)
		s:box("Border",26.55*dir,6,0,1.24,0.15,66,C.rose)
		s:box("Border",0,6,32.55*dir,52,0.15,1.24,C.rose)
		s:box("Tile",25.96*dir,2.89,0,0.1,5.93,64,sea)
		s:box("Tile",0,2.89,31.96*dir,52,5.93,0.1,sea)
		for i=1,5 do
			s:box("Joint",25.89*dir,i,0,0.05,0.04,64,C.moon)
			s:box("Joint",0,i,31.89*dir,52,0.04,0.05,C.moon)
		end
		for i=1,10 do
			local y = 6-i*0.6
			s:box("Step",17*dir,y-0.49,(32.5-i)*dir,7,0.98,1,C.sky,true)
			s:box("Nose",17*dir,y+0.02,(32.09-i)*dir,7,0.065,0.16,C.paper)
		end
		for _,x in { 9,21 } do
			s:box("Lane",dir*x,0.045,0,0.76,0.05,54,ink)
		end
		for j=-8,8 do
			local p = s:box("Ripple",25.81*dir,4+math.cos(j),j*3.66,0.07,0.26,3.07,C.mint,false,neon)
			p:SetAttribute("Ripple",j)
		end
	end
end

local function bed(s)
	local dir = if s.variant==0 then 1 else -1
	s:box("Head",0,0.05,-21*dir,18,0.06,0.83,ink)
	s:box("Foot",0,0.05,21*dir,18,0.06,0.83,ink)
	s:box("Sheet",0,0.05,-7.87*dir,17.25,0.06,3.3,C.paper)
	for i=-3,3 do
		for j=0,3 do
			local col = if (i+j)%2==0 then sea else C.sky
			s:box("Plaid",i*2.44,0.04,(-3.1+j*6.63)*dir,2.4,0.055,6.59,col)
		end
	end
	for i=-4,4 do
		for j=-1,1 do
			s:box("Pillow",1.47*i,0.28,-(15+j*2)*dir,1.42,0.65-0.02*i*i,1.92,C.paper)
		end
	end
	local corner = s:detail("PoolCorner")
	corner:box("Photo",4.5,0.11,-11.54*dir,1.9,0.15,1.8,C.paper,false,neon)
	corner:box("Corner",4.5,0.2,-11.54*dir,1.52,0.04,1.4,C.rose)
	corner:action("PoolCorner",4.5,1,-12*dir)
	for i=0,12 do
		local x = dir*(11.6+i%2*1.2)
		s:box("Print",x,i+0.5,-(if i<6 then 31.77 else 47.87)*dir,0.62,1.14,0.08,ink)
		if i<9 then
			s:box("Print",x,6.09,-(33+i*1.76)*dir,0.62,0.05,1.14,ink)
		end
	end
	s:box("Board",0,7.66,28,5,0.59,14,sea,true)
	s:box("Tip",0,7.99,21.43,5,0.09,0.9,C.paper)
	for j=1,4 do
		s:box("Step",0,5.99+0.25*j,37.3-j,5,0.54*j,1,C.sky,true)
	end
	s:action("Board",0,9.2,22.5,5.8)
	s:view("Board",v(0,30,3*dir),v(0,0,dir))
end

local function hall(s)
	s:box("Roof",0,33.5,0,82,1,98,C.paper,true)
	for _,dir in { -1,1 } do
		s:box("Wall",40.5*dir,19,0,1,28,96,sea,true)
		s:box("Wall",0,19,48.5*dir,82,28,1,tile,true)
		for i=-3,3 do
			local z = i*14
			s:box("Pillar",39*dir,19.5,z,2.2,27,2.4,C.paper,true)
			if i<3 then
				s:box("Window",39.81*dir,22,z+7,0.4,13.72,11.56,C.sky,false,neon)
				s:box("Mullion",39.5*dir,22,z+7,0.47,0.6,12,C.paper)
			end
		end
		local hook = CFrame.new(24*dir,11.5,47.39*dir)
		for i=1,16 do
			local pose = hook*CFrame.Angles(0,0,i*math.pi/8)*CFrame.new(0,2,0)
			s:part("Float",pose,v(1.02,0.91,0.85),if i%4==0 then C.paper else C.rose)
		end
		for i=-2,2 do
			s:box("Stripe",14*i,18,47.85*dir,9,1,0.38,C.paper)
		end
		for _, x in { -4.02,4.02 } do
			s:box("Rail",x,7.92,46.64*dir,0.22,3.84,0.22,C.butter)
		end
	end
	for i=-3,3 do
		s:box("Beam",0,31.75,i*14,80,2.58,2.4,C.paper)
	end
	for i=-2,2 do
		local glow = s:box("Skylight",0,32.82,-7+14*i,29,0.49,10,C.moon,false,neon)
		s:lamp(glow,if i%2==0 then C.sky else C.mint,49,1.18,Enum.NormalId.Bottom)
	end
end

return function(s)
	bath(s)
	bed(s)
	hall(s)
	Gate.draw(s,"near",CFrame.new(0,6,47.22),"linen",C.butter)
	Gate.draw(s,"far",CFrame.new(0,6,-47.22)*CFrame.Angles(0,math.pi,0),"curtain",C.paper)
	Gate.draw(s,"cross",CFrame.new(-39.24,6,7)*CFrame.Angles(0,-math.pi/2,0),"closet",C.paper)
end
