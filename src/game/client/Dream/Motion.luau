-- Solo se animan las piezas marcadas del cuarto actual. Las poses originales
-- no dependen del tiempo acumulado ni de cuántas veces se atraviese una puerta.
local Storage = game:GetService("ReplicatedStorage")
local Sfx = require(Storage.Common.Sfx)
local Score = require(script.Parent.Score)
local Hints = require(script.Parent.SoundHints)
local Footsteps = require(Storage.Common.Footsteps)
local v = Vector3.new
local Motion = {}
local marked = {
	Sheet="Flutter", Fold="Flutter", Laundry="Draft", SwingShade="Sway", Watching="Watching",
	MilkGlass="Fault", Ripple="Ripple", Foam="Wave", Beam="Sweep", HopShadow="Foot", Walker="Print",
}

-- La pista nace en el objeto que acaba de aparecer. Al recogerlo se retira
-- el modelo completo, incluida la fuente, también para los demás jugadores.
local clues = {
	Reloj = {"heartbeat",0.47,0.99},
	Diario = {"door.open",0.27,1.23},
	Medalla = {"ui.page",0.26,0.83},
	Caja = {"shop.bell",0.14,0.45},
}

local function notice(p)
	if clues[p.Name] and p:GetAttribute("LostItem")==p.Name then
		Motion.source,Motion.heard,Motion.at = p,false,os.clock()+1.02
	end
end

local function listen(t,pos)
	local p = Motion.source
	if not p or not p:IsDescendantOf(workspace) or t<Motion.at then return end
	local d = (p.Position-pos).Magnitude
	if d>33 then
		Motion.heard = false
	elseif d<26 and not Motion.heard then
		Motion.heard = true
		local cue = clues[p.Name]
		Hints.show(p,p.Name)
		Score.focus(1.86)
		Sfx.at(p,cue[1],{volume=cue[2],speed=cue[3],min=15,max=52,looped=false})
		if p.Name=="Reloj" then
			-- Los dos latidos graves llevan un clic de cuerda para altavoces pequeños.
			local function tick(speed)
				if Motion.source==p and p:IsDescendantOf(workspace) then
					Sfx.at(p,"ui.tick",{volume=0.15,speed=speed,min=15,max=52})
				end
			end
			tick(0.62)
			task.delay(1/cue[3],tick,0.47)
		end
	end
end

function Motion.clear()
	if Motion.added then Motion.added:Disconnect() end
	Motion.added,Motion.refresh = nil,nil
	for _,entry in Motion.parts or {} do
		local p = entry.part
		if p.Parent then
			p.CFrame,p.Size,p.Transparency = entry.cf,entry.size,entry.transparency
			if entry.light then entry.light.Brightness = entry.brightness end
		end
	end
	if Motion.mirror and Motion.mirror.Parent then Motion.mirror:PivotTo(Motion.origin) end
	Motion.parts,Motion.doors,Motion.hops,Motion.times = {},{},{},{}
	Motion.mirror,Motion.spot,Motion.lastHop = nil,nil,nil
	Motion.source,Motion.nextWave = nil,0
	Motion.startZ,Motion.step = nil,nil
	Motion.canvas,Motion.firstFrame = {},nil
end

function Motion.enter(model)
	Motion.clear()
	-- Al cargar por partes pueden llegar primero el suelo y después las señales.
	Motion.added = model.DescendantAdded:Connect(function(p)
		notice(p)
		local name = p.Name
		if marked[name] or name=="Square" or name=="Sky" or name=="Reflection" or name=="Passage" or name=="SweepSpot" then
			Motion.refresh = model
		end
	end)
	for _,p in model:GetDescendants() do
		notice(p)
		if p.Name=="Passage" then
			table.insert(Motion.doors,p)
		elseif p.Name=="Square" and p:GetAttribute("Hop") then
			table.insert(Motion.hops,p)
		elseif p.Name=="Reflection" and p:IsA("Model") then
			Motion.mirror,Motion.origin,Motion.dir = p,p:GetPivot(),p:GetAttribute("Reflection")
		elseif p.Name=="Sky" and p:GetAttribute("Canvas") then
			Motion.canvas[p:GetAttribute("Canvas")] = p.CFrame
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

local function hop(t,flags,pos)
	local n = #Motion.hops
	if flags.Skip or n<2 then return nil end
	local cycle = t/0.78
	-- Ida y vuelta. Así la última pisada no cruza de golpe toda la rayuela.
	local step = math.floor(cycle)%(2*n-2)
	local returning = step>=n-1
	local index = if returning then 2*n-1-step else step+1
	local from,to = Motion.hops[index],Motion.hops[index+(if returning then -1 else 1)]
	if Motion.lastHop~=index then
		Motion.lastHop = index
		if (from.Position-pos).Magnitude<37 then
			Footsteps.at(from,"wood",0.34,10,45)
		end
	end
	local a = math.clamp((cycle%1-0.64)/0.36,0,1)
	local center = from.Position:Lerp(to.Position,a)+v(0,0.1,0)
	return CFrame.new(center)*CFrame.Angles(0,if returning then math.pi else 0,0),math.sin(math.pi*a)
end

-- Empieza en el cuadro más cercano. La figura avanza por las siete láminas.
local function portrait(t,pos,count)
	local frames = Motion.canvas
	if count==0 or #frames~=7 then return nil end
	if not Motion.firstFrame then
		Motion.firstFrame = math.clamp(math.round((pos.Z-frames[1].Position.Z)/16)+1,1,7)
		Motion.started = t
	end
	local age = (t-Motion.started)/2.55
	local dir = if Motion.firstFrame>4 then -1 else 1
	local frame = frames[1+(Motion.firstFrame-1+dir*math.floor(age))%7]
	local f = age%1
	if f>0.89 then return nil end
	local x = dir*frame.RightVector.Z*(f/0.89-0.5)*2.33
	return frame*CFrame.new(x,-0.06,-0.14)
end

function Motion.update(t,pos,flags,count)
	if Motion.refresh then Motion.enter(Motion.refresh) end
	local painting = portrait(t,pos,count)
	local feet,jump = hop(t,flags,pos)
	listen(t,pos)
	local crest,waveRange = nil,36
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
				if step==0 then Hints.show(Motion.mirror.Head,"Reflection") end
				Footsteps.at(Motion.mirror.Head,"glass",0.36,10,39)
			end
		end
		Motion.mirror:PivotTo(Motion.origin+v(0,y,z))
	end
	for _,entry in Motion.parts do
		local p,k,n,cf = entry.part,entry.kind,entry.n,entry.cf
		if not p.Parent then continue end
		if k=="Print" then
			p.Transparency = if painting then 0 else 1
			if painting then
				local swing = 0.34*n.Z*math.sin(6*t)
				p.CFrame = painting*CFrame.new(n.X,n.Y,0)*CFrame.Angles(0,0,swing)
			end
		elseif k=="Foot" then
			p.Transparency = if feet then entry.transparency+0.43*jump else 1
			if feet then p.CFrame = feet*n end
		elseif k=="Flutter" then
			p.CFrame = cf*CFrame.new(0,0,0.14*math.sin(1.7*t+0.64*n))
		elseif k=="Draft" then
			p.CFrame = cf*CFrame.new(0.13*math.sin(1.7*t+n),0,0.18*math.sin(2.3*t+n))
		elseif k=="Fault" and entry.light then
			entry.light.Brightness = entry.brightness*(1-0.91*math.max(0,math.sin(t*0.55))^38)
		elseif k=="Ripple" then
			p.CFrame = cf*CFrame.new(0,0.43*math.sin(1.61*t+0.64*n),0)
		elseif k=="Wave" then
			local swell = math.sin(0.87*t+0.21*n)
			p.CFrame = cf*CFrame.new(2.87*swell,0,0)
			if t>=Motion.nextWave and swell>0.89 then
				local d = (cf.Position-pos).Magnitude
				if d<waveRange then crest,waveRange = p,d end
			end
		elseif k=="Watching" then
			p.Transparency = if (cf.Position-pos).Magnitude<54 then 1 else 0
		elseif k=="Sway" then
			local distance = if flags.Swing then -14*progress("Swing",t) else math.sin(t*1.77)*3.5
			p.CFrame = cf*CFrame.new(0,0,distance)
		elseif k=="Sweep" then
			local amplitude = if flags.Beacon then 1-progress("Beacon",t) else 1
			local dx = amplitude*19*math.sin(t*0.81)
			local target = entry.target+v(dx,0,0)
			p.Size = v(2.57,2.57,(target-n).Magnitude)
			p.CFrame = CFrame.lookAt((target+n)/2,target)
			if Motion.spot then Motion.spot.Position = target-v(0,0.1,0) end
		end
	end
	-- Una sola cresta próxima al oyente aunque avance toda la orilla.
	if crest then
		Motion.nextWave = t+4.6
		Sfx.at(crest,"splash",{volume=0.16,speed=0.36,vary=0.12,min=13,max=56})
	end
end

Motion.clear()
return Motion
