local Storage = game:GetService("ReplicatedStorage")
local Input = game:GetService("UserInputService")
local Ui = require(Storage.Common.Ui)
local C = require(Storage.Common.Theme).color
local Config = require(Storage.Shared.Config)
local Events = require(Storage.Shared.DreamRemotes)
local Story = require(Storage.Shared.Story.Dream)
local Copy = Story.album
local Pages = require(script.Parent.Pages)
local Album = {}
Album.__index = Album

local tabs = {
	{ id="photo",label=Copy.photo }, { id="chart",label=Copy.chart }, { id="items",label=Copy.items },
	{ id="audio",label=Copy.audio },
}

local fullTabs = table.clone(tabs)
table.insert(fullTabs,#fullTabs,{ id="memory",label=Copy.memoryTab })

local function caption(data,room)
	local flags = data.flags
	if not flags.HallCorner and not flags.PoolCorner then return Copy.empty end
	if not flags.HallCorner or not flags.PoolCorner then return Copy.half end
	if data.count==8 then return Copy.copy end
	if data.count==7 and not data.found.Llave and room~="Bedroom" then return Story.lines.Under end
	if room=="Bedroom" then return Copy.home end
	if data.found.Foto then return Copy.copy end
	return Copy.whole
end

local function clear(body)
	for _,child in body:GetChildren() do
		if child:IsA("GuiObject") then child:Destroy() end
	end
end

function Album:draw()
	local data,body = self.data,self.body
	local counter = string.format(Copy.counter,data.count :: number)
	Ui.keepSelection(self.panel,function()
		clear(body)
		Ui.tabs(body,self.panel,if data.flags.Memory then fullTabs else tabs,self.tab,function(id)
			self.tab = id
			body.CanvasPosition = Vector2.zero
			self:draw()
		end)
		if self.tab=="photo" then
			local open = data.flags.PoolCorner and data.flags.HallCorner and self.room~="Bedroom"
			if open then
				Ui.button(Copy.door,{
					Name="Enter",Size=UDim2.new(1,0,0,42),LayoutOrder=1,
					BackgroundColor3=C.mint,SelectionOrder=-1,
				},body,function()
					self.panel.Visible = false
					Events.Intent:FireServer("Photo")
				end)
			end
			Pages.photo(body,data)
			Ui.row(body,{ title=counter, desc=caption(data,self.room), height=85, order=3 })
		elseif self.tab=="audio" then
			Pages.audio(body)
		elseif self.tab=="memory" then
			Pages.photo(body,data,true)
			Ui.row(body,{title=Copy.memory,desc=Story.lines.Memory,height=80,order=3})
		elseif self.tab=="chart" then
			Pages.chart(body,data,self.room)
			Ui.row(body,{title=Copy.chart,desc=Copy.discovered,height=83,order=2})
		else
			local pending = false
			for i,item in Config.LOST_ITEMS do
				local has,returned = data.found[item.id],data.delivered[item.id]
				if has and not returned then pending = true end
				Ui.row(body,{
					title=if has then item.name else Copy.unknown,
					desc=if returned then Copy.returned elseif has then Copy.held else Copy.missing,
					dim=not has,order=i+1,height=61,
				})
			end
			Ui.row(body,{title=counter,desc=if pending then Copy.pending else nil,height=65,order=1})
		end
		if self.tab~="audio" and (self.tab=="photo" or data.count<8) then
			Ui.row(body,{
				title=Story.places[self.room],order=if self.tab=="photo" then 4 else 20,height=90,
				desc=Story.hint(self.room,data),
			})
		end
	end)
end

function Album:setRoom(room)
	self.room = room
	self.panel.Visible = false
end

function Album:setData(data)
	self.data = data
	local flags = data.flags
	self.button.BackgroundColor3 = if flags.HallCorner and flags.PoolCorner and not data.found.Foto then C.butter else C.paper
	if self.panel.Visible then self:draw() end
end

function Album:hide(busy)
	self.hud.Visible = not busy
	if busy then self.panel.Visible = false end
end

function Album.new(gui)
	local self = setmetatable({tab="photo",room="Field"},Album)
	self.hud = Ui.new("Frame",{
		Size=UDim2.fromOffset(114,40),Position=UDim2.new(1,-16,0,13),
		AnchorPoint=Vector2.new(1,0),BackgroundTransparency=1,
	},gui)
	Ui.fit(self.hud)
	local function toggle()
		if not self.data or not self.hud.Visible then return end
		if self.panel.Visible then
			self.panel.Visible = false
		elseif not Ui.isModalOpen() then
			self.tab = "photo"
			self.body.CanvasPosition = Vector2.zero
			self:draw()
			self.panel.Visible = true
		end
	end
	self.button = Ui.button(Copy.name,{
		Size=UDim2.fromScale(1,1),BackgroundColor3=C.paper,Selectable=false,
	},self.hud,toggle)
	Ui.hint(self.button,Enum.KeyCode.C,Enum.KeyCode.DPadUp)
	self.panel,self.body = Ui.panel(gui,Copy.title,Vector2.new(512,558))
	Ui.new("UIListLayout",{Padding=UDim.new(0,9),SortOrder=Enum.SortOrder.LayoutOrder},self.body)
	self.panel:GetPropertyChangedSignal("Visible"):Connect(function()
		if not self.panel.Visible then clear(self.body) end
	end)
	Input.InputBegan:Connect(function(key,processed)
		if processed or Input:GetFocusedTextBox() then return end
		if key.KeyCode==Enum.KeyCode.C or (key.KeyCode==Enum.KeyCode.DPadUp and not self.panel.Visible) then toggle() end
	end)
	return self
end

return Album
