-- Acción de excavar: clic con la pala equipada, tecla E o botón táctil.
local ContextActionService = game:GetService("ContextActionService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Remotes = require(ReplicatedStorage.Shared.Remotes)

local Input = {}
local last = 0

local function dig()
	if os.clock() - last >= 0.2 then
		last = os.clock()
		Remotes.Dig:FireServer()
	end
end

local function watchCharacter(character: Model)
	character.ChildAdded:Connect(function(child)
		if child:IsA("Tool") and child.Name == "Pala" and not child:GetAttribute("Hooked") then
			child:SetAttribute("Hooked", true)
			child.Activated:Connect(dig)
		end
	end)
end

function Input.start()
	ContextActionService:BindAction("Dig", function(_, state)
		if state == Enum.UserInputState.Begin then
			dig()
		end
		return Enum.ContextActionResult.Pass -- deja pasar E a los ProximityPrompt del refugio
	end, true, Enum.KeyCode.E)
	ContextActionService:SetTitle("Dig", "Cavar")
	ContextActionService:SetPosition("Dig", UDim2.new(1, -150, 1, -150))

	local player = Players.LocalPlayer
	if player.Character then
		watchCharacter(player.Character)
	end
	player.CharacterAdded:Connect(watchCharacter)
end

return Input
