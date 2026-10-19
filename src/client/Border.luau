-- Diálogo al acercarse al borde del mapa: primero hay que encontrar las cosas de Sol.
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Ui = require(script.Parent.Ui)

local player = Players.LocalPlayer
local Border = {}

local LINES = {
	"Todavía no. Primero encuentra las cosas de Sol.",
	"Sol no te deja ir con las manos vacías.",
	"Más allá no hay nada. Bueno, sí hay. Pero no para ti.",
	"Lo de Sol sigue perdido. Tú también.",
	"Sol sabe cuántas te faltan. Sol siempre sabe.",
	"No hay otro lado. Solo este, otra vez.",
}

function Border.start()
	local gui = Ui.screen("Border", true)
	gui.DisplayOrder = 40
	local box = Ui.new("Frame", {
		Size = UDim2.fromScale(0.6, 0.12),
		Position = UDim2.fromScale(0.5, 0.9),
		AnchorPoint = Vector2.new(0.5, 1),
		BackgroundColor3 = Color3.new(0, 0, 0),
		BackgroundTransparency = 0.35,
		Visible = false,
	}, gui)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 6) }, box)
	local label = Ui.label({
		Size = UDim2.new(1, -24, 1, -16),
		Position = UDim2.fromOffset(12, 8),
		Font = Enum.Font.Code,
		TextWrapped = true,
	}, box)
	local flash = Ui.new("Frame", {
		Size = UDim2.fromScale(1, 1),
		BackgroundColor3 = Color3.new(1, 1, 1),
		BackgroundTransparency = 1,
		Active = false,
	}, gui)

	local token, lastShow, inZone, lineIdx = 0, -math.huge, false, 0
	local function hide()
		token += 1
		box.Visible = false
	end
	local function show()
		token += 1
		local mine = token
		lastShow = os.clock()
		lineIdx = lineIdx % #LINES + 1
		local text = LINES[lineIdx]
		label.Text = text
		label.MaxVisibleGraphemes = 0
		box.Visible = true
		flash.BackgroundTransparency = 0.9
		TweenService:Create(flash, TweenInfo.new(0.4), { BackgroundTransparency = 1 }):Play()
		task.spawn(function()
			for i = 1, utf8.len(text) do
				if token ~= mine then
					return
				end
				label.MaxVisibleGraphemes = i
				task.wait(0.04)
			end
			task.wait(4)
			if token == mine then
				hide()
			end
		end)
	end

	local edge = Config.MAP_SIZE / 2 - Config.BORDER_WARN_DISTANCE
	local outside = Config.MAP_SIZE / 2 + 50 -- más lejos = sala secreta u otro sitio fuera del mapa: sin aviso
	local lastHouse, walked, houseSent = nil, 0, false
	RunService.Heartbeat:Connect(function()
		local char = player.Character
		local hrp = char and char:FindFirstChild("HumanoidRootPart")
		if not hrp then
			return
		end
		local p = hrp.Position
		local m = math.max(math.abs(p.X), math.abs(p.Z))
		-- Caminar hacia la casa lejana (acumulado > 300 studs) = logro "casa"
		local hill = workspace:GetAttribute("HouseHill")
		if not houseSent and typeof(hill) == "Vector3" and m < outside then
			local d = (Vector3.new(p.X, 0, p.Z) - Vector3.new(hill.X, 0, hill.Z)).Magnitude
			if lastHouse and d < lastHouse and lastHouse - d < 5 then
				walked += lastHouse - d
				if walked > 300 then
					houseSent = true
					Remotes.ClientEvent:FireServer("casa")
				end
			end
			lastHouse = d
		else
			lastHouse = nil
		end
		local now = m > edge and m < outside
		if now and os.clock() - lastShow >= 8 then
			show()
		elseif inZone and not now then
			hide()
		end
		inZone = now
	end)
end

return Border
