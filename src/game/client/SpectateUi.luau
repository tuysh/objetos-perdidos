-- Espectador (docs/diseno-loop.md, secciones 9 y 12): quien muere de noche duerme hasta el
-- amanecer y quien abrió todas sus grietas se queda mirando. La cámara sigue a los que siguen
-- vivos ("Ver a otro" cambia) o, si no hay nadie, mira el refugio desde arriba.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local Ui = require(ReplicatedStorage.Common.Ui)

local SpectateUi = {}

local player = Players.LocalPlayer

function SpectateUi.start()
	local gui = Ui.screen("SpectateUi")
	gui.DisplayOrder = 100
	local frame = Ui.new("Frame", {
		Size = UDim2.new(0.8, 0, 0, 92),
		Position = UDim2.new(0.5, 0, 1, -110),
		AnchorPoint = Vector2.new(0.5, 0),
		BackgroundColor3 = Ui.PANEL,
		BackgroundTransparency = 0.2,
		Visible = false,
	}, gui)
	Ui.new("UISizeConstraint", { MaxSize = Vector2.new(460, 92) }, frame)
	Ui.new("UICorner", { CornerRadius = UDim.new(0, 12) }, frame)
	local text = Ui.label({ Size = UDim2.new(1, -16, 0, 30), Position = UDim2.fromOffset(8, 6), Font = Enum.Font.FredokaOne, TextColor3 = Ui.ACCENT }, frame)
	local index = 1
	local function targets(): { Player }
		local out = {}
		for _, p in Players:GetPlayers() do
			local h = p ~= player and p.Character and p.Character:FindFirstChildOfClass("Humanoid")
			if h and h.Health > 0 then
				table.insert(out, p)
			end
		end
		return out
	end
	local function follow()
		local camera = workspace.CurrentCamera
		local list = targets()
		if #list == 0 then
			camera.CameraType = Enum.CameraType.Scriptable
			camera.CFrame = CFrame.lookAt(Config.REFUGE_CENTER + Vector3.new(40, 50, 40), Config.REFUGE_CENTER)
			return
		end
		index = (index - 1) % #list + 1
		local h = list[index].Character and list[index].Character:FindFirstChildOfClass("Humanoid")
		camera.CameraType = Enum.CameraType.Custom
		camera.CameraSubject = h
	end
	Ui.button(Lines.spectate.next, {
		Size = UDim2.fromOffset(150, 40),
		Position = UDim2.new(0.5, -75, 0, 44),
		BackgroundColor3 = Color3.fromRGB(214, 96, 140),
	}, frame, function()
		index += 1
		follow()
	end).Font = Enum.Font.FredokaOne

	local function update()
		local mode = player:GetAttribute("Spectating")
		frame.Visible = mode ~= nil
		if mode then
			text.Text = if mode == "out" then Lines.spectate.out else Lines.spectate.night
			follow()
		else
			local camera = workspace.CurrentCamera
			camera.CameraType = Enum.CameraType.Custom
			local h = player.Character and player.Character:FindFirstChildOfClass("Humanoid")
			if h then
				camera.CameraSubject = h
			end
		end
	end
	player:GetAttributeChangedSignal("Spectating"):Connect(update)
	player.CharacterAdded:Connect(function()
		task.defer(update)
	end)
	-- Si el que miras muere, pasa al siguiente
	task.spawn(function()
		while true do
			task.wait(2)
			if player:GetAttribute("Spectating") then
				local subject = workspace.CurrentCamera.CameraSubject
				if not subject or not subject:IsA("Humanoid") or subject.Health <= 0 then
					follow()
				end
			end
		end
	end)
	update()
end

return SpectateUi
