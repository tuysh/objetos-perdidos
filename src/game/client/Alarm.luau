-- Alarma roja a pantalla completa cuando el hijo va a entrar al refugio o a romper algo
-- (suena la sirena del refugio, si se compró la Alarma).
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local SoundService = game:GetService("SoundService")
local TweenService = game:GetService("TweenService")
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Theme = require(ReplicatedStorage.Common.Theme)
local Ui = require(ReplicatedStorage.Common.Ui)
local Sfx = require(ReplicatedStorage.Common.Sfx)

local Alarm = {}

function Alarm.start()
	local gui = Ui.screen("Alarm", true)
	gui.DisplayOrder = 50
	local overlay = Ui.new("Frame", {
		Size = UDim2.fromScale(1, 1),
		BackgroundColor3 = Color3.fromRGB(200, 0, 20),
		BackgroundTransparency = 1,
		Active = false,
		Visible = false,
	}, gui)
	local label = Ui.label({
		Size = UDim2.fromScale(0.8, 0.2),
		Position = UDim2.fromScale(0.5, 0.5),
		AnchorPoint = Vector2.new(0.5, 0.5),
		TextColor3 = Theme.color.paper,
		FontFace = Theme.font.type,
	}, overlay)
	Ui.new("UIStroke", { Thickness = 3, Color = Theme.color.blood }, label)
	local siren = Sfx.make("alarm", SoundService, { volume = 0.8, looped = false })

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
		siren:Stop()
		siren:Play()
		task.delay(6, function()
			if token == mine then
				overlay.Visible = false
			end
		end)
	end)
end

return Alarm
