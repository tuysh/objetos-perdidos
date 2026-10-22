-- Acción de excavar: clic con la pala en la mano, tecla E, RT con mando o el botón redondo en
-- táctil (los dos últimos activan la herramienta desde client/Hotbar.luau).
local ContextActionService = game:GetService("ContextActionService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Ui = require(ReplicatedStorage.Common.Ui)

local Input = {}
local last = 0

local function dig()
	if Ui.isModalOpen() then
		return
	end
	if os.clock() - last >= 0.2 then
		last = os.clock()
		Remotes.Dig:FireServer()
	end
end

local function hook(child: Instance)
	if child:IsA("Tool") and child.Name == "Pala" and not child:GetAttribute("Hooked") then
		child:SetAttribute("Hooked", true)
		child.Activated:Connect(dig)
	end
end

local function watchCharacter(character: Model)
	character.ChildAdded:Connect(hook)
	for _, child in character:GetChildren() do
		hook(child)
	end
end

function Input.start()
	ContextActionService:BindAction("Dig", function(_, state)
		if state == Enum.UserInputState.Begin then
			dig()
		end
		return Enum.ContextActionResult.Pass -- deja pasar E a los ProximityPrompt del refugio
	end, false, Enum.KeyCode.E)

	local player = Players.LocalPlayer
	if player.Character then
		watchCharacter(player.Character)
	end
	player.CharacterAdded:Connect(watchCharacter)
end

return Input
