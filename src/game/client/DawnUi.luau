-- Pantalla de amanecer (docs/diseno-loop.md, sección 4): «NOCHE N» grande sobre un cielo de
-- amanecer, el bono por sobrevivir, la racha, las cosas de Sol y el récord. Dura
-- Config.DAWN_SUMMARY s y se salta con el botón (A / Enter / B con mando y teclado).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local Theme = require(ReplicatedStorage.Common.Theme)
local Ui = require(ReplicatedStorage.Common.Ui)
local Sfx = require(ReplicatedStorage.Common.Sfx)

local DawnUi = {}

local C = Theme.color
local T = Lines.dawn

function DawnUi.start()
	local gui = Ui.screen("DawnUi", true)
	gui.DisplayOrder = 120
	local bg = Ui.new("CanvasGroup", {
		Size = UDim2.fromScale(1, 1),
		BackgroundColor3 = Color3.new(1, 1, 1),
		BorderSizePixel = 0,
		GroupTransparency = 1,
		Visible = false,
	}, gui)
	Ui.new("UIGradient", {
		Rotation = 90,
		Color = ColorSequence.new({
			ColorSequenceKeypoint.new(0, Color3.fromRGB(206, 196, 240)),
			ColorSequenceKeypoint.new(0.55, Color3.fromRGB(255, 196, 218)),
			ColorSequenceKeypoint.new(1, Color3.fromRGB(255, 222, 186)),
		}),
	}, bg)
	-- El sol que sale, detrás del título
	local sun = Ui.new("Frame", { Size = UDim2.fromOffset(220, 220), Position = UDim2.fromScale(0.5, 0.42), AnchorPoint = Vector2.new(0.5, 0.5), BackgroundColor3 = C.butter, BackgroundTransparency = 0.25 }, bg)
	Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, sun)
	local content = Ui.new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1 }, bg)
	local title = Ui.label({
		Size = UDim2.new(0.8, 0, 0, 90),
		Position = UDim2.fromScale(0.5, 0.26),
		AnchorPoint = Vector2.new(0.5, 0.5),
		FontFace = Theme.font.title,
		TextColor3 = C.ink,
	}, content)
	Ui.new("UITextSizeConstraint", { MaxTextSize = 86 }, title)
	Ui.fit(title)
	local card = Ui.card({ Size = UDim2.new(0, 460, 0, 0), AutomaticSize = Enum.AutomaticSize.Y, Position = UDim2.fromScale(0.5, 0.42), AnchorPoint = Vector2.new(0.5, 0) }, content)
	local body = Ui.label({
		Size = UDim2.new(1, -32, 0, 0),
		AutomaticSize = Enum.AutomaticSize.Y,
		Position = UDim2.fromOffset(16, 0),
		TextScaled = false,
		TextSize = Theme.text.big,
		TextWrapped = true,
		LineHeight = 1.15,
		FontFace = Theme.font.bodyBold,
	}, card)
	Ui.new("UIPadding", { PaddingTop = UDim.new(0, 14), PaddingBottom = UDim.new(0, 14) }, body)
	Ui.fit(card)

	local token = 0
	local function hide()
		token += 1
		local out = TweenService:Create(bg, TweenInfo.new(0.6), { GroupTransparency = 1 })
		out.Completed:Connect(function()
			if bg.GroupTransparency > 0.99 then
				bg.Visible = false
			end
		end)
		out:Play()
	end
	local skip = Ui.button(T.skip, {
		Name = "Skip",
		Size = UDim2.fromOffset(170, 46),
		Position = UDim2.new(0.5, 0, 0.88, 0),
		AnchorPoint = Vector2.new(0.5, 0),
		BackgroundColor3 = C.rose,
		Modal = true,
	}, content, hide)
	Ui.hint(skip, Enum.KeyCode.Return, Enum.KeyCode.ButtonA)
	Ui.fit(skip)
	Ui.modal(bg, { silent = true, onBack = hide })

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
		bg.GroupTransparency = 1
		sun.Position = UDim2.fromScale(0.5, 0.6)
		TweenService:Create(bg, TweenInfo.new(0.8), { GroupTransparency = 0 }):Play()
		TweenService:Create(sun, TweenInfo.new(2.5, Enum.EasingStyle.Sine), { Position = UDim2.fromScale(0.5, 0.3) }):Play()
		Sfx.play("ui.dawn", { volume = 0.7 })
		if data.newBest then
			task.delay(0.9, Sfx.play, "ui.record", { volume = 0.7 })
		end
		task.delay(Config.DAWN_SUMMARY, function()
			if token == mine then
				hide()
			end
		end)
	end)
end

return DawnUi
