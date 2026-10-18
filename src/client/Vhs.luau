-- Filtro VHS: color, desenfoque, líneas, viñeta, ruido, banda de tracking y OSD.
local Lighting = game:GetService("Lighting")
local RunService = game:GetService("RunService")
local Ui = require(script.Parent.Ui)

local Vhs = {}

local SCAN_LINES = 250

-- Todo overlay deja pasar clics
local function overlay(className: string, props: { [string]: any }, parent: Instance)
	props.Active = false
	props.Interactable = false
	props.BorderSizePixel = 0
	return Ui.new(className, props, parent)
end

function Vhs.start()
	Ui.new("ColorCorrectionEffect", {
		Name = "VhsColor",
		Contrast = 0.1,
		Saturation = -0.25,
		TintColor = Color3.fromRGB(255, 245, 235),
	}, Lighting)
	Ui.new("BlurEffect", { Name = "VhsBlur", Size = 1.5 }, Lighting)

	local gui = Ui.screen("Vhs")
	gui.DisplayOrder = 100
	gui.IgnoreGuiInset = true

	local lines = overlay("Frame", { Size = UDim2.fromScale(1, 1), BackgroundTransparency = 1 }, gui)
	for i = 0, SCAN_LINES - 1 do
		overlay("Frame", {
			Size = UDim2.new(1, 0, 0, 1),
			Position = UDim2.fromScale(0, i / SCAN_LINES),
			BackgroundColor3 = Color3.new(0, 0, 0),
			BackgroundTransparency = 0.85,
		}, lines)
	end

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
		Size = UDim2.new(1, 0, 0, 24),
		Position = UDim2.fromScale(0, -0.1),
		BackgroundColor3 = Color3.fromRGB(235, 235, 245),
		BackgroundTransparency = 0.88,
		Visible = false,
	}, gui)

	local function osd(props: { [string]: any })
		props.BackgroundTransparency = 1
		props.TextColor3 = Color3.new(1, 1, 1)
		props.TextTransparency = 0.15
		props.TextStrokeTransparency = 0.4
		props.Font = Enum.Font.Code
		props.TextSize = 24
		props.Active = false
		props.Interactable = false
		return Ui.new("TextLabel", props, gui)
	end
	osd({
		Text = "▶ PLAY",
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
	RunService.Heartbeat:Connect(function()
		local now = os.clock()
		noise.BackgroundTransparency = 0.94 + math.random() * 0.04

		local sec = math.floor(now - start)
		if sec ~= lastSec then
			lastSec = sec
			local total = 3 * 60 + 17 + sec
			clock.Text = string.format("AM %02d:%02d  OCT.18 1996", math.floor(total / 60) % 12, total % 60)
		end

		if bandStart then
			local alpha = (now - bandStart) / 1.2
			if alpha >= 1 then
				bandStart = nil
				band.Visible = false
				nextBand = now + math.random(8, 20)
			else
				band.Position = UDim2.fromScale(0, -0.05 + alpha * 1.1)
			end
		elseif now >= nextBand then
			bandStart = now
			band.Visible = true
		end
	end)
end

return Vhs
