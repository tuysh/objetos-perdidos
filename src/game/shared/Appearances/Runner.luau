-- El corredor: la cosa deformada que cruza corriendo de día (client/Runner.luau la anima).
-- Low-poly: tronco de 5 lados con joroba, cabeza larga y abollada con una boca que no cierra,
-- extremidades de 4 lados con garra. Cada pieza es un Model con pivote en su centro, para
-- moverla entera con PivotTo; los ojos son Parts de neón sueltas.
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local LowPoly = require(ReplicatedStorage.Common.LowPoly)

local RunnerLook = {}

export type Parts = {
	model: Model, -- contiene todo
	torso: Model,
	head: Model,
	eyes: { BasePart },
	limbs: { Model }, -- uno por longitud pedida, centrado (mide `length` en Y)
	sound: BasePart, -- donde poner el sonido
}

local BLACK = Color3.new(0.02, 0.02, 0.02)
local PALE = Color3.fromRGB(235, 228, 215)

local function piece(name: string, parent: Instance): Model
	local m = Instance.new("Model")
	m.Name = name
	m.WorldPivot = CFrame.identity
	m.Parent = parent
	return m
end

function RunnerLook.build(limbLengths: { number }): Parts
	local model = Instance.new("Model")
	model.Name = "Runner"

	local torso = piece("Torso", model)
	local black = { Color = BLACK, Parent = torso }
	LowPoly.frustum(CFrame.identity, 5, 0.45, 0.75, 5.5, black, true)
	LowPoly.blob(CFrame.new(0, 1.6, 0.45), Vector3.new(0.9, 1.6, 0.8), black, { jitter = 0.25, seed = 5 })
	local sound = LowPoly.part({ Name = "Sound", Transparency = 1, Parent = torso }, { Size = Vector3.one, CFrame = CFrame.identity })

	local head = piece("Head", model)
	LowPoly.blob(CFrame.identity, Vector3.new(0.9, 2.6, 0.75), { Color = PALE, Parent = head }, { jitter = 0.2, seed = 9 })
	LowPoly.blob(CFrame.new(0, -0.55, -0.32), Vector3.new(0.45, 0.95, 0.12), { Color = Color3.fromRGB(40, 0, 6), Parent = head }, { detail = "octa" })

	local eyes = {}
	for _, s in { 0.25, 0.18 } do
		table.insert(eyes, LowPoly.part({ Color = Color3.new(1, 1, 1), Material = Enum.Material.Neon, Parent = model }, { Size = Vector3.new(s, s, 0.1) }))
	end

	local limbs = {}
	for i, length in limbLengths do
		local limb = piece("Limb" .. i, model)
		local p = { Color = BLACK, Parent = limb }
		LowPoly.frustum(CFrame.identity, 4, 0.1, 0.2, length, p)
		LowPoly.frustum(CFrame.new(0, -length / 2 - 0.3, 0), 3, 0.01, 0.12, 0.6, p) -- garra
		table.insert(limbs, limb)
	end

	return { model = model, torso = torso, head = head, eyes = eyes, limbs = limbs, sound = sound }
end

return RunnerLook
