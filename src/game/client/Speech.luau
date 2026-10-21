-- Lo que dice Eco en su globo (server/Companion.luau cambia el texto y lo muestra): aquí se
-- escribe letra por letra con su vocecita de juguete. El Eco hueco susurra.
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Sfx = require(ReplicatedStorage.Common.Sfx)

local Speech = {}

local LETTER = 0.035 -- segundos por letra
local VOICE_EVERY = 2 -- una sílaba cada tantas letras

local function watch(gui: BillboardGui)
	local label = gui:WaitForChild("Text", 5)
	if not label or not label:IsA("TextLabel") then
		return
	end
	local head = gui.Parent
	local model = gui:FindFirstAncestorOfClass("Model")
	local token = 0
	local function play()
		token += 1
		local mine = token
		if not gui.Enabled or not head then
			return
		end
		local hollow = model ~= nil and model:FindFirstChildOfClass("Humanoid") == nil
		local text = label.ContentText
		local n = utf8.len(text) or #text
		label.MaxVisibleGraphemes = 0
		task.spawn(function()
			local i = 0
			for _, code in utf8.codes(text) do
				if token ~= mine then
					return
				end
				i += 1
				label.MaxVisibleGraphemes = i
				if i % VOICE_EVERY == 1 and code ~= 32 then
					Sfx.at(head, if hollow then "voice.otro" else "voice.eco", { volume = if hollow then 0.35 else 0.45, vary = 0.08, min = 4, max = 40 })
				end
				task.wait(LETTER)
			end
			if token == mine and i >= n then
				label.MaxVisibleGraphemes = -1
			end
		end)
	end
	label:GetPropertyChangedSignal("Text"):Connect(play)
	gui:GetPropertyChangedSignal("Enabled"):Connect(play)
end

function Speech.start()
	workspace.DescendantAdded:Connect(function(d)
		if d:IsA("BillboardGui") and d.Name == "Speech" then
			task.spawn(watch, d)
		end
	end)
	for _, d in workspace:GetDescendants() do
		if d:IsA("BillboardGui") and d.Name == "Speech" then
			task.spawn(watch, d)
		end
	end
end

return Speech
