-- Un apoyo breve y, salvo en tela y goma, una capa de superficie. El clic
-- corto funciona como suela dura. El timbre de vidrio se reserva al reflejo.
local Sfx = require(script.Parent.Sfx)
local Footsteps = {}

-- Tono del apoyo, textura, ganancia relativa al paso, velocidad de la textura.
local floors = {
	grass = {0.86, "step.grass",0.23,0.56},
	sand = {0.98, "dig.empty",0.18,1.45},
	tile = {1.16, "switch",0.19,1.47},
	glass = {1.17, "step.tile",0.036,0.81},
	asphalt = {1.08, "dig.hit",0.10,0.83},
	wood = {0.84, "step.wood",0.20,0.76},
	water = {1.18, "splash",0.19,1.49},
	fabric = {0.73},
	rubber = {0.91},
}

function Footsteps.at(part: BasePart, surface: string, volume: number, near: number, far: number)
	local floor = floors[surface]
	Sfx.at(part,"step.fabric",{
		volume=volume*(if floor[2] then 0.61 else 0.48),speed=floor[1],vary=0.1,min=near,max=far,
	})
	if floor[2] then
		Sfx.at(part,floor[2],{volume=volume*floor[3],speed=floor[4],vary=0.11,min=near,max=far})
	end
end

return Footsteps
