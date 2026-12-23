local Storage = game:GetService("ReplicatedStorage")
local Lighting = game:GetService("Lighting")
local Tween = game:GetService("TweenService")
local Debris = game:GetService("Debris")
local Sfx = require(Storage.Common.Sfx)
local C = require(Storage.Common.Theme).color
local rgb = Color3.fromRGB
local Ambience = {}

-- Hora, penumbra, horizonte, ambiente, música y sonido que cruza por el marco.
local rooms = {
	Field = {13.4,rgb(129,135,165),rgb(162,212,255),"amb.wind","mus.campo","step.grass"},
	Hall = {17,rgb(91,61,71),C.peach,"amb.hum","mus.waltz","mus.waltz"},
	Pool = {12,rgb(87,143,161),C.mint,"amb.hum",nil,"splash"},
	School = {15,rgb(139,120,104),C.butter,"amb.day",nil,"shop.bell"},
	Park = {18.6,rgb(70,60,99),C.lavender,"amb.night","mus.nocturne","door.open"},
	Gallery = {16,rgb(81,102,113),C.mint,"amb.hum","mus.gnossienne","ui.buy"},
	Party = {19,rgb(132,87,128),C.pink,"amb.drone","mus.cradle","mus.cradle"},
	Station = {3.28,rgb(68,65,91),C.inkSoft,"amb.drone",nil,"door.open"},
	Beach = {11,rgb(144,156,174),C.sky,"amb.wind","mus.nocturne","splash"},
	Bedroom = {6.7,rgb(130,107,146),C.lavender,"amb.day","mus.musicbox","mus.musicbox"},
}

local function fade(sound,volume)
	Tween:Create(sound,TweenInfo.new(1.7),{Volume=volume}):Play()
end

function Ambience:quiet(on)
	if on==self.silent then return end
	self.silent = on
	if self.music then fade(self.music,if on then 0 else 0.18) end
	if self.air then fade(self.air,if on then 0 else 0.16) end
end

function Ambience:enter(name)
	local room = rooms[name]
	Lighting.ClockTime,Lighting.Ambient,Lighting.FogColor = room[1],room[2],room[3]
	Lighting.OutdoorAmbient = room[2]:Lerp(C.moon,0.13)
	Lighting.Brightness = if name=="Field" then 2.45 else 1.1
	Lighting.ExposureCompensation = if name=="Pool" then 0.12 else -0.06
	Lighting.FogStart = if name=="Field" then 123 else 52
	Lighting.FogEnd = if name=="Field" then 364 elseif name=="Park" then 157 else 225
	if self.name==name then
		self:quiet(false)
		return
	end
	self.name,self.silent,self.nextHint = name,false,os.clock()+2.5
	for _,sound in {self.music,self.air} do
		fade(sound,0)
		Debris:AddItem(sound,1.9)
	end
	self.air = Sfx.loop(room[4],nil,{volume=0})
	self.music = if room[5] then Sfx.loop(room[5],nil,{volume=0}) else nil
	fade(self.air,0.16)
	if self.music then fade(self.music,0.18) end
end

function Ambience:approach(pos,doors,unlocked)
	self:quiet(self.name=="Field" and unlocked and pos.Z < -95)
	if self.silent or os.clock()<self.nextHint then return end
	local best,dist = nil,20
	for _,part in doors do
		local d = (pos-part.Position).Magnitude
		if d<dist then best,dist = part,d end
	end
	if not best then return end
	self.nextHint = os.clock()+5.3
	local room = best:GetAttribute("Beyond")
	if best:GetAttribute("Stitch") then Sfx.at(best,"ui.page",{volume=0.44,min=12,max=36}) end
	local hint = rooms[room][6]
	local options = {volume=0.36,min=10,max=35,speed=if room=="Beach" then 0.57 else 0.88}
	if hint:sub(1,4)=="mus." then
		local sound = Sfx.make(hint,best,options)
		sound:Play()
		Debris:AddItem(sound,3.9)
		task.delay(2,function() if sound.Parent then fade(sound,0) end end)
	else
		Sfx.at(best,hint,options)
		if room=="School" then
			task.delay(0.39,function() if best.Parent then Sfx.at(best,hint,options) end end)
		end
	end
end

return Ambience
