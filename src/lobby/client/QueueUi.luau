-- Interfaz de la cola del lobby: tarjeta con la cuenta atrás del cuarto y avisos breves de la
-- puerta. También pone la música del lobby y la pantalla que se ve durante el viaje al juego (en
-- vez de la de Roblox: TeleportService:SetTeleportGui).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TeleportService = game:GetService("TeleportService")

local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Story = require(ReplicatedStorage.Shared.Story)
local Theme = require(ReplicatedStorage.Common.Theme)
local Ui = require(ReplicatedStorage.Common.Ui)
local Sfx = require(ReplicatedStorage.Common.Sfx)

local QueueUi = {}

local C = Theme.color
local NOTICE_SECONDS = 4

local banner: Frame
local bannerText: TextLabel
local noticeCard: Frame
local noticeLabel: TextLabel
local noticeToken = 0 -- evita que un aviso viejo oculte uno más nuevo
local lastSeconds = -1

local function bannerFor(state): string?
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
	local text = bannerFor(state)
	if text and not banner.Visible then
		Sfx.play("ui.toast", { volume = 0.4 })
	end
	banner.Visible = text ~= nil
	bannerText.Text = text or ""
	local s = tonumber(state.secondsLeft)
	if s and s ~= lastSeconds and s <= 5 and state.inQueue then
		Sfx.play("ui.tick", { volume = 0.4 })
	end
	lastSeconds = s or -1
end

local function onNotice(text)
	if type(text) ~= "string" then
		return
	end
	noticeToken += 1
	local token = noticeToken
	noticeLabel.Text = text
	noticeCard.Visible = true
	task.delay(NOTICE_SECONDS, function()
		if noticeToken == token then
			noticeCard.Visible = false
		end
	end)
end

-- Lo que se ve mientras viajas al juego: la noche y una frase (luego sigue la pantalla de carga)
local function travelGui(): ScreenGui
	local gui = Instance.new("ScreenGui")
	gui.Name = "Travel"
	gui.IgnoreGuiInset = true
	gui.ScreenInsets = Enum.ScreenInsets.None
	gui.DisplayOrder = 1000
	local bg = Ui.new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.new(1, 1, 1), BorderSizePixel = 0 }, gui)
	Ui.new("UIGradient", { Rotation = 90, Color = ColorSequence.new(C.night, C.plum) }, bg)
	Ui.label({ Text = Story.travelTitle, Size = UDim2.new(0.8, 0, 0, 56), Position = UDim2.fromScale(0.5, 0.45), AnchorPoint = Vector2.new(0.5, 0.5), FontFace = Theme.font.title, TextColor3 = C.moon }, bg)
	Ui.label({ Text = Story.travelLine, Size = UDim2.new(0.7, 0, 0, 26), Position = UDim2.fromScale(0.5, 0.55), AnchorPoint = Vector2.new(0.5, 0.5), FontFace = Theme.font.hand, TextColor3 = C.lavender }, bg)
	return gui
end

function QueueUi.start()
	local gui = Ui.screen("Queue")

	banner = Ui.card({
		Size = UDim2.new(0.8, 0, 0, 52),
		Position = UDim2.new(0.5, 0, 1, -24),
		AnchorPoint = Vector2.new(0.5, 1),
		BackgroundColor3 = C.night,
		Visible = false,
	}, gui)
	Ui.new("UISizeConstraint", { MaxSize = Vector2.new(580, 52) }, banner)
	Ui.fit(banner)
	bannerText = Ui.label({ Size = UDim2.new(1, -24, 1, -12), Position = UDim2.fromOffset(12, 6), FontFace = Theme.font.title, TextColor3 = C.moon }, banner)

	noticeCard = Ui.card({
		Size = UDim2.new(0.8, 0, 0, 44),
		Position = UDim2.new(0.5, 0, 0, 90),
		AnchorPoint = Vector2.new(0.5, 0),
		Visible = false,
	}, gui)
	Ui.new("UISizeConstraint", { MaxSize = Vector2.new(640, 44) }, noticeCard)
	Ui.fit(noticeCard)
	noticeLabel = Ui.label({ Size = UDim2.new(1, -24, 1, -10), Position = UDim2.fromOffset(12, 5), FontFace = Theme.font.bodyBold }, noticeCard)

	Remotes.QueueState.OnClientEvent:Connect(onQueueState)
	Remotes.Notice.OnClientEvent:Connect(onNotice)
	pcall(TeleportService.SetTeleportGui, TeleportService, travelGui())

	-- La cajita de música y la nana, por turnos y bajitas, con un respiro entre una y otra
	task.spawn(function()
		local always = function()
			return true
		end
		while true do
			local box = Sfx.piece("mus.musicbox", 0.24, always)
			if box then task.wait(math.random(8, 16)) end
			local lullaby = Sfx.piece("mus.lobby", 0.18, always)
			if lullaby then task.wait(math.random(8, 16)) end
			if not box and not lullaby then task.wait(30) end
		end
	end)
end

return QueueUi
