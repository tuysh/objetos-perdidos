-- Pantalla de amanecer (docs/diseno-loop.md, sección 4): «NOCHE N» grande, bono por sobrevivir,
-- racha, objetos de Sol y récord. Dura Config.DAWN_SUMMARY s y se puede saltar.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local Ui = require(ReplicatedStorage.Common.Ui)

local DawnUi = {}

local T = Lines.dawn

function DawnUi.start()
	local gui = Ui.screen("DawnUi", true)
	gui.DisplayOrder = 120
	local bg = Ui.new("Frame", {
		Size = UDim2.fromScale(1, 1),
		BackgroundColor3 = Color3.new(1, 1, 1),
		BackgroundTransparency = 1,
		BorderSizePixel = 0,
		Visible = false,
	}, gui)
	Ui.new("UIGradient", { Color = ColorSequence.new(Color3.fromRGB(255, 214, 230), Color3.fromRGB(255, 240, 210)), Rotation = 90 }, bg)
	local title = Ui.label({
		Size = UDim2.fromScale(0.8, 0.18),
		Position = UDim2.fromScale(0.5, 0.25),
		AnchorPoint = Vector2.new(0.5, 0.5),
		Font = Enum.Font.FredokaOne,
		TextColor3 = Color3.fromRGB(120, 60, 100),
	}, bg)
	local body = Ui.label({
		Size = UDim2.fromScale(0.6, 0.36),
		Position = UDim2.fromScale(0.5, 0.58),
		AnchorPoint = Vector2.new(0.5, 0.5),
		TextScaled = false,
		TextSize = 22,
		TextYAlignment = Enum.TextYAlignment.Top,
		Font = Enum.Font.GothamMedium,
		TextColor3 = Color3.fromRGB(90, 60, 80),
	}, bg)
	local token = 0
	local function hide()
		token += 1
		TweenService:Create(bg, TweenInfo.new(0.6), { BackgroundTransparency = 1 }):Play()
		for _, l in { title, body } do
			TweenService:Create(l, TweenInfo.new(0.6), { TextTransparency = 1 }):Play()
		end
		task.delay(0.65, function()
			bg.Visible = false
		end)
	end
	local skip = Ui.button(T.skip, {
		Size = UDim2.fromOffset(140, 44),
		Position = UDim2.new(0.5, -70, 0.88, 0),
		BackgroundColor3 = Color3.fromRGB(214, 96, 140),
	}, bg, hide)
	skip.Font = Enum.Font.FredokaOne

	Remotes.Dawn.OnClientEvent:Connect(function(data)
		if type(data) ~= "table" or type(data.night) ~= "number" then
			return
		end
		token += 1
		local mine = token
		title.Text = string.format(T.title, data.night)
		local lines = {}
		if data.died then
			table.insert(lines, T.died)
		else
			table.insert(lines, string.format(T.bonus, Ui.money(tonumber(data.bonus) or 0)))
			if data.outside then
				table.insert(lines, T.outside)
			end
		end
		if type(data.conditions) == "table" and #data.conditions > 0 then
			local names = {}
			for _, id in data.conditions do
				table.insert(names, tostring(id))
			end
			table.insert(lines, string.format(T.conditions, table.concat(names, " + ")))
		end
		table.insert(lines, string.format(T.streak, tonumber(data.streak) or 0))
		table.insert(lines, string.format(T.objects, tonumber(data.delivered) or 0, tonumber(data.total) or 8))
		if data.newBest then
			table.insert(lines, T.newRecord)
		else
			table.insert(lines, string.format(T.record, tonumber(data.record) or 0))
		end
		if data.crackHealed then
			table.insert(lines, T.crackHealed)
		end
		if data.grietaHealed then
			table.insert(lines, T.grietaHealed)
		end
		body.Text = table.concat(lines, "\n")
		bg.Visible = true
		bg.BackgroundTransparency = 1
		title.TextTransparency, body.TextTransparency = 1, 1
		TweenService:Create(bg, TweenInfo.new(0.8), { BackgroundTransparency = 0.05 }):Play()
		TweenService:Create(title, TweenInfo.new(0.8, Enum.EasingStyle.Back), { TextTransparency = 0 }):Play()
		task.delay(0.6, function()
			TweenService:Create(body, TweenInfo.new(0.8), { TextTransparency = 0 }):Play()
		end)
		task.delay(Config.DAWN_SUMMARY, function()
			if token == mine then
				hide()
			end
		end)
	end)
end

return DawnUi
