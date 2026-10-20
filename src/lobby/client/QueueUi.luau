-- Interfaz de la cola del lobby: banner con la cuenta atrás y avisos breves de la puerta.
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Story = require(ReplicatedStorage.Shared.Story)
local Ui = require(ReplicatedStorage.Common.Ui)

local QueueUi = {}

local NOTICE_SECONDS = 4

local banner: TextLabel
local noticeLabel: TextLabel
local noticeToken = 0 -- evita que un aviso viejo oculte uno más nuevo

local function bannerText(state): string?
	if state.waiting then
		return Story.queueFull
	end
	if state.inQueue and state.secondsLeft then
		return string.format(Story.queueCountdown, state.secondsLeft, state.count, state.max)
	end
	return nil
end

local function onQueueState(state)
	if typeof(state) ~= "table" then
		return
	end
	local text = bannerText(state)
	banner.Visible = text ~= nil
	banner.Text = text or ""
end

local function onNotice(text)
	if type(text) ~= "string" then
		return
	end
	noticeToken += 1
	local token = noticeToken
	noticeLabel.Text = text
	noticeLabel.Visible = true
	task.delay(NOTICE_SECONDS, function()
		if noticeToken == token then
			noticeLabel.Visible = false
		end
	end)
end

function QueueUi.start()
	local gui = Ui.screen("Queue")

	banner = Ui.label({
		Size = UDim2.new(0.8, 0, 0, 44),
		Position = UDim2.new(0.5, 0, 1, -110),
		AnchorPoint = Vector2.new(0.5, 1),
		BackgroundTransparency = 0.35,
		BackgroundColor3 = Color3.fromRGB(20, 18, 14),
		TextColor3 = Color3.fromRGB(255, 240, 200),
		Visible = false,
	}, gui)
	Ui.new("UISizeConstraint", { MaxSize = Vector2.new(560, 44) }, banner)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 8) }, banner)

	noticeLabel = Ui.label({
		Size = UDim2.new(0.8, 0, 0, 36),
		Position = UDim2.new(0.5, 0, 0, 90),
		AnchorPoint = Vector2.new(0.5, 0),
		TextColor3 = Color3.fromRGB(255, 220, 220),
		TextStrokeTransparency = 0.4,
		Visible = false,
	}, gui)
	Ui.new("UISizeConstraint", { MaxSize = Vector2.new(640, 36) }, noticeLabel)

	Remotes.QueueState.OnClientEvent:Connect(onQueueState)
	Remotes.Notice.OnClientEvent:Connect(onNotice)
end

return QueueUi
