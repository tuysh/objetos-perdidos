-- Pantallas finales (server/Endings.luau): el texto del final escrito a máquina y después el
-- récord, los fragmentos que faltan (la pista en silueta) y el modificador más cercano.
-- Siempre muestra una meta siguiente (docs/diseno-loop.md, sección 11).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local TweenService = game:GetService("TweenService")
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Copy = require(ReplicatedStorage.Shared.Story.Endings)
local Ui = require(ReplicatedStorage.Common.Ui)

local FinalUi = {}

local PALETTE = {
	final1 = { bg = Color3.fromRGB(255, 252, 245), ink = Color3.fromRGB(70, 60, 60) },
	final2 = { bg = Color3.fromRGB(235, 240, 255), ink = Color3.fromRGB(50, 60, 90) },
	final3 = { bg = Color3.fromRGB(14, 0, 4), ink = Color3.fromRGB(230, 120, 120) },
	gameover = { bg = Color3.fromRGB(10, 6, 12), ink = Color3.fromRGB(230, 200, 220) },
}

local function typeOut(label: TextLabel, line: string)
	label.Text = ""
	for first, last in utf8.graphemes(line) do
		label.Text ..= line:sub(first, last)
		task.wait(0.06)
	end
end

function FinalUi.start()
	local gui = Ui.screen("FinalUi", true)
	gui.DisplayOrder = 240
	local bg = Ui.new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1, BorderSizePixel = 0, Visible = false, Active = true }, gui)
	local title = Ui.label({ Size = UDim2.fromScale(0.8, 0.1), Position = UDim2.fromScale(0.1, 0.12), Font = Enum.Font.FredokaOne }, bg)
	local line = Ui.label({ Size = UDim2.fromScale(0.7, 0.12), Position = UDim2.fromScale(0.15, 0.36), Font = Enum.Font.Antique }, bg)
	local stats = Ui.label({
		Size = UDim2.fromScale(0.7, 0.3),
		Position = UDim2.fromScale(0.15, 0.52),
		TextScaled = false,
		TextSize = 22,
		TextWrapped = true,
		TextYAlignment = Enum.TextYAlignment.Top,
		Font = Enum.Font.GothamMedium,
		TextTransparency = 1,
	}, bg)
	local lobby = Ui.button(Copy.buttons.lobby, {
		Size = UDim2.fromOffset(260, 46),
		Position = UDim2.new(0.5, -130, 0.86, 0),
		BackgroundColor3 = Color3.fromRGB(214, 96, 140),
		Visible = false,
	}, bg, function()
		Remotes.FinalChoice:FireServer("lobby")
	end)
	lobby.Font = Enum.Font.FredokaOne

	Remotes.Final.OnClientEvent:Connect(function(data)
		if type(data) ~= "table" then
			return
		end
		local pal = PALETTE[data.kind] or PALETTE.gameover
		bg.BackgroundColor3 = pal.bg
		title.TextColor3, line.TextColor3, stats.TextColor3 = pal.ink, pal.ink, pal.ink
		title.Text = tostring(data.title or "")
		line.Text, stats.Text = "", ""
		stats.TextTransparency = 1
		lobby.Visible = false
		bg.Visible = true
		bg.BackgroundTransparency = 1
		TweenService:Create(bg, TweenInfo.new(1.5), { BackgroundTransparency = 0 }):Play()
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
			task.wait(if data.kind == "final1" or data.kind == "final2" then 12 else 30)
			-- En los finales 1 y 2 sigue la partida (o el voto): la pantalla se va sola
			if data.kind == "final1" or data.kind == "final2" then
				TweenService:Create(bg, TweenInfo.new(1.5), { BackgroundTransparency = 1 }):Play()
				task.wait(1.5)
				bg.Visible = false
			end
		end)
	end)
end

return FinalUi
