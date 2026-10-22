-- Filtro VHS: color, desenfoque, líneas, viñeta, ruido, banda de tracking y OSD.
-- Atributo local "Static" (0..1) del jugador: más ruido, bandas, temblor, tinte rojo y cortes.
local Lighting = game:GetService("Lighting")
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Input = require(ReplicatedStorage.Common.Input)
local Ui = require(ReplicatedStorage.Common.Ui)
local Theme = require(ReplicatedStorage.Common.Theme)

local Vhs = {}

local BASE_TINT = Color3.fromRGB(255, 245, 235)
local RED_TINT = Color3.fromRGB(255, 165, 155)

-- Todo overlay deja pasar clics
local function overlay(className: string, props: { [string]: any }, parent: Instance)
	props.Active = false
	props.Interactable = false
	props.BorderSizePixel = 0
	return Ui.new(className, props, parent)
end

function Vhs.start()
	local player = Players.LocalPlayer
	local color = Ui.new("ColorCorrectionEffect", {
		Name = "VhsColor",
		Contrast = 0.1,
		Saturation = -0.1,
		TintColor = BASE_TINT,
	}, Lighting)
	Ui.new("BlurEffect", { Name = "VhsBlur", Size = 1.5 }, Lighting)

	local gui = Ui.screen("Vhs")
	gui.DisplayOrder = 100
	gui.IgnoreGuiInset = true
	gui.ScreenInsets = Enum.ScreenInsets.None
	gui.Interactable = false

	-- Líneas: una cada ~3 px de alto de pantalla (en consola/TV menos densas para ahorrar lotes de UI)
	local lines = overlay("Frame", { Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1 }, gui)
	local lineCount = 0
	local function buildLines()
		local camera = workspace.CurrentCamera
		local ten = Input.tenFoot()
		local step = if ten then 6 else 3
		local maxLines = if ten then 140 else 300
		local n = math.clamp(math.floor((camera and camera.ViewportSize.Y or 750) / step), 60, maxLines)
		if n == lineCount then
			return
		end
		lineCount = n
		lines:ClearAllChildren()
		for i = 0, n - 1 do
			overlay("Frame", {
				Size = UDim2.new(1, 0, 0, 1),
				Position = UDim2.fromScale(0, i / n),
				BackgroundColor3 = Color3.new(0, 0, 0),
				BackgroundTransparency = 0.85,
			}, lines)
		end
	end
	local viewportConn
	local function watchCamera()
		if viewportConn then
			viewportConn:Disconnect()
		end
		local camera = workspace.CurrentCamera
		if camera then
			viewportConn = camera:GetPropertyChangedSignal("ViewportSize"):Connect(buildLines)
		end
		buildLines()
	end
	workspace:GetPropertyChangedSignal("CurrentCamera"):Connect(watchCamera)
	watchCamera()

	-- Viñeta: borde -> centro, opaco -> transparente
	local edges = {
		{ UDim2.new(1, 0, 0.18, 0), UDim2.fromScale(0, 0), 90 },
		{ UDim2.new(1, 0, 0.18, 0), UDim2.fromScale(0, 0.82), 270 },
		{ UDim2.new(0.12, 0, 1, 0), UDim2.fromScale(0, 0), 0 },
		{ UDim2.new(0.12, 0, 1, 0), UDim2.fromScale(0.88, 0), 180 },
	}
	for _, e in edges do
		local f = overlay("Frame", {
			Size = e[1],
			Position = e[2],
			BackgroundColor3 = Color3.new(0, 0, 0),
		}, gui)
		Ui.new("UIGradient", {
			Rotation = e[3],
			Transparency = NumberSequence.new(0.45, 1),
		}, f)
	end

	local noise = overlay("Frame", {
		Size = UDim2.fromScale(1, 1),
		BackgroundColor3 = Color3.new(0.05, 0.05, 0.05),
		BackgroundTransparency = 0.96,
	}, gui)
	local band = overlay("Frame", {
		Size = UDim2.fromScale(1, 0.035),
		Position = UDim2.fromScale(0, -0.1),
		BackgroundColor3 = Color3.fromRGB(235, 235, 245),
		BackgroundTransparency = 0.88,
		Visible = false,
	}, gui)
	-- Corte: franja desplazada con rayas, simula una copia de la imagen corrida de lado
	local tear = overlay("Frame", {
		Size = UDim2.fromScale(1.2, 0.06),
		BackgroundColor3 = Color3.fromRGB(200, 190, 190),
		BackgroundTransparency = 0.6,
		Visible = false,
	}, gui)
	Ui.new("UIGradient", {
		Transparency = NumberSequence.new({
			NumberSequenceKeypoint.new(0, 0.2),
			NumberSequenceKeypoint.new(0.3, 0.9),
			NumberSequenceKeypoint.new(0.31, 0.1),
			NumberSequenceKeypoint.new(0.7, 0.7),
			NumberSequenceKeypoint.new(0.71, 0.2),
			NumberSequenceKeypoint.new(1, 0.8),
		}),
	}, tear)

	local function osd(props: { [string]: any })
		props.BackgroundTransparency = 1
		props.TextColor3 = Color3.new(1, 1, 1)
		props.TextTransparency = 0.15
		props.TextStrokeTransparency = 0.4
		props.FontFace = Theme.font.pixel
		props.TextSize = 18
		props.Active = false
		props.Interactable = false
		return Ui.new("TextLabel", props, gui)
	end
	local play = osd({
		Text = "PLAY",
		Size = UDim2.fromOffset(160, 30),
		Position = UDim2.fromOffset(24, 20),
		TextXAlignment = Enum.TextXAlignment.Left,
	})
	local clock = osd({
		Size = UDim2.fromOffset(340, 30),
		Position = UDim2.new(1, -364, 1, -50),
		TextXAlignment = Enum.TextXAlignment.Right,
	})

	local start = os.clock()
	local lastSec = -1
	local nextBand = start + math.random(8, 20)
	local bandStart = nil
	local tearEnds = 0
	local lastStatic = 0
	local nextNoise = 0
	RunService.Heartbeat:Connect(function()
		local now = os.clock()
		local dayStatic = if workspace:GetAttribute("DayEvent") == "Estatica" then 0.22 else 0 -- evento Estática
		local s = math.clamp(math.max(tonumber(player:GetAttribute("Static")) or 0, tonumber(player:GetAttribute("StaticCreature")) or 0, dayStatic), 0, 1)

		if s > 0 or now >= nextNoise then
			nextNoise = now + 0.07
			noise.BackgroundTransparency = 0.94 - 0.39 * s + math.random() * (0.04 + 0.2 * s)
			if s > 0 then
				local g = math.random() * 0.5 * s
				noise.BackgroundColor3 = Color3.new(g, g, g)
			end
		end

		if s ~= lastStatic then
			lastStatic = s
			color.TintColor = BASE_TINT:Lerp(RED_TINT, s)
			if s == 0 then
				noise.BackgroundColor3 = Color3.new(0.05, 0.05, 0.05)
				play.Position = UDim2.fromOffset(24, 20)
				clock.Position = UDim2.new(1, -364, 1, -50)
			end
		end
		if s > 0 and math.random() < s then
			local j = (math.random() - 0.5) * 24 * s
			play.Position = UDim2.fromOffset(24 + j, 20)
			clock.Position = UDim2.new(1, -364 - j, 1, -50)
		end

		if now < tearEnds then
			tear.Position = UDim2.new(-0.1, (math.random() - 0.5) * 80 * s, tear.Position.Y.Scale, 0)
		elseif tear.Visible then
			tear.Visible = false
		elseif math.random() < s * 0.03 then
			tearEnds = now + 0.06 + math.random() * 0.15
			tear.Size = UDim2.fromScale(1.2, 0.02 + math.random() * 0.1)
			tear.Position = UDim2.fromScale(-0.1, math.random() * 0.9)
			tear.Visible = true
		end

		local sec = math.floor(now - start)
		if sec ~= lastSec then
			lastSec = sec
			local total = 3 * 60 + 17 + sec
			clock.Text = string.format("AM %02d:%02d  OCT.18 1996", math.floor(total / 60) % 12, total % 60)
		end

		if bandStart then
			local alpha = (now - bandStart) / (1.2 / (1 + 2 * s))
			if alpha >= 1 then
				bandStart = nil
				band.Visible = false
				nextBand = now + math.random(8, 20)
			else
				band.Position = UDim2.fromScale(0, -0.05 + alpha * 1.1)
			end
		elseif now >= nextBand or s > 0.3 then
			bandStart = now
			band.Visible = true
		end
	end)
end

return Vhs
