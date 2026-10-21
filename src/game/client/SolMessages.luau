-- Sol (una cosa) se desespera y se comunica por mensajes falsos de chat o susurros en pantalla.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local HttpService = game:GetService("HttpService")
local TweenService = game:GetService("TweenService")
local Config = require(ReplicatedStorage.Shared.Config)
local SolAmbient = require(ReplicatedStorage.Shared.Story.SolAmbient)
local Ui = require(ReplicatedStorage.Common.Ui)
local Theme = require(ReplicatedStorage.Common.Theme)

local SolMessages = {}

local player = Players.LocalPlayer
local rng = Random.new()

local function missing(): { string }
	local have = {}
	local ok, ids = pcall(HttpService.JSONDecode, HttpService, workspace:GetAttribute("DeliveredIds") or "[]")
	if ok and type(ids) == "table" then
		for k, v in ids do
			have[if type(v) == "string" then v else k] = true
		end
	end
	local out = {}
	for _, item in Config.LOST_ITEMS do
		if not have[item.id] then
			table.insert(out, item.name)
		end
	end
	return out
end

local EARLY = SolAmbient.early
local MID = SolAmbient.mid
local LATE = SolAmbient.late

local function pick(t)
	return t[rng:NextInteger(1, #t)]
end

local function compose(): string
	local miss = missing()
	local day = workspace:GetAttribute("DayNumber") or 1
	local found = workspace:GetAttribute("Delivered") or 0
	local desperation = (day - 1) * 0.25 + (#miss / 8) * 0.4
	local item = if #miss > 0 then pick(miss) else SolAmbient.fallbackItem
	local tier = if desperation > 1.1 then LATE elseif desperation > 0.5 or found > 0 then MID else EARLY
	if #miss == 0 then
		return SolAmbient.silence
	end
	local line = pick(tier)
	if tier == LATE then
		item = string.upper(item):gsub("á", "Á"):gsub("é", "É"):gsub("í", "Í"):gsub("ó", "Ó"):gsub("ú", "Ú"):gsub("ñ", "Ñ")
		line = string.gsub(line, "%%s", item)
		return line
	end
	return (string.gsub(line, "%%s", item))
end

function SolMessages.start()
	task.spawn(function()
		local gui = Ui.screen("SolMessages", true)
		gui.DisplayOrder = 40
		local chat = Ui.label({ TextColor3 = Color3.new(1, 1, 1),
			Size = UDim2.new(0.5, 0, 0, 24),
			Position = UDim2.new(0, 12, 0, 56),
			TextXAlignment = Enum.TextXAlignment.Left,
			RichText = true,
			TextScaled = false,
			TextSize = 18,
			FontFace = Theme.font.bodyBold,
			TextStrokeTransparency = 0.5,
			TextTransparency = 1,
			TextStrokeColor3 = Color3.new(0, 0, 0),
		}, gui)
		local whisper = Ui.label({
			Size = UDim2.new(0.8, 0, 0, 36),
			Position = UDim2.fromScale(0.5, 0.3),
			AnchorPoint = Vector2.new(0.5, 0.5),
			FontFace = Theme.font.hand,
			TextColor3 = Color3.fromRGB(255, 220, 200),
			TextScaled = false,
			TextSize = 28,
			TextTransparency = 1,
			TextStrokeTransparency = 1,
		}, gui)

		local function show(text: string, desperate: boolean)
			if rng:NextNumber() < 0.5 then
				chat.Text = '<font color="#ffd24a">[Sol]:</font> ' .. text
				chat.TextTransparency = 0
				chat.TextStrokeTransparency = 0.5
				task.delay(6, function()
					TweenService:Create(chat, TweenInfo.new(1.5), { TextTransparency = 1, TextStrokeTransparency = 1 }):Play()
				end)
			else
				whisper.Text = string.gsub(text, "<.->", "")
				whisper.TextTransparency = 0.55
				if desperate then
					whisper.TextColor3 = Color3.fromRGB(255, 120, 100)
				else
					whisper.TextColor3 = Color3.fromRGB(255, 220, 200)
				end
				task.delay(4, function()
					TweenService:Create(whisper, TweenInfo.new(2), { TextTransparency = 1 }):Play()
				end)
			end
		end

		local lastFound = workspace:GetAttribute("Delivered") or 0
		workspace:GetAttributeChangedSignal("Delivered"):Connect(function()
			local f = workspace:GetAttribute("Delivered") or 0
			if f > lastFound then
				task.delay(2, function()
					chat.Text = '<font color="#ffd24a">[Sol]:</font> ' .. pick(SolAmbient.onFound)
					chat.TextTransparency = 0
					chat.TextStrokeTransparency = 0.5
					task.delay(6, function()
						TweenService:Create(chat, TweenInfo.new(1.5), { TextTransparency = 1, TextStrokeTransparency = 1 }):Play()
					end)
				end)
			end
			lastFound = f
		end)

		task.wait(rng:NextNumber(50, 90))
		while true do
			local day = workspace:GetAttribute("DayNumber") or 1
			local text = compose()
			show(text, text == string.upper(text))
			-- más a menudo según pasan los días
			local scale = math.max(0.5, 1 - (day - 1) * 0.1)
			task.wait(rng:NextNumber(70, 140) * scale)
		end
	end)
end

return SolMessages
