-- Acción de excavar: tecla E o botón táctil.
local ContextActionService = game:GetService("ContextActionService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Remotes = require(ReplicatedStorage.Shared.Remotes)

local Input = {}
local last = 0

function Input.start()
	ContextActionService:BindAction("Dig", function(_, state)
		if state == Enum.UserInputState.Begin and os.clock() - last >= 0.2 then
			last = os.clock()
			Remotes.Dig:FireServer()
		end
		return Enum.ContextActionResult.Pass -- deja pasar E a los ProximityPrompt del refugio
	end, true, Enum.KeyCode.E)
	ContextActionService:SetTitle("Dig", "Cavar")
	ContextActionService:SetPosition("Dig", UDim2.new(1, -150, 1, -150))
end

return Input
