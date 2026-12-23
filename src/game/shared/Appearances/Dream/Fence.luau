-- Malla de alambre en el Campo. Los postes continúan por la ladera lejana.
local C = require(game:GetService("ReplicatedStorage").Common.Theme).color
local v = Vector3.new
local Fence = {}
local up = v(0,1,0)
local paint = Color3.fromRGB(255,253,237)

local function panel(s,a,b)
	local mid = (a+b)/2
	local horizontal = v(b.X-a.X,0,b.Z-a.Z)
	local pose = CFrame.lookAt(mid+up*5.4,mid+up*5.4+horizontal)
	local h = 13+math.abs(a.Y-b.Y)
	s:part("FencePanel",pose,v(0.3,h,horizontal.Magnitude+0.06),C.paper,true).Transparency = 1
end

local function strand(s,a,b)
	panel(s,a,b)
	local posts = math.max(1,math.ceil((b-a).Magnitude/11))
	for i=0,posts-1 do
		local p = a:Lerp(b,i/posts)
		s:part("Post",CFrame.new(p+up*3.69),v(0.42,7.85,0.42),paint)
	end
	for i=0,6 do
		local y = up*(0.43+1.12*i)
		s:beam("Wire",a+y,b+y,if i==6 then 0.09 else 0.045,paint).CastShadow = false
	end
	if a.X>=-150 and a.Z>=-150 then
		local n = math.ceil((b-a).Magnitude/1.35)
		for i=1,n-1 do
			local p = a:Lerp(b,i/n)+up*3.74
			s:part("Wire",CFrame.new(p),v(0.043,6.85,0.043),paint).CastShadow = false
		end
	end
end

function Fence.border(s,xAxis,zAxis,height)
	local function west(z)
		return v(-110,height(-110,z),z)
	end
	for i=2,#zAxis do strand(s,west(zAxis[i-1]),west(zAxis[i])) end
	strand(s,west(110),west(116))
	local function north(x)
		return v(x,height(x,-110),-110)
	end
	for i=2,#xAxis do
		local x1,x2 = xAxis[i-1],xAxis[i]
		if x1==-10 then
			strand(s,north(x1),north(-6))
			strand(s,north(6),north(x2))
			local door = s:detail("Latch")
			strand(door,north(-6),north(6))
			for _,x in { -6,0,6 } do door:box("Bar",x,5.76,-110,0.45,7.52,0.44,paint) end
			door:box("Lock",0,5.8,-109.61,1.38,1.53,0.47,C.butter)
			door:box("Keyhole",0,5.86,-109.34,0.29,0.64,0.07,C.ink)
			door:action("Lock",0,5.6,-109.38)
		else
			strand(s,north(x1),north(x2))
		end
	end
end

-- Al desaparecer el candado se ve la pasarela. Cada tramo tiene la inclinación
-- del mismo par de vértices que sostiene el terreno. La última tabla toca el umbral.
function Fence.path(s,height)
	local path = s:detail("LastPath")
	for z=-110,-210,-20 do
		local a,b = v(0,height(0,z),z),v(0,height(0,z-20),z-20)
		local length = (a-b).Magnitude
		for i=1,10 do
			local p = a:Lerp(b,(i-0.5)/10)
			local cf = CFrame.lookAt(p,b)
			local tint = if i%2==0 then C.paperDim else C.paper
			path:part("Plank",cf,v(11.84,0.22,length/10+0.026),tint,true,Enum.Material.Wood)
		end
		for _,dir in { -1,1 } do
			local offset = v(6*dir,0,0)
			panel(path,a+offset,b+offset)
			for k=0,4 do
				local p = a:Lerp(b,k/5)+offset+up*2
				path:part("Picket",CFrame.new(p),v(0.44,4.31,0.44),paint)
			end
			for _,h in { 1.26,2.58,4.03 } do
				local d = offset+up*h
				path:beam("Rail",a+d,b+d,0.36,paint)
			end
		end
	end
end

return Fence
