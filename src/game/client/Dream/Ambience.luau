local Storage = game:GetService("ReplicatedStorage")
local Lighting = game:GetService("Lighting")
local Tween = game:GetService("TweenService")
local Debris = game:GetService("Debris")
local Sfx = require(Storage.Common.Sfx)
local C = require(Storage.Common.Theme).color
local rgb = Color3.fromRGB
local Score = require(script.Parent.Score)
local Hints = require(script.Parent.SoundHints)
local Ambience = {}

-- Hora, penumbra y horizonte.
local rooms = {
	Field = {13.4,rgb(129,135,165),rgb(162,212,255)},
	Hall = {17,rgb(91,61,71),C.peach},
	Pool = {12,rgb(87,143,161),C.mint},
	School = {15,rgb(139,120,104),C.butter},
	Park = {18.6,rgb(70,60,99),C.lavender},
	Gallery = {16,rgb(81,102,113),C.mint},
	Party = {19,rgb(132,87,128),C.pink},
	Station = {3.28,rgb(68,65,91),C.inkSoft},
	Beach = {11,rgb(144,156,174),C.sky},
	Bedroom = {6.7,rgb(130,107,146),C.lavender},
}

-- El indicio pertenece al otro lado del marco, también al recorrerlo al revés.
-- Sonido, volumen, velocidad y, para la música, inicio del fragmento en segundos.
local cues = {
	Field   = {"step.grass",0.25,0.52},
	Hall    = {"mus.waltz",0.45,0.91,0},
	Pool    = {"splash",0.32,0.91},
	School  = {"shop.bell",0.15,0.79},
	Park    = {"door.open",0.33,1.32},
	Gallery = {"beacon",0.13,0.58},
	Party   = {"mus.cradle",0.44,0.94,2.1},
	Station = {"static",0.096,0.45},
	Beach   = {"splash",0.28,0.45},
	Bedroom = {"mus.musicbox",0.36,0.97,0},
}

local function hint(part,room)
	local cue = cues[room]
	Hints.show(part,room)
	local options = {volume=cue[2],speed=cue[3],min=17,max=58,looped=false}
	Score.focus(if cue[4] then 2.4 else 1.43)
	if part:GetAttribute("Stitch") then Sfx.at(part,"ui.page",{volume=0.069,speed=0.8,min=12,max=42}) end
	if cue[4] then
		-- La nana tarda dos segundos en arrancar. Adelanta solo el anticipo.
		local sound = Sfx.make(cue[1],part,options)
		local start = sound.PlaybackRegion.Min+cue[4]
		sound.PlaybackRegion = NumberRange.new(start,start+3.25*cue[3])
		sound.LoopRegion = sound.PlaybackRegion
		sound.Volume = 0
		sound:Play()
		Tween:Create(sound,TweenInfo.new(0.16),{Volume=cue[2]}):Play()
		task.delay(2.07,function()
			if sound.Parent then Tween:Create(sound,TweenInfo.new(1),{Volume=0}):Play() end
		end)
		Debris:AddItem(sound,3.6)
		return
	end
	Sfx.at(part,cue[1],options)
	if room=="School" or room=="Field" then
		task.delay(0.39,function()
			if part.Parent then Sfx.at(part,cue[1],options) end
		end)
	end
end

function Ambience:enter(name,pose)
	local room = rooms[name]
	Lighting.ClockTime,Lighting.Ambient,Lighting.FogColor = room[1],room[2],room[3]
	Lighting.OutdoorAmbient = room[2]:Lerp(C.moon,0.13)
	Lighting.Brightness = if name=="Field" then 2.45 else 1.1
	Lighting.ExposureCompensation = if name=="Pool" then 0.12 else -0.06
	Lighting.FogStart = if name=="Field" then 123 else 52
	Lighting.FogEnd = if name=="Field" then 364 elseif name=="Park" then 157 else 225
	self.name,self.heard = name,{}
	self.arrival = pose and pose.Position
	self.ready = os.clock()+0.52
	Score.enter(name)
end

function Ambience:approach(pos,doors,unlocked)
	Score.quiet(self.name=="Field" and unlocked and pos.Z < -95)
	if Score.silent or os.clock()<self.ready then return end
	local best,room,dist = nil,nil,21
	for _,part in doors do
		local destination = part:GetAttribute("Beyond")
		if not part.Parent or not cues[destination] then continue end
		-- Ignora la puerta por la que acabamos de salir aunque llegue tarde
		-- por streaming. Alejarse y volver sí permite escucharla otra vez.
		if self.heard[destination]==nil then
			Score.prepare(destination)
			self.heard[destination] = self.arrival~=nil and (part.Position-self.arrival).Magnitude<12
		end
		local d = (pos-part.Position).Magnitude
		if d>28 then
			self.heard[destination] = false
		elseif d<dist and not self.heard[destination] then
			best,room,dist = part,destination,d
		end
	end
	if best then
		self.heard[room] = true
		hint(best,room)
	end
end

return Ambience
