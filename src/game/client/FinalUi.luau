-- Pantallas finales (server/Endings.luau): el texto del final escrito a máquina y después el
-- récord, los fragmentos que faltan (la pista en silueta) y el modificador más cercano.
-- Siempre muestra una meta siguiente (docs/diseno-loop.md, sección 11). Con mando, el botón de
-- volver a la casa ya está elegido (A).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local SoundService = game:GetService("SoundService")
local TweenService = game:GetService("TweenService")
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Copy = require(ReplicatedStorage.Shared.Story.Endings)
local Theme = require(ReplicatedStorage.Common.Theme)
local Ui = require(ReplicatedStorage.Common.Ui)
local Sfx = require(ReplicatedStorage.Common.Sfx)

local FinalUi = {}

local C = Theme.color
local PALETTE = {
	final1 = { bg = Color3.fromRGB(255, 250, 240), ink = Color3.fromRGB(70, 60, 60), font = Theme.font.hand },
	final2 = { bg = Color3.fromRGB(232, 238, 255), ink = Color3.fromRGB(50, 60, 96), font = Theme.font.hand },
	final3 = { bg = Color3.fromRGB(14, 0, 4), ink = Color3.fromRGB(232, 120, 120), font = Theme.font.type },
	gameover = { bg = Color3.fromRGB(12, 8, 16), ink = Color3.fromRGB(232, 206, 222), font = Theme.font.type },
}

local function typeOut(label: TextLabel, line: string)
	label.Text = line
	label.MaxVisibleGraphemes = 0
	local i = 0
	for _, code in utf8.codes(line) do
		i += 1
		label.MaxVisibleGraphemes = i
		if code ~= 32 and i % 2 == 0 then
			Sfx.play("ui.type", { volume = 0.25, vary = 0.08 })
		end
		task.wait(0.06)
	end
	label.MaxVisibleGraphemes = -1
end

function FinalUi.start()
	local gui = Ui.screen("FinalUi", true)
	gui.DisplayOrder = 240
	local bg = Ui.new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, BorderSizePixel = 0, Visible = false, Active = true }, gui)
	local title = Ui.label({ Size = UDim2.fromScale(0.8, 0.1), Position = UDim2.fromScale(0.5, 0.17), AnchorPoint = Vector2.new(0.5, 0.5), FontFace = Theme.font.title }, bg)
	local line = Ui.label({ Size = UDim2.fromScale(0.72, 0.14), Position = UDim2.fromScale(0.5, 0.4), AnchorPoint = Vector2.new(0.5, 0.5), TextWrapped = true }, bg)
	Ui.new("UITextSizeConstraint", { MaxTextSize = 40 }, line)
	local stats = Ui.label({
		Size = UDim2.fromScale(0.7, 0.3),
		Position = UDim2.fromScale(0.5, 0.52),
		AnchorPoint = Vector2.new(0.5, 0),
		TextScaled = false,
		TextSize = 22,
		TextWrapped = true,
		TextYAlignment = Enum.TextYAlignment.Top,
		FontFace = Theme.font.bodyBold,
		TextTransparency = 1,
	}, bg)
	local lobby = Ui.button(Copy.buttons.lobby, {
		Name = "Lobby",
		Size = UDim2.fromOffset(280, 50),
		Position = UDim2.new(0.5, 0, 0.86, 0),
		AnchorPoint = Vector2.new(0.5, 0),
		BackgroundColor3 = C.rose,
		Modal = true,
		Visible = false,
	}, bg, function()
		Remotes.FinalChoice:FireServer("lobby")
	end)
	Ui.hint(lobby, Enum.KeyCode.Return, Enum.KeyCode.ButtonA)
	Ui.fit(lobby)
	-- Es el final: B no lo cierra
	Ui.modal(bg, { silent = true, onBack = function() end })
	local music = Sfx.loop("mus.nocturne", SoundService, { volume = 0 })

	Remotes.Final.OnClientEvent:Connect(function(data)
		if type(data) ~= "table" then
			return
		end
		local pal = PALETTE[data.kind] or PALETTE.gameover
		bg.BackgroundColor3 = pal.bg
		title.TextColor3, line.TextColor3, stats.TextColor3 = pal.ink, pal.ink, pal.ink
		line.FontFace = pal.font
		title.Text = tostring(data.title or "")
		line.Text, stats.Text = "", ""
		stats.TextTransparency = 1
		lobby.Visible = false
		bg.Visible = true
		bg.BackgroundTransparency = 1
		TweenService:Create(bg, TweenInfo.new(1.5), { BackgroundTransparency = 0 }):Play()
		music:Stop() -- el nocturno empieza desde el principio
		music:Play()
		TweenService:Create(music, TweenInfo.new(3), { Volume = 0.45 }):Play()
		task.spawn(function()
			task.wait(1.6)
			for _, l in (type(data.lines) == "table" and data.lines or {}) do
				typeOut(line, tostring(l))
				task.wait(1.8)
			end
			if data.continued then
				typeOut(line, tostring(data.continued))
			end
			local R = Copy.record
			local rows = { string.format(R.nights, tonumber(data.night) or 0) }
			if data.newBest then
				table.insert(rows, R.newBest)
			else
				table.insert(rows, string.format(R.best, tonumber(data.best) or 0))
				if (tonumber(data.missing) or 0) > 0 then
					table.insert(rows, string.format(R.missing, data.missing))
				end
			end
			table.insert(rows, string.format(R.fragments, tonumber(data.fragments) or 0, tonumber(data.totalFragments) or 27))
			if type(data.hint) == "string" then
				table.insert(rows, string.format(R.nextFragment, data.hint))
			end
			if type(data.nextMod) == "table" then
				table.insert(rows, string.format(R.nextModifier, tostring(data.nextMod.name), tostring(data.nextMod.unlock)))
			end
			stats.Text = table.concat(rows, "\n")
			TweenService:Create(stats, TweenInfo.new(1), { TextTransparency = 0 }):Play()
			lobby.Visible = true
			Ui.selectFirst(bg)
			task.wait(if data.kind == "final1" or data.kind == "final2" then 12 else 30)
			-- En los finales 1 y 2 sigue la partida (o el voto): la pantalla se va sola
			if data.kind == "final1" or data.kind == "final2" then
				TweenService:Create(bg, TweenInfo.new(1.5), { BackgroundTransparency = 1 }):Play()
				TweenService:Create(music, TweenInfo.new(1.5), { Volume = 0 }):Play()
				task.wait(1.5)
				bg.Visible = false
			end
		end)
	end)
end

return FinalUi
