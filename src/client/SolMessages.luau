-- Sol (una cosa) se desespera y se comunica por mensajes falsos de chat o susurros en pantalla.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local HttpService = game:GetService("HttpService")
local TweenService = game:GetService("TweenService")
local Config = require(ReplicatedStorage.Shared.Config)
local Ui = require(script.Parent.Ui)

local SolMessages = {}

local player = Players.LocalPlayer
local rng = Random.new()

local function missing(): { string }
	local have = {}
	local ok, ids = pcall(HttpService.JSONDecode, HttpService, player:GetAttribute("FoundIds") or "[]")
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

local EARLY = {
	"Sol te mira trabajar.",
	"Sol está contando. Sol cuenta mal.",
	"Sol guarda sitio para sus cosas.",
}
local MID = {
	"Sol está llorando sin sus cosas.",
	"¿Por qué tardas? Sol ya no tiene dónde guardar las lágrimas.",
	"Sol no puede dormir. Sol no sabe dormir. Sol lo intenta.",
	"Sol te vio pasar por donde estaba %s. Sol lo recuerda.",
}
local LATE = {
	"SOL NO PUEDE DORMIR SIN %s",
	"DEVUÉLVELO DEVUÉLVELO DEVUÉLVELO",
	"SOL SOL SOL SOL NO PARES",
	"%s. %s. %s. TE LO PIDE SOL.",
	"LA LUNA LLORA Y SOL NO TIENE %s",
	"SOL YA NO RECUERDA SU CARA. AYÚDALE",
}

local function pick(t)
	return t[rng:NextInteger(1, #t)]
end

local function compose(): string
	local miss = missing()
	local day = workspace:GetAttribute("DayNumber") or 1
	local found = player:GetAttribute("Found") or 0
	local desperation = (day - 1) * 0.25 + (#miss / 8) * 0.4
	local item = if #miss > 0 then pick(miss) else "SUS COSAS"
	local tier = if desperation > 1.1 then LATE elseif desperation > 0.5 or found > 0 then MID else EARLY
	if #miss == 0 then
		return "Sol dejó de llorar. Sol guarda silencio. <i>Sol no te perdona que tardaras.</i>"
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
		local chat = Ui.label({
			Size = UDim2.new(0.5, 0, 0, 24),
			Position = UDim2.new(0, 12, 0, 56),
			TextXAlignment = Enum.TextXAlignment.Left,
			RichText = true,
			TextScaled = false,
			TextSize = 18,
			Font = Enum.Font.GothamMedium,
			TextStrokeTransparency = 0.5,
			TextTransparency = 1,
			TextStrokeColor3 = Color3.new(0, 0, 0),
		}, gui)
		local whisper = Ui.label({
			Size = UDim2.new(0.8, 0, 0, 36),
			Position = UDim2.fromScale(0.5, 0.3),
			AnchorPoint = Vector2.new(0.5, 0.5),
			Font = Enum.Font.Garamond,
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

		local lastFound = player:GetAttribute("Found") or 0
		player:GetAttributeChangedSignal("Found"):Connect(function()
			local f = player:GetAttribute("Found") or 0
			if f > lastFound then
				task.delay(2, function()
					chat.Text = '<font color="#ffd24a">[Sol]:</font> ' .. pick({ "Sol dejó de llorar un momento.", "Sol lo sintió volver. Sol quiere más.", "Gracias. <i>Faltan.</i>" })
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
