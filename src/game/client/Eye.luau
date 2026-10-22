-- Un ojo dibujado para las pantallas de miedo (client/EyeTransition, client/VisionUi). No es un
-- módulo que arranque Boot: se pide con require.
--   Blanco con venas, iris con brillo y párpados curvos: la abertura es donde se cruzan dos
--   círculos grandes (uno con el centro abajo, que hace el párpado de arriba, y otro arriba).
--   Cada círculo es transparente con un borde (UIStroke) enorme del color del fondo: el borde tapa
--   todo lo que queda fuera de él. Por eso el ojo va sobre un fondo liso.
--   Mira a sacudidas (como un ojo de verdad), parpadea y dilata la pupila.
--
--   local eye = Eye.new(padre, ancho, { lid = colorDelFondo })
--   eye:open(1, 0.8)        -- 0 cerrado · 1 abierto, en segundos
--   eye:blink()             eye:dilate(1.8, 0.15)
--   eye.look = Vector2      -- -1..1 hacia dónde mira; nil = mira solo, a sacudidas
--   eye:destroy()
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Ui = require(ReplicatedStorage.Common.Ui)

local Eye = {}
Eye.__index = Eye

export type Options = {
	lid: Color3, -- el color del fondo: los párpados son de ese color
	iris: ColorSequence?, -- de arriba a abajo
	ring: Color3?, -- el borde del iris
	veins: number?, -- cuántas venas rojas
	ratio: number?, -- alto / ancho (0.5)
}

local live: { [any]: boolean } = {}
local rng = Random.new()

local function round(f: Instance)
	Ui.new("UICorner", { CornerRadius = UDim.new(0.5, 0) }, f)
end

function Eye.new(parent: Instance, width: number, o: Options)
	local h = width * (o.ratio or 0.5)
	-- recorta los párpados a su rectángulo: así no tapan lo que está al lado (sin girar el ojo,
	-- porque ClipsDescendants no funciona en marcos girados)
	local root = Ui.new("Frame", {
		Size = UDim2.fromOffset(width, h),
		AnchorPoint = Vector2.new(0.5, 0.5),
		Position = UDim2.fromScale(0.5, 0.5),
		BackgroundColor3 = o.lid,
		BorderSizePixel = 0,
		ClipsDescendants = true,
	}, parent)
	local white = Ui.new("Frame", { Size = UDim2.fromScale(1, 1), BackgroundColor3 = Color3.new(1, 1, 1), BorderSizePixel = 0 }, root)
	round(white)
	Ui.new("UIGradient", { Color = ColorSequence.new(Color3.fromRGB(255, 249, 244), Color3.fromRGB(204, 178, 174)), Rotation = 90 }, white)
	for i = 1, o.veins or 10 do
		local left = i % 2 == 0
		Ui.new("Frame", {
			Size = UDim2.fromOffset(rng:NextNumber(0.12, 0.26) * width, rng:NextInteger(1, 2)),
			AnchorPoint = Vector2.new(if left then 0 else 1, 0.5),
			Position = UDim2.new(if left then 0 else 1, (if left then 1 else -1) * rng:NextNumber(0.02, 0.1) * width, 0.5, rng:NextNumber(-0.25, 0.25) * h),
			Rotation = rng:NextInteger(-30, 30),
			BackgroundColor3 = Color3.fromRGB(176, 30, 34),
			BackgroundTransparency = rng:NextNumber(0.35, 0.65),
			BorderSizePixel = 0,
		}, white)
	end
	local irisSize = h * 0.86
	local iris = Ui.new("Frame", {
		Size = UDim2.fromOffset(irisSize, irisSize),
		AnchorPoint = Vector2.new(0.5, 0.5),
		Position = UDim2.fromScale(0.5, 0.5),
		BackgroundColor3 = Color3.new(1, 1, 1),
		BorderSizePixel = 0,
		ZIndex = 2,
	}, root)
	round(iris)
	Ui.new("UIGradient", {
		Color = o.iris or ColorSequence.new({
			ColorSequenceKeypoint.new(0, Color3.fromRGB(34, 54, 30)),
			ColorSequenceKeypoint.new(0.5, Color3.fromRGB(150, 160, 74)),
			ColorSequenceKeypoint.new(1, Color3.fromRGB(38, 58, 32)),
		}),
		Rotation = 90,
	}, iris)
	Ui.new("UIStroke", { Color = o.ring or Color3.fromRGB(16, 24, 14), Thickness = math.max(2, irisSize * 0.035) }, iris)
	local pupil = Ui.new("Frame", { Size = UDim2.fromScale(0.4, 0.4), AnchorPoint = Vector2.new(0.5, 0.5), Position = UDim2.fromScale(0.5, 0.5), BackgroundColor3 = Color3.new(0, 0, 0), BorderSizePixel = 0, ZIndex = 3 }, iris)
	round(pupil)
	local shine = Ui.new("Frame", { Size = UDim2.fromScale(0.16, 0.16), Position = UDim2.fromScale(0.3, 0.26), BackgroundColor3 = Color3.new(1, 1, 1), BackgroundTransparency = 0.15, BorderSizePixel = 0, ZIndex = 4 }, iris)
	round(shine)
	-- Párpados. Con el ojo abierto, el arco llega casi al borde en el centro (4 % del alto) y a la
	-- mitad del alto en las comisuras: con ese radio la abertura es una almendra.
	local sag = 0.46 * h
	local r = ((width / 2) ^ 2 + sag ^ 2) / (2 * sag)
	local function lid(): Frame
		local f = Ui.new("Frame", { Size = UDim2.fromOffset(2 * r, 2 * r), AnchorPoint = Vector2.new(0.5, 0.5), BackgroundTransparency = 1, ZIndex = 5 }, root)
		round(f)
		Ui.new("UIStroke", { Color = o.lid, Thickness = h * 1.2, ApplyStrokeMode = Enum.ApplyStrokeMode.Border }, f)
		return f
	end
	local top, bottom = lid(), lid() -- `top` hace el párpado de arriba (su centro va abajo)

	local self = setmetatable({
		root = root,
		iris = iris,
		pupil = pupil,
		top = top,
		bottom = bottom,
		h = h,
		w = width,
		r = r,
		look = nil :: Vector2?,
		pos = Vector2.zero,
		target = Vector2.zero,
		nextDart = 0,
		amount = 0,
		token = 0, -- cada open() lo sube: así un parpadeo no reabre un ojo que se mandó cerrar
	}, Eye)
	self:open(0, 0)
	live[self] = true
	return self
end

-- Dónde van los centros de los párpados con el ojo abierto `a` (0..1). El arco de arriba va
-- del 55 % del alto (cerrado: pasa la mitad y se cruza con el otro) al 4 % (abierto).
local function lidPositions(self, a: number): (UDim2, UDim2)
	local h, r = self.h, self.r
	local edge = h * (0.55 - 0.51 * a)
	return UDim2.new(0.5, 0, 0, edge + r), UDim2.new(0.5, 0, 0, h - edge - r)
end

function Eye:open(amount: number, seconds: number, style: Enum.EasingStyle?)
	self.token += 1
	self.amount = amount
	local t, b = lidPositions(self, amount)
	if seconds <= 0 then
		self.top.Position, self.bottom.Position = t, b
		return
	end
	local info = TweenInfo.new(seconds, style or Enum.EasingStyle.Sine, Enum.EasingDirection.InOut)
	TweenService:Create(self.top, info, { Position = t }):Play()
	TweenService:Create(self.bottom, info, { Position = b }):Play()
end

-- Cierra rápido y vuelve a abrir a donde estaba
function Eye:blink(close: number?, reopen: number?)
	local was = self.amount
	self:open(0, close or 0.07, Enum.EasingStyle.Quad)
	local token = self.token
	task.delay((close or 0.07) + 0.04, function()
		if live[self] and self.token == token then
			self:open(was, reopen or 0.14, Enum.EasingStyle.Quad)
		end
	end)
end

-- Pupila: 1 = normal; más = dilatada
function Eye:dilate(k: number, seconds: number)
	local s = 0.4 * k
	TweenService:Create(self.pupil, TweenInfo.new(seconds, Enum.EasingStyle.Back), { Size = UDim2.fromScale(s, s) }):Play()
end

function Eye:destroy()
	live[self] = nil
	self.root:Destroy()
end

-- Todos los ojos vivos, una sola conexión: el iris va hacia donde mira; solo, salta de un punto
-- a otro y se queda quieto (sacudidas), con un temblor chiquito
RunService.RenderStepped:Connect(function(dt)
	local now = os.clock()
	for self in live do
		if self.look then
			self.target = self.look
		elseif now > self.nextDart then
			self.nextDart = now + rng:NextNumber(0.4, 1.6)
			self.target = Vector2.new(rng:NextNumber(-1, 1), rng:NextNumber(-0.7, 0.7))
		end
		self.pos = self.pos:Lerp(self.target, math.min(1, dt * 16))
		local jitter = Vector2.new(math.noise(now * 7, 1.3), math.noise(now * 7, 7.1)) * 0.025
		local p = self.pos + jitter
		self.iris.Position = UDim2.new(0.5, p.X * self.w * 0.24, 0.5, p.Y * self.h * 0.13)
	end
end)

return Eye
