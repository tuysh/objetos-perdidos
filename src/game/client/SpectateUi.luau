-- Espectador (docs/diseno-loop.md, secciones 9 y 12): quien muere de noche duerme hasta el
-- amanecer y quien abrió todas sus grietas se queda mirando. La cámara sigue a los que siguen
-- vivos o, si no hay nadie, mira el refugio desde arriba.
--   Ver a otro: el botón · Q / E · LB / RB con mando
local ContextActionService = game:GetService("ContextActionService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Lines = require(ReplicatedStorage.Shared.Story.SystemLines)
local Theme = require(ReplicatedStorage.Common.Theme)
local Input = require(ReplicatedStorage.Common.Input)
local Ui = require(ReplicatedStorage.Common.Ui)

local SpectateUi = {}

local C = Theme.color
local player = Players.LocalPlayer

function SpectateUi.start()
	local gui = Ui.screen("SpectateUi")
	gui.DisplayOrder = 100
	local frame = Ui.card({
		Size = UDim2.fromOffset(440, 104),
		Position = UDim2.new(0.5, 0, 1, if Input.tenFoot() then -24 else -18),
		AnchorPoint = Vector2.new(0.5, 1),
		BackgroundColor3 = C.night,
		Visible = false,
	}, gui)
	Ui.fit(frame)
	local text = Ui.label({ Size = UDim2.new(1, -24, 0, 30), Position = UDim2.fromOffset(12, 10), FontFace = Theme.font.title, TextColor3 = C.moon }, frame)
	local watching = Ui.label({ Size = UDim2.new(1, -24, 0, 16), Position = UDim2.fromOffset(12, 40), TextColor3 = C.lavender }, frame)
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
			watching.Text = ""
			return
		end
		index = (index - 1) % #list + 1
		local h = list[index].Character and list[index].Character:FindFirstChildOfClass("Humanoid")
		camera.CameraType = Enum.CameraType.Custom
		camera.CameraSubject = h
		watching.Text = list[index].DisplayName
	end
	local function step(dir: number)
		index += dir
		follow()
	end
	local nextButton = Ui.button(Lines.spectate.next, {
		Size = UDim2.fromOffset(170, 38),
		Position = UDim2.new(0.5, 0, 1, -10),
		AnchorPoint = Vector2.new(0.5, 1),
		BackgroundColor3 = C.lavender,
	}, frame, function()
		step(1)
	end)
	Ui.hint(nextButton, Enum.KeyCode.E, Enum.KeyCode.ButtonR1)
	Ui.glyph(Enum.KeyCode.Q, Enum.KeyCode.ButtonL1, { Size = UDim2.fromOffset(0, 22), Position = UDim2.new(0, -8, 0.5, 0), AnchorPoint = Vector2.new(1, 0.5), ZIndex = 5 }, nextButton)

	local function update()
		local mode = player:GetAttribute("Spectating")
		frame.Visible = mode ~= nil
		if mode then
			text.Text = if mode == "out" then Lines.spectate.out else Lines.spectate.night
			follow()
			ContextActionService:BindActionAtPriority("SpectateNext", function(_, state, input)
				if Ui.isModalOpen() then
					return Enum.ContextActionResult.Pass
				end
				if state == Enum.UserInputState.Begin then
					Input.rumble(0.12, 0.035, false)
					step(if input.KeyCode == Enum.KeyCode.Q or input.KeyCode == Enum.KeyCode.ButtonL1 then -1 else 1)
				end
				return Enum.ContextActionResult.Sink
			end, false, 2500, Enum.KeyCode.Q, Enum.KeyCode.E, Enum.KeyCode.ButtonL1, Enum.KeyCode.ButtonR1)
		else
			ContextActionService:UnbindAction("SpectateNext")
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
