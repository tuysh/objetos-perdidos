-- Solo se animan las piezas marcadas del cuarto actual. Las poses originales
-- no dependen del tiempo acumulado ni de cuántas veces se atraviese una puerta.
local Storage = game:GetService("ReplicatedStorage")
local Sfx = require(Storage.Common.Sfx)
local v = Vector3.new
local Motion = {}
local marked = {
	Sheet="Flutter", Fold="Flutter", Laundry="Draft", SwingShade="Sway", Watching="Watching",
	MilkGlass="Fault", Ripple="Ripple", Foam="Wave", Beam="Sweep",
}

function Motion.clear()
	for _,entry in Motion.parts or {} do
		local p = entry.part
		if p.Parent then
			p.CFrame,p.Size,p.Transparency = entry.cf,entry.size,entry.transparency
			if entry.light then entry.light.Brightness = entry.brightness end
		end
	end
	if Motion.mirror and Motion.mirror.Parent then Motion.mirror:PivotTo(Motion.origin) end
	Motion.parts,Motion.doors,Motion.hops,Motion.times = {},{},{},{}
	Motion.mirror,Motion.shadow,Motion.spot,Motion.lastHop = nil,nil,nil,nil
	Motion.startZ,Motion.step = nil,nil
end

function Motion.enter(model)
	Motion.clear()
	for _,p in model:GetDescendants() do
		if p.Name=="Passage" then
			table.insert(Motion.doors,p)
		elseif p.Name=="Square" and p:GetAttribute("Hop") then
			table.insert(Motion.hops,p)
		elseif p.Name=="HopShadow" then
			Motion.shadow = p
		elseif p.Name=="Reflection" and p:IsA("Model") then
			Motion.mirror,Motion.origin,Motion.dir = p,p:GetPivot(),p:GetAttribute("Reflection")
		elseif p.Name=="SweepSpot" then
			Motion.spot = p
		elseif marked[p.Name] then
			local kind = marked[p.Name]
			local n = p:GetAttribute(kind)
			if n==nil then continue end
			local light = if kind=="Fault" then p:FindFirstChildOfClass("SurfaceLight") else nil
			table.insert(Motion.parts,{
				part=p,kind=kind,n=n,cf=p.CFrame,size=p.Size,transparency=p.Transparency,
				light=light,brightness=light and light.Brightness,target=p:GetAttribute("Target"),
			})
		end
	end
	table.sort(Motion.hops,function(a,b) return a:GetAttribute("Hop")<b:GetAttribute("Hop") end)
end

function Motion.show(id)
	if id=="Reflection" and Motion.mirror then
		Motion.startZ = Motion.mirror:GetPivot().Position.Z-Motion.origin.Position.Z
	end
	Motion.times[id] = os.clock()
end

local function progress(id,t)
	if not Motion.times[id] then return 1 end
	return math.clamp((t-Motion.times[id])/2,0,1)
end

local function hop(t,flags)
	if not Motion.shadow or #Motion.hops<2 then return end
	Motion.shadow.Transparency = if flags.Skip then 1 else 0.15
	if flags.Skip then return end
	local cycle = t/0.78
	local index = 1+math.floor(cycle)%#Motion.hops
	local from,to = Motion.hops[index],Motion.hops[1+index%#Motion.hops]
	if Motion.lastHop~=index then
		Motion.lastHop = index
		Sfx.at(from,"step.wood",{volume=0.3,max=39})
	end
	local a = math.clamp((cycle%1-0.64)/0.36,0,1)
	Motion.shadow.Position = from.Position:Lerp(to.Position,a)+v(0,0.1,0)
	Motion.shadow.Size = v(2.42,0.05,3.82)*(1-0.33*math.sin(math.pi*a))
end

function Motion.update(t,pos,flags)
	hop(t,flags)
	if Motion.mirror then
		local initial = math.clamp(pos.Z-Motion.origin.Position.Z,-4,4)
		local z,y = initial,0
		if flags.Reflection then
			local a = progress("Reflection",t)
			z = (Motion.startZ or 0)*(1-a) + Motion.dir*14*a
			local step = math.floor(5*a)
			y = 0.15*math.abs(math.sin(a*5*math.pi))
			if step<5 and step~=Motion.step then
				Motion.step = step
				Sfx.at(Motion.mirror.Head,"step.tile",{volume=0.39,max=39})
			end
		end
		Motion.mirror:PivotTo(Motion.origin+v(0,y,z))
	end
	for _,entry in Motion.parts do
		local p,k,n,cf = entry.part,entry.kind,entry.n,entry.cf
		if not p.Parent then continue end
		if k=="Flutter" then
			p.CFrame = cf*CFrame.new(0,0,0.14*math.sin(1.7*t+0.64*n))
		elseif k=="Draft" then
			p.CFrame = cf*CFrame.new(0.13*math.sin(1.7*t+n),0,0.18*math.sin(2.3*t+n))
		elseif k=="Fault" and entry.light then
			entry.light.Brightness = entry.brightness*(1-0.91*math.max(0,math.sin(t*0.55))^38)
		elseif k=="Ripple" then
			p.CFrame = cf*CFrame.new(0,0.43*math.sin(1.61*t+0.64*n),0)
		elseif k=="Wave" then
			p.CFrame = cf*CFrame.new(2.87*math.sin(0.87*t+0.21*n),0,0)
		elseif k=="Watching" then
			p.Transparency = if (cf.Position-pos).Magnitude<54 then 1 else 0
		elseif k=="Sway" then
			local distance = if flags.Swing then -14*progress("Swing",t) else math.sin(t*1.77)*3.5
			p.CFrame = cf*CFrame.new(0,0,distance)
		elseif k=="Sweep" then
			local dx = if flags.Beacon then 0 else 19*math.sin(t*0.81)
			local target = entry.target+v(dx,0,0)
			p.Size = v(2.57,2.57,(target-n).Magnitude)
			p.CFrame = CFrame.lookAt((target+n)/2,target)
			if Motion.spot then Motion.spot.Position = target-v(0,0.1,0) end
		end
	end
end

Motion.clear()
return Motion
