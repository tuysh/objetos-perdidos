-- Fallos sin sentido de la interfaz, raros (uno cada 60-120 s). Nunca bloquean la entrada.
local Players = game:GetService("Players")
local TweenService = game:GetService("TweenService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local WorldCopy = require(ReplicatedStorage.Shared.Story.WorldCopy)
local Ui = require(ReplicatedStorage.Common.Ui)
local Theme = require(ReplicatedStorage.Common.Theme)
local Sfx = require(ReplicatedStorage.Common.Sfx)

local player = Players.LocalPlayer
local Glitches = {}

local gui

local function passive(props: { [string]: any })
	props.Active = false
	props.Interactable = false
	return props
end

local function fadeOut(inst: GuiObject, delay: number, time: number)
	task.wait(delay)
	TweenService:Create(inst, TweenInfo.new(time), { TextTransparency = 1, BackgroundTransparency = 1 }):Play()
	task.wait(time)
	inst:Destroy()
end

local GLITCHES = {
	-- (a) Alguien entró, sin nombre.
	function()
		local toast = Ui.label(passive({ TextColor3 = Color3.new(1, 1, 1),
			Text = WorldCopy.glitchJoin,
			Size = UDim2.fromOffset(300, 32),
			Position = UDim2.new(1, -312, 0, 12),
			BackgroundTransparency = 0.35,
			BackgroundColor3 = Color3.fromRGB(25, 25, 30),
			FontFace = Theme.font.body,
			TextXAlignment = Enum.TextXAlignment.Left,
		}), gui)
		Ui.new("UIPadding", { PaddingLeft = UDim.new(0, 10) }, toast)
		fadeOut(toast, 4, 1)
	end,
	-- (b) La imagen se congela.
	function()
		local frame = Ui.new("Frame", passive({
			Size = UDim2.fromScale(1, 1),
			BackgroundColor3 = Color3.fromRGB(128, 128, 128),
			BackgroundTransparency = 0.25,
			BorderSizePixel = 0,
		}), gui)
		Ui.label(passive({ TextColor3 = Color3.new(1, 1, 1),
			Text = WorldCopy.glitchSignal,
			Size = UDim2.fromScale(0.5, 0.08),
			Position = UDim2.fromScale(0.25, 0.46),
			FontFace = Theme.font.pixel,
		}), frame)
		Sfx.play("static", { volume = 0.5 })
		task.wait(0.6)
		frame:Destroy()
	end,
	-- (c) Un mensaje de chat que no es de nadie.
	function()
		local line = Ui.label(passive({
			Text = WorldCopy.glitchChat,
			Size = UDim2.fromOffset(260, 24),
			Position = UDim2.new(0, 16, 1, -140),
			FontFace = Theme.font.body,
			TextColor3 = Color3.fromRGB(255, 240, 170),
			TextStrokeTransparency = 0.5,
			TextXAlignment = Enum.TextXAlignment.Left,
		}), gui)
		fadeOut(line, 3, 2)
	end,
	-- (d) Un destello de texto en el centro.
	function()
		local words = WorldCopy.glitchFlashes
		local flash = Ui.label(passive({
			Text = words[math.random(#words)],
			Size = UDim2.fromScale(0.6, 0.15),
			Position = UDim2.fromScale(0.2, 0.42),
			TextColor3 = Color3.fromRGB(200, 0, 0),
			FontFace = Theme.font.pixel,
		}), gui)
		Sfx.play("glitch", { volume = 0.5 })
		task.wait(0.15)
		flash:Destroy()
	end,
	-- (e) Tu nombre, dudando de ti.
	function()
		local head = player.Character and player.Character:FindFirstChild("Head")
		if not head then
			return
		end
		local tag = Ui.new("BillboardGui", {
			Size = UDim2.fromOffset(200, 40),
			StudsOffset = Vector3.new(0, 2.5, 0),
			AlwaysOnTop = true,
			Adornee = head,
		}, head)
		Ui.label({ TextColor3 = Color3.new(1, 1, 1), Text = "¿" .. player.DisplayName .. "?", Size = UDim2.fromScale(1, 1), FontFace = Theme.font.title }, tag)
		task.wait(2)
		tag:Destroy()
	end,
}

function Glitches.start()
	gui = Ui.screen("Glitches", true)
	gui.DisplayOrder = 50
	task.spawn(function()
		while true do
			task.wait(math.random(60, 120))
			task.spawn(GLITCHES[math.random(#GLITCHES)])
		end
	end)
end

return Glitches
