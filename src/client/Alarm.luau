-- Alarma roja a pantalla completa cuando la criatura entra al refugio.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local SoundService = game:GetService("SoundService")
local TweenService = game:GetService("TweenService")
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Ui = require(script.Parent.Ui)

local Alarm = {}

function Alarm.start()
	local gui = Ui.screen("Alarm")
	gui.IgnoreGuiInset = true
	gui.DisplayOrder = 50
	local overlay = Ui.new("Frame", {
		Size = UDim2.fromScale(1, 1),
		BackgroundColor3 = Color3.fromRGB(200, 0, 0),
		BackgroundTransparency = 1,
		Active = false,
		Visible = false,
	}, gui)
	local label = Ui.label({
		Size = UDim2.fromScale(0.8, 0.25),
		Position = UDim2.fromScale(0.5, 0.5),
		AnchorPoint = Vector2.new(0.5, 0.5),
		TextColor3 = Color3.new(1, 1, 1),
	}, overlay)
	Ui.new("UIStroke", { Thickness = 3 }, label)
	local sound = Ui.new("Sound", {
		SoundId = "rbxasset://sounds/electronicpingshort.wav",
		PlaybackSpeed = 0.5,
		Volume = 1,
	}, SoundService)

	local token = 0
	Remotes.Alarm.OnClientEvent:Connect(function(text)
		token += 1
		local mine = token
		label.Text = tostring(text)
		overlay.BackgroundTransparency = 0.7
		overlay.Visible = true
		TweenService:Create(
			overlay,
			TweenInfo.new(0.5, Enum.EasingStyle.Sine, Enum.EasingDirection.InOut, 5, true),
			{ BackgroundTransparency = 0.35 }
		):Play()
		task.spawn(function()
			for _ = 1, 12 do
				if token ~= mine then
					return
				end
				sound:Play()
				task.wait(0.5)
			end
		end)
		task.delay(6, function()
			if token == mine then
				overlay.Visible = false
			end
		end)
	end)
end

return Alarm
