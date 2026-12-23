local Storage = game:GetService("ReplicatedStorage")
local Lighting = game:GetService("Lighting")
local Tween = game:GetService("TweenService")
local Debris = game:GetService("Debris")
local Sfx = require(Storage.Common.Sfx)
local C = require(Storage.Common.Theme).color
local rgb = Color3.fromRGB
local Score = require(script.Parent.Score)
local Ambience = {}

-- Hora, penumbra, horizonte y sonido que cruza por el marco.
local rooms = {
	Field = {13.4,rgb(129,135,165),rgb(162,212,255),"step.grass"},
	Hall = {17,rgb(91,61,71),C.peach,"mus.waltz"},
	Pool = {12,rgb(87,143,161),C.mint,"splash"},
	School = {15,rgb(139,120,104),C.butter,"shop.bell"},
	Park = {18.6,rgb(70,60,99),C.lavender,"door.open"},
	Gallery = {16,rgb(81,102,113),C.mint,"ui.buy"},
	Party = {19,rgb(132,87,128),C.pink,"mus.cradle"},
	Station = {3.28,rgb(68,65,91),C.inkSoft,"door.open"},
	Beach = {11,rgb(144,156,174),C.sky,"splash"},
	Bedroom = {6.7,rgb(130,107,146),C.lavender,"mus.musicbox"},
}

local function fade(sound,volume)
	Tween:Create(sound,TweenInfo.new(1.7),{Volume=volume}):Play()
end

function Ambience:enter(name)
	local room = rooms[name]
	Lighting.ClockTime,Lighting.Ambient,Lighting.FogColor = room[1],room[2],room[3]
	Lighting.OutdoorAmbient = room[2]:Lerp(C.moon,0.13)
	Lighting.Brightness = if name=="Field" then 2.45 else 1.1
	Lighting.ExposureCompensation = if name=="Pool" then 0.12 else -0.06
	Lighting.FogStart = if name=="Field" then 123 else 52
	Lighting.FogEnd = if name=="Field" then 364 elseif name=="Park" then 157 else 225
	self.name,self.nextHint = name,os.clock()+2.5
	Score.enter(name)
end

function Ambience:approach(pos,doors,unlocked)
	Score.quiet(self.name=="Field" and unlocked and pos.Z < -95)
	if Score.silent or os.clock()<self.nextHint then return end
	local best,dist = nil,20
	for _,part in doors do
		local d = (pos-part.Position).Magnitude
		if d<dist then best,dist = part,d end
	end
	if not best then return end
	self.nextHint = os.clock()+5.3
	local room = best:GetAttribute("Beyond")
	if best:GetAttribute("Stitch") then Sfx.at(best,"ui.page",{volume=0.44,min=12,max=36}) end
	local hint = rooms[room][4]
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
