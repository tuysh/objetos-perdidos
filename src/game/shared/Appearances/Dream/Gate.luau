-- El eje -Z de cada marco mira HACIA DENTRO del escenario. Piso y señal de destino
-- llegan hasta el borde. El jugador cruza al caminar, sin un menú de teletransporte.
local LP = require(game:GetService("ReplicatedStorage").Common.LowPoly)
local C = require(game:GetService("ReplicatedStorage").Common.Theme).color
local Gate = {}
local v = Vector3.new
local neon = Enum.Material.Neon
local floors = {
	Field = Color3.fromRGB(129,201,95), Hall = Color3.fromRGB(157,75,91), Pool = Color3.fromRGB(88,188,208),
	School = Color3.fromRGB(178,126,82), Park = Color3.fromRGB(75,136,129), Gallery = C.paperDim,
	Party = C.peach, Station = C.inkSoft, Beach = Color3.fromRGB(251,218,151),
}

local function bunting(s)
	for i = -3, 3 do
		local x, y = i * 0.94, 7.15 + i*i*0.095
		local hue = ({ C.rose, C.butter, C.sky, C.mint })[1 + i % 4]
		LP.triangle(s.cf*v(x-0.46,y,-0.61), s.cf*v(x+0.46,y,-0.61), s.cf*v(x,y-1,-0.61), s:props("Flag",hue))
	end
end

local function hint(s, room)
	s:box("Spill", 0,0.036,-2.2, 5.7,0.06,4.6, floors[room])
	s:box("Seam", 0,0.088,-2.5, 0.21,0.04,5, C.paper, false, neon)
	if room == "School" then
		for i = 1, 4 do
			local w = if i%2 == 0 then 1.1 else 1.85
			for _, dir in { -1, 1 } do
				s:box("Chalk", dir*w,0.105,-i, 0.08,0.03,1, C.paper)
			end
			s:box("Chalk", 0,0.105,0.5-i, w*2,0.03,0.08, C.paper)
		end
	elseif room == "Pool" then
		for i = 1, 4 do
			s:box("Grout", 0,0.07,-i, 5.7,0.03,0.043, C.moon)
			s:box("Grout", (i-2.5)*1.12,0.07,-2.2, 0.043,0.03,4.5, C.moon)
		end
	elseif room == "Party" then
		bunting(s)
	elseif room == "Beach" or room == "Station" then
		for i = 1, 9 do
			local p = CFrame.new(2.4*math.sin(i*9),0.101,-1-i*0.44)*CFrame.Angles(0,i,0)
			s:part("Trail", p, if room == "Beach" then v(0.3,0.14,0.24) else v(0.51,0.045,0.89), if i%2==0 then C.butter else C.paper)
		end
	elseif room == "Field" then
		for i = 1, 12 do
			s:part("Grass", CFrame.new(2.6*math.sin(i*5),0.3,-i*0.4)*CFrame.Angles(0,0,math.cos(i)*0.5), v(0.12,0.6,0.12), C.ok)
		end
	elseif room == "Gallery" then
		for i = 1, 5 do
			s:box("Shutter", 0,8.53-i*0.36,-0.51, 6.2,0.29,0.27, C.inkSoft)
		end
	elseif room == "Park" then
		for i = 1, 2 do
			s:box("Chain", i*2.6-3.9,6.8,-0.64, 0.08,3.2,0.08, C.ink)
		end
		s:box("Swing", 0,5.24,-0.65, 3.1,0.19,0.8, C.butter)
	elseif room == "Hall" then
		for _, dir in { -1, 1 } do
			s:box("Braid", dir*2.45,0.08,-2.2, 0.15,0.07,4.4, C.butter)
		end
	end
end

function Gate.draw(stage, port, cf, style, trim)
	local s = stage:at(cf, port)
	local exit = stage.routes[port]
	if not exit then
		-- En la última fila el paso es una ventana. Una pared sin costura nunca transporta.
		s:box("Glass", 0,4.7,0.2, 6,4.5,0.42, C.sky, true)
		s:box("Sill", 0,2.5,0, 6.5,0.2,0.9, trim)
		s:box("Horizon", 0,3.1,-0.04, 6,1.1,0.15, C.ok)
		s:box("String", 0,4.15,-0.17, 4.3,0.05,0.07, C.ink)
		s:box("Sheet", 0.6,3.72,-0.24, 1.65,0.86,0.1, C.paper)
		return
	end
	stage.gates[port] = s.cf
	local veil = s:box("Passage", 0,4.28,0.42, 6.55,8.56,0.52, C.night, true)
	veil:SetAttribute("Beyond", exit.room)
	for _, side in { -1, 1 } do
		s:box("Jamb", side*3.35,4.35,0, 0.36,8.7,0.65, trim, true)
		s:box("Leak", side*3.07,4.15,-0.15, 0.13,8.3,0.08, C.paper, false, neon)
	end
	s:box("Lintel", 0,8.58,0, 7,0.42,0.72, trim)
	if style == "linen" or style == "curtain" or style == "velvet" then
		local shade = if style == "linen" then C.paper elseif style == "velvet" then C.rose else C.mint
		for i = 0, 11 do
			local side = if i < 6 then -1 else 1
			local col = if i%2==0 then shade else shade:Lerp(C.ink, 0.12)
			local fold = s:box("Fold", (i-5.5)*0.5+side*0.09,4.32,-0.19-(i%2)*0.05, 0.52,8,0.17, col)
			fold:SetAttribute("Flutter", i)
		end
	elseif style == "closet" then
		for _, side in { -1, 1 } do
			for i = 0, 4 do
				s:box("Towel", side*2.34,1.1+i*1.5,-0.26, 1.41,1.37,0.75, if i%2==0 then C.paper else C.sky)
			end
		end
	elseif style == "doors" then
		for _, side in { -1, 1 } do
			s:box("Leaf", side*1.58,4.15,-0.09, 2.7,8.2,0.2, trim)
			s:box("Glass", side*1.58,5.7,-0.25, 2.1,3.2,0.12, C.sky, false, neon)
			s:box("Push", side*1.58,3.55,-0.24, 2.4,0.24,0.16, C.paper)
		end
	end
	hint(s, exit.room)
	if stage.stitch and stage.stitch == exit.id then
		veil:SetAttribute("Stitch",true)
		for i=-3,3 do
			s:part("Thread",CFrame.new(i*0.7,8.59,-0.4)*CFrame.Angles(0,0,0.66),v(0.1,0.36,0.12),C.pink,false,neon)
		end
	end
	s:lamp(veil, floors[exit.room]:Lerp(C.paper,0.5), 11, 1.45, Enum.NormalId.Front)
	return s
end

return Gate
