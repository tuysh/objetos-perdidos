-- Nubes con ojos (solo cliente): cúmulos blandos que derivan despacio; sus ojos realistas te siguen con la mirada,
-- parpadean, entrecierran y a veces miran a otro lado. De noche se oscurecen y el iris brilla rojo.
local Lighting = game:GetService("Lighting")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Config = require(ReplicatedStorage.Shared.Config)

local Clouds = {}

local COUNT = 14
local RADIUS = math.floor((Config.MAP_SIZE / 2 + Config.WORLD_RADIUS) / 2) -- el mapa es grande: nubes por todo el paisaje
local TINTS = { Color3.fromRGB(255, 255, 255), Color3.fromRGB(255, 238, 245), Color3.fromRGB(255, 248, 230) }
local NIGHT_COLOR = Color3.fromRGB(58, 64, 82)
local SCLERA_DAY, SCLERA_NIGHT = Color3.fromRGB(255, 246, 240), Color3.fromRGB(150, 150, 162)
local RIM_COLOR, VEIN_COLOR = Color3.fromRGB(240, 170, 175), Color3.fromRGB(150, 28, 34)
local IRIS_COLORS = { Color3.fromRGB(110, 70, 40), Color3.fromRGB(135, 105, 50), Color3.fromRGB(70, 120, 170), Color3.fromRGB(70, 130, 85) }
local IRIS_RED, RING_RED = Color3.fromRGB(200, 30, 30), Color3.fromRGB(90, 8, 8)
local MAX_ANGLE = math.rad(38)
local COS_MAX, SIN_MAX = math.cos(MAX_ANGLE), math.sin(MAX_ANGLE)
local STEP = 1 / 30
local rnd = math.random

local function part(shape: Enum.PartType, size: Vector3, color: Color3, parent: Instance, mat: Enum.Material?, transparency: number?): Part
	local p = Instance.new("Part")
	p.Size = size
	if shape == Enum.PartType.Ball and (size.X ~= size.Y or size.Y ~= size.Z) then
		-- Ball fuerza una esfera; una SpecialMesh Sphere sí se aplana con el tamaño del Part
		Instance.new("SpecialMesh", p).MeshType = Enum.MeshType.Sphere
	else
		p.Shape = shape
	end
	p.Color = color
	p.Material = mat or Enum.Material.SmoothPlastic
	p.Transparency = transparency or 0
	p.Anchored = true
	p.CanCollide = false
	p.CanQuery = false
	p.CanTouch = false
	p.CastShadow = false
	p.Parent = parent
	return p
end

local function dir(theta: number, phi: number): Vector3 -- punto sobre la esfera; "adelante" = -Z
	return Vector3.new(math.sin(theta) * math.cos(phi), math.sin(theta) * math.sin(phi), -math.cos(theta))
end

local function makeEye(model: Model, s: number, offX: number, offY: number)
	local R = s / 2
	local ball, cyl, blk = Enum.PartType.Ball, Enum.PartType.Cylinder, Enum.PartType.Block
	local e = {
		s = s, offX = offX, offY = offY, phase = rnd() * 6.28, pd = s * 0.22,
		irisColor = IRIS_COLORS[rnd(#IRIS_COLORS)],
		rim = part(ball, Vector3.one * s * 1.07, RIM_COLOR, model, nil, 0.35),
		sclera = part(ball, Vector3.one * s, SCLERA_DAY, model),
		ring = part(cyl, Vector3.new(s * 0.04, s * 0.58, s * 0.58), Color3.new(), model),
		iris = part(cyl, Vector3.new(s * 0.04, s * 0.5, s * 0.5), Color3.new(), model),
		pupil = part(cyl, Vector3.new(s * 0.04, s * 0.22, s * 0.22), Color3.new(0, 0, 0), model),
		light = part(ball, Vector3.one * s * 0.09, Color3.new(1, 1, 1), model, Enum.Material.Neon),
		up = part(ball, Vector3.one * s * 1.1, Color3.new(1, 1, 1), model),
		low = part(ball, Vector3.one * s * 1.1, Color3.new(1, 1, 1), model),
		veins = {},
	}
	for i = 1, rnd(4, 6) do
		local phi = (i / 6) * 6.28 + rnd() * 0.6
		table.insert(e.veins, {
			part = part(blk, Vector3.new(s * 0.035, s * 0.035, 1), VEIN_COLOR, model),
			a = dir(math.rad(80 + rnd() * 6), phi) * R * 1.06,
			b = dir(math.rad(46 + rnd() * 10), phi + 0.3 + rnd() * 0.3) * R * 1.06,
		})
	end
	return e
end

function Clouds.start()
	local folder = Instance.new("Folder")
	folder.Name = "SkyEyes"
	folder.Parent = workspace
	local clouds = {}
	for _ = 1, COUNT do
		local model = Instance.new("Model")
		model.Parent = folder
		local sc = 0.9 + rnd() * 0.5
		local ax, az = 44 * sc, 28 * sc
		local tint = TINTS[rnd(#TINTS)]
		local puffs = {}
		local function puff(x, y, z, s, flat, tr)
			table.insert(puffs, { p = part(Enum.PartType.Ball, Vector3.new(s, s * flat, s), tint, model, nil, tr), off = Vector3.new(x, y, z) })
		end
		local nb = rnd(5, 6) -- fila baja: más grande, base plana
		for i = 1, nb do
			local t = (i - 1) / (nb - 1) * 2 - 1
			local s = (30 + rnd() * 16) * sc * (1 - 0.25 * math.abs(t))
			puff(t * ax * 0.72, s * 0.31, (rnd() - 0.5) * az * 0.7, s, 0.62, if math.abs(t) < 0.4 then rnd() * 0.08 else 0.15 + rnd() * 0.15)
		end
		for _ = 1, rnd(10, 16) - nb do -- grumos redondeados arriba, más chicos
			local x = (rnd() * 2 - 1) * ax * 0.5
			local s = (18 + rnd() * 14) * sc * (1 - 0.4 * math.abs(x) / ax)
			puff(x, 14 * sc + rnd() * 10 * sc + s * 0.4, (rnd() - 0.5) * az * 0.6, s, 0.85, 0.1 + rnd() * 0.2)
		end
		local eyes = {}
		local n = ({ 1, 1, 2, 2, 3 })[rnd(5)]
		local size = if n == 3 then 12 + rnd() * 3 else 14 + rnd() * 6
		for i = 1, n do
			local k = if n == 1 then 0 elseif n == 2 then i - 1.5 else i - 2
			table.insert(eyes, makeEye(model, size, k * size * 1.3, 12 * sc + (if n == 3 and k == 0 then 4 else 0)))
		end
		local ang = rnd() * math.pi * 2
		local r = math.sqrt(rnd()) * RADIUS
		table.insert(clouds, {
			puffs = puffs, eyes = eyes, tint = tint, ax = ax, az = az,
			pos = Vector3.new(math.cos(ang) * r, rnd(110, 200), math.sin(ang) * r),
			vel = Vector3.new(rnd() - 0.5, 0, rnd() - 0.5).Unit * (1.5 + rnd() * 2),
			nextBlink = os.clock() + rnd() * 5, blinkStart = -1, nextSquint = os.clock() + 5 + rnd() * 15, squintUntil = 0, sq = 0,
			jit = Vector3.zero, nextSacc = 0, awayUntil = 0, snapUntil = 0, awayX = 1, awayY = 0,
		})
	end

	local shade, acc, nextAway = 0, 0, os.clock() + 8 + rnd() * 10
	RunService.RenderStepped:Connect(function(dt)
		acc += dt
		if acc < STEP then
			return
		end
		dt, acc = acc, 0
		local cam = workspace.CurrentCamera
		if not cam then
			return
		end
		local camPos, now = cam.CFrame.Position, os.clock()
		local night = if workspace:GetAttribute("Phase") == "Night" then 1 else 0
		shade += (night - shade) * math.min(1, dt * 0.8)
		local glow = shade > 0.6
		local sun = Lighting:GetSunDirection()
		local scleraColor = SCLERA_DAY:Lerp(SCLERA_NIGHT, shade)
		if now > nextAway then -- una nube mira a otro lado y luego vuelve de golpe
			local c = clouds[rnd(#clouds)]
			c.awayUntil, c.snapUntil = now + 1.5 + rnd() * 2, now + 2.2 + rnd() * 2
			c.awayX, c.awayY = (if rnd() < 0.5 then -1 else 1) * (0.8 + rnd() * 0.4), (rnd() - 0.4) * 0.5
			nextAway = now + 10 + rnd() * 15
		end
		for _, c in clouds do
			c.pos += c.vel * dt
			if math.max(math.abs(c.pos.X), math.abs(c.pos.Z)) > RADIUS then
				c.pos = Vector3.new(-c.pos.X, c.pos.Y, -c.pos.Z) * 0.98 -- reaparece al otro lado
			end
			local col = c.tint:Lerp(NIGHT_COLOR, shade)
			for _, q in c.puffs do
				q.p.CFrame = CFrame.new(c.pos + q.off)
				q.p.Color = col
			end
			-- parpadeo (0.12 s), entrecerrar y sacadas, compartidos por los ojos de la nube
			if now > c.nextBlink then
				c.blinkStart, c.nextBlink = now, now + 3 + rnd() * 4
			end
			if now > c.nextSquint then
				c.squintUntil, c.nextSquint = now + 1 + rnd() * 2, now + 8 + rnd() * 15
			end
			c.sq += ((if now < c.squintUntil then 0.25 else 0) - c.sq) * math.min(1, dt * 6)
			local bt = (now - c.blinkStart) / 0.12
			local lid = math.max(c.sq, if bt < 1 then math.sin(bt * math.pi) else 0)
			if now > c.nextSacc then
				c.jit = Vector3.new(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5) * 0.08
				c.nextSacc = now + 0.3 + rnd() * 2
			end
			local toCam = camPos - c.pos
			local flat = Vector3.new(toCam.X, 0, toCam.Z)
			flat = if flat.Magnitude > 0.01 then flat.Unit else Vector3.xAxis
			local side = flat:Cross(Vector3.yAxis)
			local rr = 1 / math.sqrt((flat.X / c.ax) ^ 2 + (flat.Z / c.az) ^ 2) * 0.95 + 4 -- borde de la nube en esa dirección
			local f0 = Vector3.new(flat.X, math.clamp(toCam.Unit.Y, -0.7, 0.7) * 0.6, flat.Z).Unit
			local away = now < c.awayUntil
			for _, e in c.eyes do
				local s, R = e.s, e.s / 2
				local center = c.pos + flat * rr + side * e.offX + Vector3.new(0, e.offY, 0)
				local cf0 = CFrame.lookAt(center, center + f0)
				local dist = (camPos - center).Magnitude
				local target = (camPos - center) / dist
				target = if away then (f0 + side * c.awayX + Vector3.yAxis * c.awayY).Unit else (target + c.jit).Unit
				local g = if e.g then e.g:Lerp(target, math.min(1, dt * (if now < c.snapUntil then 30 else 7))).Unit else target
				local d = g:Dot(f0)
				if d < COS_MAX then
					local perp = g - f0 * d
					g = f0 * COS_MAX + (if perp.Magnitude > 1e-4 then perp.Unit else side) * SIN_MAX
				end
				e.g = g
				local function disc(p: Part, depth: number)
					p.CFrame = CFrame.lookAt(center + g * R * depth, center + g * (R * depth + 1)) * CFrame.Angles(0, math.pi / 2, 0)
				end
				disc(e.ring, 0.97)
				disc(e.iris, 0.985)
				disc(e.pupil, 1)
				-- pupila: respira y se contrae si la cámara está cerca
				local pd = s * (0.2 + 0.05 * math.sin(now * 0.7 + e.phase)) * (0.55 + 0.45 * math.clamp((dist - 40) / 160, 0, 1))
				e.pd += (pd - e.pd) * math.min(1, dt * 3)
				e.pupil.Size = Vector3.new(s * 0.04, e.pd, e.pd)
				-- brillo húmedo hacia el sol (desaparece de noche)
				local off = sun - g * sun:Dot(g)
				e.light.Position = center + g * R * 1.07 + (if off.Magnitude > 0.05 then off.Unit * 0.13 * s else Vector3.zero)
				e.light.Transparency = shade
				e.rim.Position, e.sclera.Position = center, center
				e.sclera.Color = scleraColor
				e.rim.Color = RIM_COLOR:Lerp(NIGHT_COLOR, shade * 0.6)
				if glow ~= e.glow then
					e.glow = glow
					e.iris.Material = if glow then Enum.Material.Neon else Enum.Material.SmoothPlastic
				end
				e.iris.Color = e.irisColor:Lerp(IRIS_RED, shade)
				e.ring.Color = e.irisColor:Lerp(Color3.new(), 0.5):Lerp(RING_RED, shade) -- Color3 no admite * número
				for _, v in e.veins do
					local a, b = cf0 * v.a, cf0 * v.b -- CFrame * Vector3 ya es punto en el mundo
					v.part.Size = Vector3.new(s * 0.035, s * 0.035, (b - a).Magnitude)
					v.part.CFrame = CFrame.lookAt((a + b) / 2, b)
					v.part.Color = VEIN_COLOR:Lerp(Color3.fromRGB(70, 15, 20), shade)
				end
				-- párpados: bolas del color de la nube que bajan y suben
				e.up.Color, e.low.Color = col, col
				e.up.Position = center + cf0.UpVector * R * (1.95 - 1.8 * lid)
				e.low.Position = center - cf0.UpVector * R * (1.95 - 1.8 * math.min(1, lid * 1.4))
			end
		end
	end)
end

return Clouds
