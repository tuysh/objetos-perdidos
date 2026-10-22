-- Pantalla de muerte: negro, título a máquina según la causa, qué pasó (bulto, mejora agrietada,
-- grietas) y cuándo despiertas (enseguida, al amanecer o ya no). Suena un acorde roto y el dron.
-- Se desvanece sola; de noche sigue SpectateUi.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local SoundService = game:GetService("SoundService")
local TweenService = game:GetService("TweenService")
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local Theme = require(ReplicatedStorage.Common.Theme)
local Input = require(ReplicatedStorage.Common.Input)
local Ui = require(ReplicatedStorage.Common.Ui)
local Sfx = require(ReplicatedStorage.Common.Sfx)

local DeathScreen = {}

local TITLES = Lines.deathTitles

function DeathScreen.start()
	local gui = Ui.screen("DeathScreen", true)
	gui.DisplayOrder = 150
	gui.Interactable = false
	local bg = Ui.new("Frame", {
		Size = UDim2.fromScale(1, 1),
		BackgroundColor3 = Color3.fromRGB(8, 4, 10),
		BackgroundTransparency = 1,
		BorderSizePixel = 0,
		Active = false,
		Visible = false,
	}, gui)
	local title = Ui.label({
		Size = UDim2.fromScale(0.86, 0.16),
		Position = UDim2.fromScale(0.5, 0.27),
		AnchorPoint = Vector2.new(0.5, 0.5),
		TextColor3 = Theme.color.blood,
		FontFace = Theme.font.type,
		TextTransparency = 1,
	}, bg)
	local sub = Ui.label({
		Size = UDim2.fromScale(0.7, 0.06),
		Position = UDim2.fromScale(0.5, 0.39),
		AnchorPoint = Vector2.new(0.5, 0.5),
		TextColor3 = Color3.fromRGB(214, 200, 196),
		FontFace = Theme.font.type,
		TextTransparency = 1,
	}, bg)
	local list = Ui.label({
		Size = UDim2.fromScale(0.62, 0.32),
		Position = UDim2.fromScale(0.5, 0.68),
		AnchorPoint = Vector2.new(0.5, 0.5),
		TextColor3 = Color3.fromRGB(176, 168, 176),
		FontFace = Theme.font.type,
		TextScaled = false,
		TextSize = 19,
		TextWrapped = true,
		TextYAlignment = Enum.TextYAlignment.Top,
		TextTransparency = 1,
	}, bg)

	local drone = Sfx.loop("amb.drone", SoundService, { volume = 0, speed = 0.7 })

	local token = 0
	local conn
	Remotes.DeathScreen.OnClientEvent:Connect(function(cause, lines, respawn)
		token += 1
		local mine = token
		local t = TITLES[cause] or TITLES.Otro
		local texts = {}
		if typeof(lines) == "table" then
			for _, l in lines do
				if typeof(l) == "string" and #texts < 8 then
					table.insert(texts, string.sub(l, 1, 80))
				end
			end
		end
		if type(respawn) == "string" and Lines.respawn[respawn] then
			table.insert(texts, "")
			table.insert(texts, Lines.respawn[respawn])
		end
		title.Text, sub.Text, list.Text = t[1], t[2], table.concat(texts, "\n")
		bg.BackgroundTransparency = 0
		bg.Visible = true
		Sfx.play("ui.death", { volume = 0.8 })
		Input.rumble(0.85, 0.35, true)
		drone.Volume = 0.5
		local fade = TweenInfo.new(0.6)
		for _, l in { title, sub, list } do
			TweenService:Create(l, fade, { TextTransparency = 0 }):Play()
		end
		if conn then
			conn:Disconnect()
		end
		local base = { title.Position, sub.Position, list.Position }
		conn = RunService.RenderStepped:Connect(function()
			for i, l in { title, sub, list } do
				l.Position = base[i] + UDim2.fromOffset(math.random(-2, 2), math.random(-2, 2))
			end
		end)
		task.delay(3.9, function()
			if token ~= mine then
				return
			end
			local out = TweenInfo.new(0.6)
			TweenService:Create(bg, out, { BackgroundTransparency = 1 }):Play()
			TweenService:Create(drone, out, { Volume = 0 }):Play()
			for _, l in { title, sub, list } do
				TweenService:Create(l, out, { TextTransparency = 1 }):Play()
			end
			task.wait(0.7)
			if token == mine then
				conn:Disconnect()
				conn = nil
				bg.Visible = false
			end
		end)
	end)
end

return DeathScreen
