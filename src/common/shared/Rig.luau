-- Esqueletos para animar (docs/direccion-arte.md, sección 5): huesos invisibles unidos con
-- Motor6D. La forma de cada hueso se construye en su CFrame y se suelda a él (Rig.dress), y
-- Common.Animator mueve los Motor6D en cada cliente: Motor6D.Transform no se replica, así que
-- cada quien anima lo que ve. El servidor solo mueve la raíz (física, MoveTo o PivotTo).
--
--   local neck = Rig.bone(model, "Neck", chest, CFrame.new(0, 1, 0))  -- hueso + articulación
--   local look = Instance.new("Model"); …LowPoly en neck.CFrame…; look.Parent = model
--   Rig.dress(look, neck)
--   model:SetAttribute("Rig", "son")                                  -- quién lo anima
local LowPoly = require(script.Parent.LowPoly)

local Rig = {}

-- Hueso: Part invisible, sin masa ni colisión, unida a `parent` con un Motor6D llamado `joint`
-- (o `name`). `at` es el CFrame del hueso relativo al padre; su origen es el pivote.
function Rig.bone(model: Model, name: string, parent: BasePart, at: CFrame, size: Vector3?, joint: string?): Part
	local bone = Instance.new("Part")
	bone.Name = name
	bone.Size = size or Vector3.one * 0.2
	bone.Transparency = 1
	bone.CanCollide = false
	bone.CanQuery = false
	bone.CanTouch = false
	bone.Massless = true
	bone.Anchored = false
	bone.CFrame = parent.CFrame * at
	local motor = Instance.new("Motor6D")
	motor.Name = joint or name
	motor.Part0 = parent
	motor.Part1 = bone
	motor.C0 = at
	motor.Parent = bone
	bone.Parent = model
	return bone
end

-- Suelda a `bone` la forma que está en `container` (ya colocada donde va).
function Rig.dress(container: Instance, bone: BasePart)
	LowPoly.attach(container, bone)
end

return Rig
