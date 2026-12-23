local Storage = game:GetService("ReplicatedStorage")
local Ui = require(Storage.Common.Ui)
local Sfx = require(Storage.Common.Sfx)
local Theme = require(Storage.Common.Theme)
local Config = require(Storage.Shared.Config)
local Story = require(Storage.Shared.Story.Dream)
local WorldCopy = require(Storage.Shared.Story.WorldCopy)
local Score = require(script.Parent.Score)
local Hints = require(script.Parent.SoundHints)
local C = Theme.color
local Captions = {}
Captions.__index = Captions

local sounds = {
	Eco="voice.eco", Note="ui.page", Under="heartbeat", Given="ui.deliver", Pillow="ui.deliver", Lock="hammer",
	Lift="door.open", Board="splash", Together="ui.fragment", Window="whisper",
	Skip="switch", Swing="door.open", Chair="ui.tick", Reflection="glitch",
	Shadow="switch", Beacon="splash", Fell="teleport", Memory="ui.page", Path="door.open",
}

-- Los avisos musicales tienen cola larga. El chasquido del reflejo es muy
-- breve, pero suena mucho más fuerte que las demás grabaciones.
local levels = {
	["glitch"]=0.069, ["voice.eco"]=0.29, ["door.open"]=0.32, ["heartbeat"]=0.41,
	["ui.page"]=0.105, ["switch"]=0.15, ["ui.deliver"]=0.19, ["ui.lost"]=0.20, ["ui.fragment"]=0.18, ["whisper"]=0.18,
}
local cooldown = {
	["door.open"]=1.9, ["whisper"]=5, ["heartbeat"]=2, ["ui.fragment"]=6.64, ["ui.lost"]=3,
}

function Captions.new()
	local gui = Ui.screen("DreamWords")
	gui.DisplayOrder = 57
	local self = setmetatable({serial=0,nextSound={}},Captions)
	self.card = Ui.card({
		Size=UDim2.new(0.66,0,0,72),Position=UDim2.fromScale(0.5,0.148),
		AnchorPoint=Vector2.new(0.5,0),Visible=false,
	},gui)
	Ui.new("UISizeConstraint",{MaxSize=Vector2.new(540,72)},self.card)
	self.label = Ui.label({
		Size=UDim2.new(1,-30,1,-12),Position=UDim2.fromOffset(15,6),TextWrapped=true,
		FontFace=Theme.font.hand,
	},self.card)
	Ui.new("UITextSizeConstraint",{MaxTextSize=23},self.label)

	self.cue = Ui.label({
		Name="SoundHint",Position=UDim2.new(0.5,0,0.148,-5),AnchorPoint=Vector2.new(0.5,1),
		Size=UDim2.fromScale(0.49,0.12),TextWrapped=true,Visible=false,BackgroundColor3=C.night,
		BackgroundTransparency=0.12,TextColor3=C.paper,FontFace=Theme.font.bodyBold,
	},gui)
	Ui.new("UICorner",{CornerRadius=UDim.new(0,6)},self.cue)
	Ui.new("UISizeConstraint",{MaxSize=Vector2.new(356,30)},self.cue)
	Ui.new("UITextSizeConstraint",{MaxTextSize=17},self.cue)

	local dial = Ui.card({
		Name="Compass",Size=UDim2.fromOffset(55,55),Position=UDim2.new(0.5,0,1,-29),
		Visible=false,AnchorPoint=Vector2.new(0.5,1),BackgroundColor3=C.paperDim,
	},gui)
	dial.UICorner.CornerRadius = UDim.new(0.5,0)
	Ui.fit(dial)
	self.needle = Ui.icon("arrow",31,C.rose,dial)
	self.needle.Position = UDim2.fromScale(0.5,0.5)
	self.dial = dial
	return self
end

function Captions:bearing(pos,home)
	local available = pos~=nil and not Ui.isModalOpen()
	local cue = if available and Hints.enabled then Hints.read(pos,workspace.CurrentCamera.CFrame.LookVector) else nil
	self.cue.Visible = cue~=nil
	if cue then self.cue.Text = cue end
	self.dial.Visible = home~=nil and available
	if not self.dial.Visible then return end
	local offset = home-pos
	local front = workspace.CurrentCamera.CFrame.LookVector
	self.needle.Rotation = math.deg(math.atan2(offset.X,-offset.Z)-math.atan2(front.X,-front.Z))
end

function Captions:clear()
	Hints.clear()
	self.cue.Visible = false
	self.serial += 1
	self.card.Visible = false
end

function Captions:show(text,title)
	self.serial += 1
	local serial = self.serial
	self.label.FontFace = if title then Theme.font.type else Theme.font.hand
	self.label.Text = text
	self.card.Visible = true
	self.card.Size = if title then UDim2.new(0.54,0,0,44) else UDim2.new(0.76,0,0,72)
	task.delay(if title then 2.1 else 4.62,function()
		if self.serial==serial then self.card.Visible = false end
	end)
end

function Captions:line(id,quiet,model)
	local item = Config.getLostItem(id)
	local text = Story.lines[id]
	if id:match("^Door") then
		local lines = WorldCopy.hallFakeDoors
		text = lines[1+tonumber(id:sub(5))%#lines]
	elseif id:match("^Rest") then
		text = Story.lines.Rest
	elseif item and not text then
		text = item.name..". "..item.desc
	end
	if not text then return end
	self:show(text,false)
	if quiet or Score.silent then return end
	local sound = sounds[id] or (if item then "ui.lost" else "ui.page")
	if id:match("^Door") then sound = "switch" end
	local now = os.clock()
	if now<(self.nextSound[sound] or 0) then return end
	self.nextSound[sound] = now+(cooldown[sound] or 0.73)
	if id=="Lock" and model and model:FindFirstChild("Drawer") then
		Score.focus(0.8)
		Sfx.at(model.Drawer,"hammer",{min=70,max=210,volume=0.52,speed=0.66})
		return
	end
	if id=="Under" or id=="Window" then Score.focus(2.4) end
	Sfx.play(sound,{volume=levels[sound] or 0.23,looped=false})
end

return Captions
