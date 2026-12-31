-- Comprueba las órdenes de reproducción del cliente. La descarga, la respuesta
-- de los altavoces y la acústica del motor se prueban en Studio.
local r = require("@lune/roblox")
local test = require("../support/load-place")("game")
local place, loadModule = test.place, test.load
local storage = place.ReplicatedStorage
local dream = place.StarterPlayer.StarterPlayerScripts.Game.dream

local time,queue = 0,{}
local function delay(dt,fn)
	table.insert(queue,{at=time+dt,fn=fn})
end
local function wait(dt)
	local finish = time+dt
	while #queue>0 do
		table.sort(queue,function(a,b) return a.at<b.at end)
		if queue[1].at>finish then break end
		local event = table.remove(queue,1)
		time = event.at
		event.fn()
	end
	time = finish
end

local loaded,ending,action = {},{},{}
local hints,requests,warnings = 0,0,0
r.implementMethod("TweenService","Create",function(_,target,_,values)
	return {Play=function() for key,value in values do target[key]=value end end}
end)
r.implementMethod("Debris","AddItem",function(_,obj,seconds)
	delay(seconds,function() obj:Destroy() end)
end)
r.implementMethod("ContentProvider","PreloadAsync",function(_,sounds,callback)
	for _,s in sounds do
		requests += 1
		loaded[s.SoundId] = true
		-- Un archivo de red inaccesible debe producir un aviso sin frenar la sala.
		local status = r.Enum.AssetFetchStatus
		callback(s.SoundId,if s.Name=="amb.wind" then status.Failure else status.Success)
	end
end)
r.implementProperty("Sound","Ended",function(s)
	return {Connect=function(_,fn) ending[s]=fn end}
end)
for _,method in {"Play","Pause","Resume"} do
	r.implementMethod("Sound",method,function(s)
		assert(s.Parent and loaded[s.SoundId] and s.SoundGroup,s.Name)
		if method=="Resume" then assert(action[s]=="Pause") end
		if method=="Play" and s.Parent.Name=="Passage" then
			hints += 1
			assert(not s.Looped)
			if s.Name=="mus.cradle" then assert(s.PlaybackRegion.Min>2) end
		end
		action[s] = method
	end)
end

test.overrides.task = {delay=delay,spawn=function(fn) fn() end}
test.overrides.os = {clock=function() return time end}
test.overrides.TweenInfo = {new=function() return {} end}
test.overrides.warn = function(message,name)
	assert(message=="[Dream/Audio]" and name=="amb.wind",message)
	warnings += 1
end

local sfx = loadModule(storage.Common.Sfx)
local mix = loadModule(dream.Mix).Mix.new()
local score = loadModule(dream.Score).Score.new(mix)
local subtitles = loadModule(dream.SoundHints).SoundHints.new()
local ambience = loadModule(dream.Ambience).Ambience.new(score,subtitles)
local ss = place:GetService("SoundService")
local count = 0
for key,entry in loadModule(storage.Common.SoundAtlas).SoundAtlas do
	local s = sfx.make(key,nil)
	assert(s.PlaybackRegion.Max>s.PlaybackRegion.Min and s.PlaybackRegionsEnabled and s.SoundId:match("^rbxassetid://%d+$"),key)
	assert(math.abs(s.PlaybackRegion.Min-entry[2])<0.001 and math.abs(s.PlaybackRegion.Max-entry[3])<0.001,key)
	assert(s.Looped==(entry[4]==true),key)
	s:Destroy()
	count += 1
end
assert(count==159)
score:start()
for room in loadModule(storage.Game.story.Dream).places do
	score:prepare(room)
	score:prepare(room)
end
local files = 0
for _ in loaded do files+=1 end
assert(files==requests and warnings==1)

score:enter("Hall")
local vals = ss["mus.waltz"]
assert(not vals.Looped and vals.SoundGroup==mix.music)
assert(ss["amb.hum"].Looped and ss["amb.hum"].SoundGroup==mix.air)
assert(vals.Volume>10*ss["amb.hum"].Volume)
score:enter("Pool")
wait(0.5)
score:enter("Hall")
wait(0.5)
score:enter("Pool")
wait(0.8)
assert(action[vals]=="Play")
wait(1)
assert(action[vals]=="Pause")
score:enter("Hall")
assert(action[vals]=="Resume")
vals.TimePosition = vals.PlaybackRegion.Max-2
score:update()
assert(vals.Volume==0)
ending[vals]()
action[vals] = "Ended"
score:enter("Park")
wait(20)
score:enter("Hall")
wait(27)
assert(action[vals]=="Ended")
wait(2)
assert(action[vals]=="Play")

local gate = r.Instance.new("Part")
gate.Name,gate.Position,gate.Parent = "Passage",r.Vector3.new(0,4,0),place.Workspace
local near,far = r.Vector3.new(0,3,7),r.Vector3.new(0,3,30)
local function approach(point) ambience:approach(point,{gate},false) end
for name in loadModule(storage.Game.story.Dream).places do
	gate:SetAttribute("Beyond",name)
	hints = 0
	local expected = if name=="School" or name=="Field" then 2 else 1
	ambience:enter("Pool",r.CFrame.new(near))
	wait(3)
	approach(near)
	assert(hints==0,name)
	approach(far)
	approach(near)
	wait(8)
	approach(near)
	approach(r.Vector3.new(0,3,24))
	approach(near)
	wait(1)
	assert(hints==expected,name)
	approach(far)
	approach(near)
	wait(0.45)
	assert(hints==2*expected and mix.bed.Volume<0.5,name)
end

local v = r.Vector3
assert(not subtitles.enabled and not subtitles:read(near,-v.zAxis))
subtitles.enabled = true
for name in loadModule(storage.Game.story.Dream).places do
	subtitles:show(gate,name)
	assert(subtitles:read(near,-v.zAxis))
end
gate:SetAttribute("Stitch",true)
subtitles:show(gate,"Hall")
local function expect(pos,front,word)
	local line = subtitles:read(pos,front)
	assert(line:find("Papel") and line:find("vals") and line:find(word),line)
end
expect(near,-v.zAxis,"delante")
expect(near,v.xAxis,"izquierda")
expect(near,-v.xAxis,"derecha")
expect(near,v.zAxis,"detrás")
expect(gate.Position,v.zAxis,"cerca")
wait(3)
assert(not subtitles:read(near,-v.zAxis))
for _,name in {"Reloj","Caja","Diario","Medalla","Reflection"} do
	subtitles:show(gate,name)
	assert(subtitles:read(near,-v.zAxis))
end
gate.Parent = nil
assert(not subtitles:read(near,-v.zAxis))
gate:Destroy()

mix:adjust("music",-25)
mix:adjust("effects",-50)
ambience:enter("Field",r.CFrame.identity)
score:focus(1.5)
assert(math.abs(mix.bed.Volume-0.71)<0.001)
mix:adjust("effects",-125)
score:focus(1)
assert(mix.bed.Volume==1)
ambience:approach(r.Vector3.new(0,4,-98),{},true)
wait(5)
assert(mix.bed.Volume==0 and mix.music.Volume==0.75 and mix.effects.Volume==0)
mix:isolate(true)
mix:reset()
assert(mix.effects.World.Volume==0 and mix.effects.Volume==1)
mix:isolate(false)
score:enter("Field")
assert(mix.effects.World.Volume==1 and mix.bed.Volume==1 and mix.music.Volume==1)
local footsteps=loadModule(place.StarterPlayer.StarterPlayerScripts.Common.animation.Footsteps)
local root=r.Instance.new("Part")
root.Parent=place.Workspace
for _,surface in {"wood","sand","water","grass","asphalt","glass","tile","fabric","rubber"} do
	footsteps.at(root,surface,0.3,6,50)
end
assert(#root:GetChildren()==16)
for _,s in root:GetChildren() do assert(s.SoundGroup==mix.effects.World,s.Name) end
root:Destroy()
print(count,"regiones y nueve superficies.", "Precarga, fundidos, regreso, diez pistas, subtítulos y controles verificados.")
