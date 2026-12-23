-- Las páginas del álbum son locales. El servidor solo envía conexiones recorridas.
local Storage = game:GetService("ReplicatedStorage")
local Ui = require(Storage.Common.Ui)
local Theme = require(Storage.Common.Theme)
local Copy = require(Storage.Shared.Story.Dream)
local C = Theme.color
local Mix = require(script.Parent.Mix)
local Hints = require(script.Parent.SoundHints)
local Pages = {}

local function piece(parent,x,y,w,h,color,z)
	return Ui.new("Frame",{
		AnchorPoint=Vector2.new(0.5,0.5),Position=UDim2.fromScale(x,y),Size=UDim2.fromScale(w,h),
		BackgroundColor3=color,BorderSizePixel=0,ZIndex=z or 1,
	},parent)
end

-- Es la habitación de esta partida, incluidos el número de camas y los rastros.
function Pages.photo(parent,album,fromBed)
	local height = if fromBed then 256 else 181
	local picture = Ui.card({Name="Photo",Size=UDim2.new(1,0,0,height),LayoutOrder=2},parent)
	local paper = piece(picture,0.5,0.5,0.958,0.89,C.lavender)
	paper.ClipsDescendants = true
	local world = workspace:FindFirstChild("Dream")
	local room = world and world:FindFirstChild("Bedroom")
	if room and (fromBed or album.flags.HallCorner or album.flags.PoolCorner) then
		local viewport = Ui.new("ViewportFrame",{
			Size=UDim2.fromScale(1,1),BackgroundTransparency=1,
			Ambient=C.paperDim,LightColor=C.butter,LightDirection=Vector3.new(0.4,-1,-0.4),
		},paper)
		local pose = room:GetAttribute(if fromBed then "Memory" else "Photo")
		local camera = Ui.new("Camera",{FieldOfView=if fromBed then 70 else 50,CFrame=pose},viewport)
		viewport.CurrentCamera = camera
		local copy = room:Clone()
		local outside = copy:FindFirstChild("Lookout")
		if outside then outside:Destroy() end
		copy.Parent = viewport
	end
	if fromBed then return end
	if album.found.Foto then
		for i=1,3 do
			local x = 0.5+(i-2)*0.16
			local color = if i==2 then C.paper else C.ink
			local head = piece(paper,x,if i==2 then 0.72 else 0.58,0.11,0.32,color,2)
			Ui.new("UICorner",{CornerRadius=UDim.new(0.5,0)},head)
			head.BackgroundTransparency = if i==2 then 0.61 else 0.13
			piece(paper,x,if i==2 then 0.99 else 0.92,0.153,0.4,C.plum,2)
		end
	end
	for i=1,14 do
		local cut = 0.49+0.044*math.sin(2.2*i)
		local y = (i-0.5)/14
		if not album.flags.HallCorner then piece(paper,cut/2,y,cut,0.081,C.paperDim,3) end
		if not album.flags.PoolCorner then piece(paper,(1+cut)/2,y,1-cut,0.081,C.paperDim,3) end
		piece(paper,cut,y,0.008,0.076,C.paper,4).BackgroundTransparency = 0.33
	end
	if not album.flags.HallCorner and not album.flags.PoolCorner then
		piece(paper,0.5,0.65,0.42,0.051,C.inkSoft,5)
		piece(paper,0.301,0.55,0.022,0.55,C.inkSoft,5)
		piece(paper,0.698,0.66,0.022,0.31,C.inkSoft,5)
		piece(paper,0.52,0.53,0.331,0.15,C.lavender,5)
		piece(paper,0.374,0.43,0.086,0.11,C.paper,6).Rotation = -8
	end
end

-- Dos columnas con el Campo centrado en la cabecera. Los tramos ortogonales
-- no cambian de ángulo ni se desalinean al girar un teléfono.
function Pages.chart(parent,album,current)
	local chart = Ui.new("Frame",{
		Name="Chart",BackgroundTransparency=1,Size=UDim2.new(1,0,0,311),LayoutOrder=1,
	},parent)
	local function coords(id)
		local pos = album.positions[id]
		return 0.25+(pos[1]-1)*0.5,0.09+pos[2]*0.202
	end
	for _,pair in album.links do
		local x,y = coords(pair[1])
		local u,v = coords(pair[2])
		if y~=v then piece(chart,u,(y+v)/2,0.008,v-y,C.inkSoft) end
		if x~=u then piece(chart,(x+u)/2,y,math.abs(x-u),0.011,C.inkSoft) end
	end
	for id in album.positions do
		local x,y = coords(id)
		local node = Ui.card({
			Position=UDim2.fromScale(x,y),AnchorPoint=Vector2.new(0.5,0.5),
			Size=UDim2.fromScale(0.425,0.142),ZIndex=2,
			BackgroundColor3=if id==current then C.butter elseif id=="Field" then C.mint else C.paper,
		},chart)
		local found = Copy.discovered(id,album)
		if found then
			local dot = Ui.icon("dot",13,C.plum,node)
			dot.Position = UDim2.new(0,12,0.5,0)
			dot.ZIndex = 3
		end
		local inset = if found then 21 else 7
		local name = Ui.label({
			Size=UDim2.new(1,-inset-7,1,-6),Position=UDim2.fromOffset(inset,3),TextWrapped=true,
			Text=Copy.places[id],FontFace=Theme.font.bodyBold,ZIndex=3,
		},node)
		Ui.new("UITextSizeConstraint",{MaxTextSize=18},name)
	end
end

function Pages.audio(body)
	local text = Copy.album
	local refresh = {}
	for i,key in {"music","air","effects"} do
		local row = Ui.card({
			Name="Volume_"..key,LayoutOrder=i,Size=UDim2.new(1,0,0,88),BackgroundColor3=C.paper,
		},body)
		local label = Ui.label({
			Name="Level",Size=UDim2.new(1,-20,0,23),Position=UDim2.fromOffset(10,6),
			FontFace=Theme.font.bodyBold,
		},row)
		local bars = Ui.new("Frame",{
			Size=UDim2.new(0.46,0,0,15),Position=UDim2.new(0.27,0,0,48),BackgroundTransparency=1,
		},row)
		local steps = {}
		for j=1,4 do
			local p = piece(bars,(j-0.5)/4,0.5,0.224,1,C.paperDim)
			Ui.new("UICorner",{CornerRadius=UDim.new(0,4)},p)
			steps[j] = p
		end
		local function adjust(amount)
			Mix.adjust(key,amount)
			refresh[i]()
		end
		local lower = Ui.button(text.lower,{
			Name=key.."_down",Position=UDim2.fromOffset(9,34),Size=UDim2.new(0.25,-8,0,44),BackgroundColor3=C.sky,
		},row,function() adjust(-25) end)
		local raise = Ui.button(text.raise,{
			Name=key.."_up",Position=UDim2.new(0.75,-1,0,34),Size=UDim2.new(0.25,-8,0,44),BackgroundColor3=C.mint,
		},row,function() adjust(25) end)
		lower.NextSelectionRight,raise.NextSelectionLeft = raise,lower
		refresh[i] = function()
			local level = Mix.level(key)
			label.Text = text[key].."   "..level.." %"
			for j,p in steps do p.BackgroundColor3 = if 25*j<=level then C.rose else C.paperDim end
			lower.BackgroundColor3 = if level==0 then C.paperDim else C.sky
			raise.BackgroundColor3 = if level==100 then C.paperDim else C.mint
		end
		refresh[i]()
	end
	local toggle
	local function switch()
		Hints.enabled = not Hints.enabled
		Hints.clear()
		toggle.Text = if Hints.enabled then text.disable else text.enable
	end
	local row = Ui.row(body,{
		title=text.visual,desc=text.direction,height=81,order=4,
		button={
			name="ToggleHints",text=if Hints.enabled then text.disable else text.enable,
			color=C.sky,onClick=switch,
		},
	})
	toggle = row.ToggleHints
	Ui.row(body,{
		title=text.mix,desc=text.personal,height=75,order=5,
		button={name="ResetSound",text=text.reset,color=C.butter,onClick=function()
			Mix.reset()
			for _,draw in refresh do draw() end
		end},
	})
end

return Pages
