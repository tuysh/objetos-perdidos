-- Casa solitaria, siempre lejos: se aleja cuando te acercas (solo cliente).
-- El modelo está en shared/Appearances/DistantHouse.luau.
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local HouseLook = require(ReplicatedStorage.Shared.Appearances.DistantHouse)
local Ground = require(ReplicatedStorage.Shared.Ground)
local player = Players.LocalPlayer

local DistantHouse = {}

local KEEP = Config.MAP_SIZE / 2 + 150 + 120 -- siempre > borde + 150 desde cualquier punto alcanzable
local S = 3 -- escala de la casa
-- Puntos de su planta (centro y esquinas, cerca incluida; ver Appearances/DistantHouse)
local FOOTPRINT = { Vector3.zero, Vector3.new(-18, 0, -22), Vector3.new(18, 0, -22), Vector3.new(-18, 0, 11), Vector3.new(18, 0, 11) }

-- La altura más baja del suelo bajo la casa mirando como `cf`: en una ladera se hunde un poco del
-- lado de arriba en vez de quedar flotando del de abajo. Si el horizonte aún no está, la fórmula.
local function groundUnder(cf: CFrame): number
	local low = math.huge
	for _, o in FOOTPRINT do
		local p = cf:PointToWorldSpace(o * S)
		local hit = workspace:Raycast(Vector3.new(p.X, 600, p.Z), Vector3.new(0, -1200, 0), Ground.params())
		low = math.min(low, if hit then hit.Position.Y else Ground.outerHeightAt(p.X, p.Z))
	end
	return low
end

function DistantHouse.start()
	task.spawn(function()
		local hill = workspace:GetAttribute("HouseHill")
		local waited = 0
		while typeof(hill) ~= "Vector3" and waited < 15 do
			waited += task.wait(0.5)
			hill = workspace:GetAttribute("HouseHill")
		end
		if typeof(hill) ~= "Vector3" then
			hill = Vector3.new(40, 40, -(Config.MAP_SIZE / 2 + 380))
		end

		local model, look = HouseLook.build(S)
		local light, win, figure = look.light, look.window, look.figure
		model.Parent = workspace

		local pos = hill
		local lastFit, fitAt = -math.huge, Vector3.zero

		-- Día: ventana pálida y luz apagada; noche: encendida
		local function lightState()
			local night = workspace:GetAttribute("Phase") == "Night"
			light.Enabled = night
			look.porchLight.Enabled = night
			win.Color = if night then Color3.fromRGB(255, 225, 110) else Color3.fromRGB(235, 228, 190)
			look.attic.Color = if night then Color3.fromRGB(255, 170, 205) else Color3.fromRGB(240, 215, 225)
			look.porchBulb.Color = if night then Color3.fromRGB(255, 236, 190) else Color3.fromRGB(225, 220, 205)
		end
		workspace:GetAttributeChangedSignal("Phase"):Connect(lightState)
		lightState()

		-- Figura en la ventana, una vez por día
		local lastDay = -1
		local function onDay()
			local day = workspace:GetAttribute("DayNumber")
			if day == lastDay then
				return
			end
			lastDay = day
			task.delay(30 + math.random() * 200, function()
				if workspace:GetAttribute("DayNumber") == day and workspace:GetAttribute("Phase") == "Day" then
					figure.Transparency = 0
					task.wait(3)
					figure.Transparency = 1
				end
			end)
		end
		workspace:GetAttributeChangedSignal("DayNumber"):Connect(onDay)
		onDay()

		RunService.RenderStepped:Connect(function()
			local char = player.Character
			local hrp = char and char:FindFirstChild("HumanoidRootPart")
			if not hrp then
				return
			end
			local p = hrp.Position
			if math.max(math.abs(p.X), math.abs(p.Z)) > Config.MAP_SIZE / 2 + 50 then
				return -- alcantarilla / habitación: si no, la casa se iría a miles de studs y no volvería
			end
			local flat = Vector3.new(pos.X - p.X, 0, pos.Z - p.Z)
			if flat.Magnitude < KEEP then
				local d = if flat.Magnitude > 0.01 then flat.Unit else Vector3.new(0, 0, -1)
				pos = Vector3.new(p.X + d.X * KEEP, pos.Y, p.Z + d.Z * KEEP)
			end
			local cf = CFrame.lookAt(pos, Vector3.new(p.X, pos.Y, p.Z))
			-- Se vuelve a apoyar al moverse o cada segundo (gira para mirarte; el horizonte se
			-- construye después de que aparece la casa)
			local now = os.clock()
			if now - lastFit > 1 or (pos - fitAt).Magnitude > 2 then
				pos = Vector3.new(pos.X, groundUnder(cf), pos.Z)
				lastFit, fitAt = now, pos
				cf = CFrame.lookAt(pos, Vector3.new(p.X, pos.Y, p.Z))
			end
			model:PivotTo(cf)
		end)
	end)
end

return DistantHouse
