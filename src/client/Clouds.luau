-- Nubes con ojos (solo cliente): derivan despacio, te siguen con la mirada y parpadean. De noche se oscurecen.
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")

local Clouds = {}

local COUNT, RADIUS = 12, 650
local DAY_COLOR, NIGHT_COLOR = Color3.fromRGB(255, 255, 255), Color3.fromRGB(58, 64, 82)
local EYE_DIST = 30

local function ball(size: Vector3, color: Color3, parent: Instance, neon: boolean?): Part
	local p = Instance.new("Part")
	p.Shape = Enum.PartType.Ball
	p.Size = size
	p.Color = color
	p.Material = if neon then Enum.Material.Neon else Enum.Material.SmoothPlastic
	p.Anchored = true
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.CastShadow = false
	p.Parent = parent
	return p
end

function Clouds.start()
	local folder = Instance.new("Folder")
	folder.Name = "SkyEyes"
	folder.Parent = workspace
	local clouds = {}
	for _ = 1, COUNT do
		local model = Instance.new("Model")
		model.Parent = folder
		local puffs = {}
		for i = 1, math.random(5, 9) do
			local s = math.random(26, 48)
			local p = ball(Vector3.new(s, s * 0.7, s), DAY_COLOR, model)
			table.insert(puffs, p)
			p:SetAttribute("ox", (math.random() - 0.5) * 70)
			p:SetAttribute("oy", (math.random() - 0.5) * 10)
			p:SetAttribute("oz", (math.random() - 0.5) * 40)
		end
		local eyes = {}
		local n = math.random(1, 2)
		for e = 1, n do
			local size = math.random(14, 19)
			table.insert(eyes, {
				side = if n == 1 then 0 else (e == 1 and 12 or -12),
				size = size,
				sclera = ball(Vector3.one * size, Color3.new(1, 1, 1), folder),
				iris = ball(Vector3.one * size * 0.55, Color3.fromRGB(30, 34, 48), folder),
				pupil = ball(Vector3.one * size * 0.28, Color3.new(0, 0, 0), folder),
				nextBlink = os.clock() + math.random() * 6,
				blinkEnd = 0,
			})
		end
		local ang = math.random() * math.pi * 2
		local r = math.sqrt(math.random()) * RADIUS
		table.insert(clouds, {
			model = model,
			puffs = puffs,
			eyes = eyes,
			pos = Vector3.new(math.cos(ang) * r, math.random(110, 190), math.sin(ang) * r),
			vel = Vector3.new(math.random() - 0.5, 0, math.random() - 0.5).Unit * (2 + math.random() * 3),
		})
	end

	local night, shade = 0, 0
	local acc = 0
	RunService.RenderStepped:Connect(function(dt)
		acc += dt
		if acc < 0.05 then
			return
		end
		dt, acc = acc, 0
		local cam = workspace.CurrentCamera
		if not cam then
			return
		end
		local now = os.clock()
		night = if workspace:GetAttribute("Phase") == "Night" then 1 else 0
		shade += (night - shade) * math.min(1, dt * 0.8)
		local col = DAY_COLOR:Lerp(NIGHT_COLOR, shade)
		local glow = shade > 0.5
		for _, c in clouds do
			c.pos += c.vel * dt
			if math.max(math.abs(c.pos.X), math.abs(c.pos.Z)) > RADIUS then
				c.pos = Vector3.new(-c.pos.X, c.pos.Y, -c.pos.Z) * 0.98 -- reaparece al otro lado
			end
			for _, p in c.puffs do
				p.CFrame = CFrame.new(c.pos + Vector3.new(p:GetAttribute("ox"), p:GetAttribute("oy"), p:GetAttribute("oz")))
				p.Color = col
			end
			local to = cam.CFrame.Position - c.pos
			local dir = to.Unit
			local flat = Vector3.new(dir.X, 0, dir.Z)
			flat = if flat.Magnitude > 0.01 then flat.Unit else Vector3.xAxis
			local side = flat:Cross(Vector3.yAxis)
			for _, e in c.eyes do
				if now > e.nextBlink then
					e.blinkEnd = now + 0.16
					e.nextBlink = now + 2 + math.random() * 6
				end
				local k = if now < e.blinkEnd then 0.08 else 1
				local center = c.pos + flat * EYE_DIST + side * e.side + Vector3.new(0, 4, 0)
				local look = (cam.CFrame.Position - center).Unit
				local s = e.size
				e.sclera.CFrame = CFrame.new(center)
				e.sclera.Size = Vector3.new(s, s * k, s)
				e.iris.CFrame = CFrame.new(center + look * s * 0.32)
				e.iris.Size = Vector3.new(s * 0.55, s * 0.55 * k, s * 0.55)
				e.pupil.CFrame = CFrame.new(center + look * s * 0.45)
				e.pupil.Size = Vector3.new(s * 0.28, s * 0.28 * k, s * 0.28)
				e.sclera.Color = Color3.new(1, 1, 1):Lerp(Color3.fromRGB(150, 155, 170), shade)
				e.pupil.Material = if glow then Enum.Material.Neon else Enum.Material.SmoothPlastic
				e.pupil.Color = if glow then Color3.fromRGB(150, 15, 15) else Color3.new(0, 0, 0)
			end
		end
	end)
end

return Clouds
