-- Traduce los sonidos que sirven para orientarse, sin descubrir el destino.
-- La dirección se calcula al leer el texto, por si el jugador gira la cámara.
local words = require(game:GetService("ReplicatedStorage").Shared.Story.Dream).sounds
local Hints = {enabled=false}
local source,description,expires

function Hints.clear()
	source = nil
end

function Hints.show(part,key)
	if not Hints.enabled then return end
	source,description,expires = part,words[key],os.clock()+2.75
	if part:GetAttribute("Stitch") then description = words.page..description end
end

function Hints.read(pos,front)
	if not source then return nil end
	if not Hints.enabled or os.clock()>=expires or not source:IsDescendantOf(workspace) then
		Hints.clear()
		return nil
	end
	if front.X^2+front.Z^2<0.001 then return description end
	local offset = source.Position-pos
	local side = front.X*offset.Z-front.Z*offset.X
	local forward = front.X*offset.X+front.Z*offset.Z
	local direction = words.close
	if offset.X^2+offset.Z^2>=9 then
		if math.abs(side)>math.abs(forward) then
			direction = if side>0 then words.right else words.left
		else
			direction = if forward>0 then words.front else words.back
		end
	end
	return description.." · "..direction
end

return Hints
