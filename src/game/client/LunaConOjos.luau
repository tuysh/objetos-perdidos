--[[
	LunaConOjos — generador de la Luna (EditableMesh).

	Port del LocalScript Descargas/LunaConOjos.client.lua.
	Misma semilla = misma luna (paridad con la vista previa web).

	No lo arranques desde init.client: el pegamento del juego está en Moon.luau
	(visibilidad noche/día, FaseLuna según RedMoon, stare → MoonStare).

	Requisito: Experience Settings → Security → «Allow Mesh / Image APIs».
]]

local AssetService = game:GetService("AssetService")
local Lighting = game:GetService("Lighting")
local RunService = game:GetService("RunService")
local Workspace = game:GetService("Workspace")

local DEFAULTS = {
	Semilla = 317,
	Posicion = Vector3.new(0, 420, -900),
	Radio = 70,
	Fase = "llena", -- el juego manda con workspace.FaseLuna
	Orden = { "creciente", "llena", "roja", "nueva" },
	DuracionFase = 40,
	Transicion = 3.2,
	SeguirConLaCara = true,
	Brillo = 0.8,
	TintarCielo = false, -- DayNight / NightMod ya tiñen; no pelear con ellos
	FrecuenciaMalla = 20,
}

local function makeConfig(opts)
	opts = opts or {}
	local c = table.clone(DEFAULTS)
	for k, v in opts do
		c[k] = v
	end
	return c
end

---------------------------------------------------------------------
-- Utilidades (idénticas a la vista previa)
---------------------------------------------------------------------
local TAU = math.pi * 2
local P31 = 2147483647

local function prng(seed: number): () -> number
	local s = math.floor(math.abs(seed)) % (P31 - 1) + 1
	for _ = 1, 4 do
		s = (s * 48271) % P31
		s = bit32.bxor(s, bit32.rshift(s, 11))
		if s == 0 then
			s = 1
		end
		if s >= P31 then
			s = P31 - 1
		end
	end
	return function()
		s = (s * 48271) % P31
		return (s - 1) / (P31 - 1)
	end
end
local function lerp(a, b, t)
	return a + (b - a) * t
end
local function sstep(a, b, x)
	local t = math.clamp((x - a) / (b - a), 0, 1)
	return t * t * (3 - 2 * t)
end
local function len3(x, y, z)
	return math.sqrt(x * x + y * y + z * z)
end
local function hash2(x, y)
	local s = math.sin(x * 127.1 + y * 311.7) * 43758.5453
	return s - math.floor(s)
end
local function vnoise(x, y)
	local ix, iy = math.floor(x), math.floor(y)
	local fx, fy = x - ix, y - iy
	local ux, uy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
	return lerp(lerp(hash2(ix, iy), hash2(ix + 1, iy), ux), lerp(hash2(ix, iy + 1), hash2(ix + 1, iy + 1), ux), uy)
end
local function hex(h)
	return bit32.band(bit32.rshift(h, 16), 255) / 255, bit32.band(bit32.rshift(h, 8), 255) / 255, bit32.band(h, 255) / 255
end
local function hex3(h)
	local r, g, b = hex(h)
	return { r, g, b }
end
local function mix3(a, b, t)
	return { lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(a[3], b[3], t) }
end
local function norm(p)
	local l = len3(p[1], p[2], p[3])
	return { p[1] / l, p[2] / l, p[3] / l }
end
local function dirYP(yaw, pitch)
	local cp = math.cos(pitch)
	return { math.sin(yaw) * cp, math.sin(pitch), math.cos(yaw) * cp }
end
local function yawOf(d)
	return math.atan2(d[1], d[3])
end
local function pitchOf(d)
	return math.asin(math.clamp(d[2], -1, 1))
end
local function angWrap(a)
	a = (a + math.pi) % TAU
	return a - math.pi
end

---------------------------------------------------------------------
-- Fases
---------------------------------------------------------------------
local CLASES = { "superficie", "crater", "borde", "vena", "lagrima", "goteo", "bocaHonda", "bocaPared", "labio", "carne", "carneBorde" }
local FASES = {
	creciente = {
		bite = 1, melt = 0, pulse = 0, laugh = 0, cry = 0, drip = 0, missing = 0,
		mouth = { w = 0, v0 = -0.42, ku = -0.2, kl = -0.2, o = 0, depth = 0 }, teeth = { 0, 0, 0, 0 },
		open = { E0 = 1 }, openNuevos = 0, hollow = {}, variant = "normal",
		pal = { superficie = 0xf1e7c6, crater = 0xd2c49c, borde = 0xfaf3da, vena = 0xf1e7c6, lagrima = 0xf1e7c6, goteo = 0xf1e7c6, bocaHonda = 0x1a1214, bocaPared = 0x4a2c2c, labio = 0xc79c8f, carne = 0xe5b4a6, carneBorde = 0xb96e6c },
		lid = { 0xe2b3ae, 0xc98b8d, 0xa4525a }, glow = 0xffe6b0, tint = { 0xfff6e6, 0, 0 },
	},
	llena = {
		bite = 0, melt = 0, pulse = 0, laugh = 0, cry = 1, drip = 0, missing = 0,
		mouth = { w = 0.42, v0 = -0.42, ku = -0.55, kl = -0.55, o = 0.05, depth = 0.07 }, teeth = { 0, 0, 0, 0 },
		open = { E1 = 1, E2 = 1 }, openNuevos = 0, hollow = {}, variant = "normal",
		pal = { superficie = 0xe8ecf0, crater = 0xbfc7d3, borde = 0xf6f8fb, vena = 0xe8ecf0, lagrima = 0x9fb0c8, goteo = 0xe8ecf0, bocaHonda = 0x120e16, bocaPared = 0x3b2834, labio = 0xc4979b, carne = 0xe8b8b8, carneBorde = 0xb56a72 },
		lid = { 0xe2b3ae, 0xc98b8d, 0xa4525a }, glow = 0xd8e4ff, tint = { 0xe2eaff, 0, -0.05 },
	},
	roja = {
		bite = 0, melt = 0.45, pulse = 0, laugh = 1, cry = 0, drip = 1, missing = 0,
		mouth = { w = 0.78, v0 = -0.3, ku = 0.35, kl = 0.6, o = 0.42, depth = 0.24 }, teeth = { 0.85, 0.85, 0, 0 },
		open = { E1 = 1, E2 = 1 }, openNuevos = 0, hollow = {}, variant = "sangre",
		pal = { superficie = 0x9c2b28, crater = 0x5e1214, borde = 0xc4463d, vena = 0x4a080e, lagrima = 0x9c2b28, goteo = 0x50080d, bocaHonda = 0x050001, bocaPared = 0x220205, labio = 0x5a0a12, carne = 0x6e161b, carneBorde = 0x3a0408 },
		lid = { 0x9a2e30, 0x6e1a1e, 0x4a0a10 }, glow = 0xff4a34, tint = { 0xffbeb4, -0.02, 0.1 },
	},
	nueva = {
		bite = 0, melt = 1, pulse = 1, laugh = 1.4, cry = 0, drip = 0.6, missing = 1,
		mouth = { w = 1.15, v0 = -0.24, ku = 0.45, kl = 0.78, o = 0.56, depth = 0.32 }, teeth = { 1, 1, 1, 1 },
		open = { E1 = 1 }, openNuevos = 1, hollow = { E1 = 1 }, variant = "normal",
		pal = { superficie = 0x3b3742, crater = 0x24212a, borde = 0x575263, vena = 0x6e2e4c, lagrima = 0x3b3742, goteo = 0x15111a, bocaHonda = 0x000000, bocaPared = 0x34101c, labio = 0x6e3044, carne = 0x46222f, carneBorde = 0x7a2c42 },
		lid = { 0x4a2a3a, 0x3a1e2c, 0x2a0e1a }, glow = 0x6a4a8a, tint = { 0xc8bed7, -0.06, -0.2 },
	},
}

local function mouthQ(M, u, v)
	if M.w <= 0.001 then
		return -1
	end
	local U = M.v0 + M.ku * u * u
	local Lo = M.v0 + M.kl * u * u - M.o * (1 - (u / M.w) * (u / M.w))
	return math.min(U - v, v - Lo, M.w - math.abs(u))
end
local function mouthCorner(M)
	if M.w <= 0.001 or M.o <= 0 then
		return M.w
	end
	local den = (M.kl - M.ku) + M.o / (M.w * M.w)
	return if den > 0 then math.min(M.w, math.sqrt(M.o / den)) else M.w
end

---------------------------------------------------------------------
-- Generador por semilla (sólo doubles: igual que la vista previa)
---------------------------------------------------------------------
local IRIS = {
	{ inner = 0xb39d76, outer = 0x7d8994, limbal = 0x22262d }, { inner = 0x7a4a26, outer = 0x47301f, limbal = 0x160f0a },
	{ inner = 0x9a6b2e, outer = 0x5a6a3a, limbal = 0x1c210e }, { inner = 0xb9c3c8, outer = 0x8f9ca5, limbal = 0x56606a, cataract = true },
	{ inner = 0xa7b07a, outer = 0x4f7f78, limbal = 0x14302c }, { inner = 0xd19a3a, outer = 0x9a5a1c, limbal = 0x2a1606 },
	{ inner = 0x3a2618, outer = 0x1e140e, limbal = 0x070504 },
}
local NEW_TEMPER = { "nervioso", "317", "nunca", "lento" }
local TEMPER = { nunca = { 0.80, 0.46, 0.05 }, lento = { 0.36, 0.30, 0.12 }, nervioso = { 0.62, 0.50, 0.24 }, ["317"] = { 0.22, 0.24, 0.1 } }

local function generarLuna(seed: number)
	local R = prng(seed)
	local craters, bumps, drips, slots, teeth = {}, {}, {}, {}, {}
	local nC = 14 + math.floor(R() * 8)
	for _ = 1, nC do
		local a, b, c, e = R(), R(), R(), R()
		table.insert(craters, { d = dirYP((a * 2 - 1) * math.pi, math.asin(b * 2 - 1)), rho = 0.05 + c * c * 0.26, depth = 0.025 + e * 0.045 })
	end
	for _ = 1, 9 do
		local a, b, c, e = R(), R(), R(), R()
		local w = 0.45 + e * 0.4
		table.insert(bumps, { d = dirYP((a * 2 - 1) * math.pi, math.asin(b * 2 - 1)), amp = (c - 0.5) * 0.13, w2 = w * w })
	end
	local nD = 6 + math.floor(R() * 4)
	for _ = 1, nD do
		local a, b, c = R(), R(), R()
		table.insert(drips, { yaw = (a * 2 - 1) * 2.6, w = 0.07 + b * 0.12, len = 0.25 + c * 0.55 })
	end
	table.insert(slots, { id = "E0", yaw = -0.72, pitch = 0.10, R = 0.20, blink = "nunca", pupil = 0.07, iris = { inner = 0xc9d3dc, outer = 0x8fa3b8, limbal = 0x2d3a4a }, black = false, roll = 0 })
	table.insert(slots, { id = "E1", yaw = -0.38, pitch = 0.22, R = 0.19, blink = "lento", pupil = 0.12, iris = { inner = 0xa9b4bf, outer = 0x5f7389, limbal = 0x1d2632 }, black = false, roll = 0 })
	table.insert(slots, { id = "E2", yaw = 0.33, pitch = 0.27, R = 0.145, blink = "nervioso", pupil = 0.16, iris = { inner = 0x9a7b4f, outer = 0x5b4a33, limbal = 0x1a120a }, black = false, roll = 0 })
	for _, s in slots do
		s.d = dirYP(s.yaw, s.pitch)
	end
	local MN = FASES.nueva.mouth
	local nNew = 8 + math.floor(R() * 3)
	local tries = 0
	while #slots < 3 + nNew and tries < 300 do
		tries += 1
		local a, b, c = R(), R(), R()
		local yaw, pitch, Re = (a * 2 - 1) * 1.1, -0.72 + b * 1.55, 0.07 + c * c * 0.13
		if mouthQ(MN, yaw, pitch) <= -(Re * 1.25 + 0.05) then
			local d = dirYP(yaw, pitch)
			local ok = true
			for _, s in slots do
				local dx, dy, dz = d[1] - s.d[1], d[2] - s.d[2], d[3] - s.d[3]
				if math.sqrt(dx * dx + dy * dy + dz * dz) < (Re + s.R) * 1.25 + 0.03 then
					ok = false
					break
				end
			end
			if ok then
				local i1, i2, i3, i4, i5 = R(), R(), R(), R(), R()
				table.insert(slots, {
					id = "N" .. #slots, yaw = yaw, pitch = pitch, d = d, R = Re,
					iris = IRIS[math.floor(i1 * #IRIS) + 1], black = i2 < 0.3,
					blink = NEW_TEMPER[math.floor(i3 * 4) + 1],
					roll = if i4 < 0.4 then (i5 - 0.5) * 3.0 else (i5 - 0.5) * 0.5,
					pupil = 0.06 + i5 * 0.2, nuevo = true,
				})
			end
		end
	end
	local rows = { { 13, 0.13 }, { 11, 0.115 }, { 10, 0.1 }, { 9, 0.085 } }
	for ri, row in rows do
		local n, base = row[1], row[2]
		for i = 0, n - 1 do
			local a, b, c, e = R(), R(), R(), R()
			table.insert(teeth, {
				row = ri - 1, f = -0.9 + 1.8 * (i + 0.5) / n + (a - 0.5) * 0.05, size = base * (0.8 + b * 0.5),
				crook = (c - 0.5) * (if ri >= 3 then 1.0 else 0.45), missing = ri < 3 and e < 0.18,
			})
		end
	end
	return { seed = seed, craters = craters, bumps = bumps, drips = drips, slots = slots, teeth = teeth }
end

local function rBase(L, d)
	local r = 1 + 0.04 * d[2] * d[2]
	for _, b in L.bumps do
		local dx, dy, dz = d[1] - b.d[1], d[2] - b.d[2], d[3] - b.d[3]
		r += b.amp * math.exp(-(dx * dx + dy * dy + dz * dz) / b.w2)
	end
	for _, c in L.craters do
		local dx, dy, dz = d[1] - c.d[1], d[2] - c.d[2], d[3] - c.d[3]
		local dd = math.sqrt(dx * dx + dy * dy + dz * dz)
		if dd < c.rho * 1.7 then
			if dd < c.rho then
				r -= c.depth * (1 - (dd / c.rho) * (dd / c.rho))
			end
			local k = (dd - c.rho) / (0.28 * c.rho)
			r += c.depth * 0.45 * math.exp(-k * k)
		end
	end
	return r
end
local function craterClass(L, d)
	local best = 0
	for _, c in L.craters do
		local dx, dy, dz = d[1] - c.d[1], d[2] - c.d[2], d[3] - c.d[3]
		local dd = math.sqrt(dx * dx + dy * dy + dz * dz)
		if dd < c.rho * 0.8 then
			return 1
		end
		if dd < c.rho * 1.2 then
			best = 2
		end
	end
	return best
end
local function dripBase(L, yaw, pitch)
	local k = sstep(-0.15, -1.05, pitch)
	if k <= 0 then
		return 0
	end
	local s = 0
	for _, dr in L.drips do
		local a = angWrap(yaw - dr.yaw) / dr.w
		s += dr.len * math.exp(-a * a)
	end
	return math.min(0.9, s) * k * k
end

---------------------------------------------------------------------
-- Malla base: icoesfera refinada alrededor de ojos y boca
---------------------------------------------------------------------
local function icosphere(level)
	local t = (1 + math.sqrt(5)) / 2
	local v = {}
	for _, p in {
		{ -1, t, 0 }, { 1, t, 0 }, { -1, -t, 0 }, { 1, -t, 0 }, { 0, -1, t }, { 0, 1, t },
		{ 0, -1, -t }, { 0, 1, -t }, { t, 0, -1 }, { t, 0, 1 }, { -t, 0, -1 }, { -t, 0, 1 },
	} do
		table.insert(v, norm(p))
	end
	local f = {
		{ 1, 12, 6 }, { 1, 6, 2 }, { 1, 2, 8 }, { 1, 8, 11 }, { 1, 11, 12 }, { 2, 6, 10 }, { 6, 12, 5 }, { 12, 11, 3 }, { 11, 8, 7 }, { 8, 2, 9 },
		{ 4, 10, 5 }, { 4, 5, 3 }, { 4, 3, 7 }, { 4, 7, 9 }, { 4, 9, 10 }, { 5, 10, 6 }, { 3, 5, 12 }, { 7, 3, 11 }, { 9, 7, 8 }, { 10, 9, 2 },
	}
	for _ = 1, level do
		local cache = {}
		local function mid(a, b)
			local k = if a < b then a * 100000 + b else b * 100000 + a
			if cache[k] then
				return cache[k]
			end
			table.insert(v, norm({ (v[a][1] + v[b][1]) / 2, (v[a][2] + v[b][2]) / 2, (v[a][3] + v[b][3]) / 2 }))
			cache[k] = #v
			return #v
		end
		local nf = {}
		for _, fc in f do
			local a, b, c = fc[1], fc[2], fc[3]
			local ab, bc, ca = mid(a, b), mid(b, c), mid(c, a)
			table.insert(nf, { a, ab, ca })
			table.insert(nf, { b, bc, ab })
			table.insert(nf, { c, ca, bc })
			table.insert(nf, { ab, bc, ca })
		end
		f = nf
	end
	return v, f
end

local function nearFeature(L, k, d)
	for _, s in L.slots do
		local dx, dy, dz = d[1] - s.d[1], d[2] - s.d[2], d[3] - s.d[3]
		if dx * dx + dy * dy + dz * dz < (k * s.R) * (k * s.R) then
			return true
		end
	end
	local y, p = yawOf(d), pitchOf(d)
	return d[3] > 0.1 and math.abs(y) < 1.3 and p < 0.42 and p > -0.95
end

local function refine(L, v, f, k)
	local cache = {}
	local function key(a, b)
		return if a < b then a * 100000 + b else b * 100000 + a
	end
	local function mid(a, b)
		local kk = key(a, b)
		if cache[kk] then
			return cache[kk]
		end
		table.insert(v, norm({ (v[a][1] + v[b][1]) / 2, (v[a][2] + v[b][2]) / 2, (v[a][3] + v[b][3]) / 2 }))
		cache[kk] = #v
		return #v
	end
	for _, fc in f do
		local a, b, c = v[fc[1]], v[fc[2]], v[fc[3]]
		if nearFeature(L, k, norm({ a[1] + b[1] + c[1], a[2] + b[2] + c[2], a[3] + b[3] + c[3] })) then
			mid(fc[1], fc[2])
			mid(fc[2], fc[3])
			mid(fc[3], fc[1])
		end
	end
	local function g(a, b)
		return cache[key(a, b)]
	end
	local nf = {}
	for _, fc in f do
		local a, b, c = fc[1], fc[2], fc[3]
		local n = (if g(a, b) then 1 else 0) + (if g(b, c) then 1 else 0) + (if g(c, a) then 1 else 0)
		if n == 0 then
			table.insert(nf, fc)
		elseif n == 3 then
			local ab, bc, ca = g(a, b), g(b, c), g(c, a)
			table.insert(nf, { a, ab, ca })
			table.insert(nf, { b, bc, ab })
			table.insert(nf, { c, ca, bc })
			table.insert(nf, { ab, bc, ca })
		else
			for _ = 1, 3 do
				if n == 1 and g(a, b) then
					break
				end
				if n == 2 and not g(c, a) then
					break
				end
				a, b, c = b, c, a
			end
			if n == 1 then
				local ab = g(a, b)
				table.insert(nf, { a, ab, c })
				table.insert(nf, { ab, b, c })
			else
				local ab, bc = g(a, b), g(b, c)
				table.insert(nf, { ab, b, bc })
				table.insert(nf, { a, ab, bc })
				table.insert(nf, { a, bc, c })
			end
		end
	end
	return nf
end

---------------------------------------------------------------------
-- Deformación (misma función para vértices, dientes y lágrimas)
---------------------------------------------------------------------
local L -- la Luna generada
local S -- estado de fase mezclado
local EYE = {} -- centro y carvado de cada ranura

local function eyeCenters()
	for i, s in L.slots do
		local o = S.open[i]
		local depth = s.R * (0.34 + 1.45 * (1 - o))
		EYE[i] = { o = o, cd = s.rs - depth, rc = s.R * 1.02 * (0.25 + 0.75 * o), R = s.R, d = s.d }
	end
end

local function radial(d, yaw, pitch, r0, t, Mo)
	local r = r0
	if Mo.w > 0.001 and d[3] > 0 then
		local q = mouthQ(Mo, yaw, pitch)
		if q > 0 then
			r -= Mo.depth * sstep(0, 0.07, q)
		else
			local k = q / 0.03
			r += math.clamp(Mo.o * 12, 0, 1) * 0.022 * math.exp(-k * k)
		end
	end
	for _, e in EYE do
		if e.o >= 0.002 then
			local dx, dy, dz = d[1] - e.d[1], d[2] - e.d[2], d[3] - e.d[3]
			local d2 = dx * dx + dy * dy + dz * dz
			if d2 <= 3.6 * e.R * e.R then
				local b = e.cd * (d[1] * e.d[1] + d[2] * e.d[2] + d[3] * e.d[3])
				local disc = b * b - e.cd * e.cd + e.rc * e.rc
				if disc > 0 then
					local t1 = b - math.sqrt(disc)
					if r > t1 then
						r = t1
					end
				end
				local k = (math.sqrt(d2) - 1.12 * e.R) / (0.22 * e.R)
				r += 0.035 * e.R * e.o * math.exp(-k * k)
			end
		end
	end
	return r
end

local function post(x, y, z, drip, n1)
	if S.bite > 0.001 then
		local bcx, rb = lerp(3.2, 0.45, S.bite), 1.12
		local dx = x - bcx
		if dx * dx + y * y + z * z < rb * rb then
			x = bcx - math.sqrt(math.max(0, rb * rb - y * y - z * z)) + 0.035 * n1 * S.bite
		end
		z += S.bite * (0.14 * y * y - 0.05)
	end
	y -= S.melt * drip
	return x, y, z
end

local function surfaceAt(d, t, Mo)
	local yaw, pitch = yawOf(d), pitchOf(d)
	local r = radial(d, yaw, pitch, rBase(L, d), t, Mo)
	return post(d[1] * r, d[2] * r, d[3] * r, dripBase(L, yaw, pitch), 0)
end

---------------------------------------------------------------------
-- Mallas auxiliares (globo, córnea, párpados, colmillo)
---------------------------------------------------------------------
local function symmetricBounds(em, minV: Vector3, maxV: Vector3)
	local e = 0.0005
	for _, p in { -maxV, -minV } do
		local a = em:AddVertex(p)
		local b = em:AddVertex(p + Vector3.new(e, 0, 0))
		local c = em:AddVertex(p + Vector3.new(0, e, 0))
		em:AddTriangle(a, b, c)
	end
end
local function boundsOf(points)
	local mn, mx = Vector3.one * 1e9, -Vector3.one * 1e9
	for _, p in points do
		mn, mx = mn:Min(p), mx:Max(p)
	end
	return mn, mx
end

local function buildEyeballMesh()
	local NR, NS = 32, 40
	local em = AssetService:CreateEditableMesh()
	local vid, uvid, nid, pos = {}, {}, {}, {}
	local function id(j, i)
		return j * (NS + 1) + i + 1
	end
	for j = 0, NR do
		for i = 0, NS do
			local th = math.pi * j / NR
			local ph = TAU * (if j == NR then i + 0.5 else i) / NS
			local p = Vector3.new(math.sin(th) * math.cos(ph), math.sin(th) * math.sin(ph), math.cos(th))
			local rho = 0.5 * math.sqrt(th / math.pi)
			local k = id(j, i)
			pos[k] = p
			vid[k] = em:AddVertex(p)
			uvid[k] = em:AddUV(Vector2.new(0.5 + rho * math.cos(ph), 0.5 - rho * math.sin(ph)))
			nid[k] = em:AddNormal(p)
		end
	end
	local tris = {}
	for j = 0, NR - 1 do
		for i = 0, NS - 1 do
			local a, b, c, d = id(j, i), id(j + 1, i), id(j + 1, i + 1), id(j, i + 1)
			if j == 0 then
				table.insert(tris, { a, b, c })
			elseif j == NR - 1 then
				table.insert(tris, { a, b, d })
			else
				table.insert(tris, { a, b, c })
				table.insert(tris, { a, c, d })
			end
		end
	end
	local probe = tris[math.floor(#tris / 2)]
	local flip = (pos[probe[2]] - pos[probe[1]]):Cross(pos[probe[3]] - pos[probe[1]]):Dot(pos[probe[1]]) < 0
	for _, t in tris do
		local a, b, c = t[1], t[2], t[3]
		if flip then
			b, c = c, b
		end
		local f = em:AddTriangle(vid[a], vid[b], vid[c])
		em:SetFaceUVs(f, { uvid[a], uvid[b], uvid[c] })
		em:SetFaceNormals(f, { nid[a], nid[b], nid[c] })
	end
	return em
end

local function buildCorneaMesh()
	local RC, D, AM, NR, NS = 0.62, 0.47, math.rad(47), 8, 36
	local em = AssetService:CreateEditableMesh()
	local vid, pts = {}, {}
	for j = 0, NR do
		for i = 0, NS do
			local a, b = AM * j / NR, TAU * i / NS
			local p = Vector3.new(RC * math.sin(a) * math.cos(b), RC * math.sin(a) * math.sin(b), D + RC * math.cos(a))
			local k = j * (NS + 1) + i + 1
			vid[k], pts[k] = em:AddVertex(p), p
		end
	end
	local center = Vector3.new(0, 0, D)
	for j = 0, NR - 1 do
		for i = 0, NS - 1 do
			local a = j * (NS + 1) + i + 1
			local b = a + NS + 1
			for _, t in { { a, b, b + 1 }, { a, b + 1, a + 1 } } do
				local x, y, z = t[1], t[2], t[3]
				local p1, p2, p3 = pts[x], pts[y], pts[z]
				if (p2 - p1):Cross(p3 - p1):Dot((p1 + p2 + p3) / 3 - center) < 0 then
					y, z = z, y
				end
				if (pts[y] - pts[x]).Magnitude > 1e-6 and (pts[z] - pts[x]).Magnitude > 1e-6 then
					em:AddTriangle(vid[x], vid[y], vid[z])
				end
			end
		end
	end
	symmetricBounds(em, boundsOf(pts))
	return em
end

-- Párpado: sus colores son tres tonos compartidos (piel, cerca del borde, borde)
-- que se recolorean en cada fase con SetColor.
local function buildLidMesh(rl, s, seed, toneIds)
	local rand = prng(seed)
	local A, B = 5, 18
	local em = AssetService:CreateEditableMesh()
	toneIds = toneIds or {}
	local tones = {}
	for tone = 1, 3 do
		tones[tone] = {}
		for j = 1, 3 do
			local id = em:AddColor(Color3.new(1, 1, 1), 1)
			tones[tone][j] = id
			table.insert(toneIds, { em = em, id = id, tone = tone, jit = 0.95 + (j - 1) * 0.045 })
		end
	end
	local all = {}
	local function tri(p: Vector3, q: Vector3, r: Vector3, tone, outward: Vector3)
		if (q - p):Cross(r - p):Dot(outward) < 0 then
			q, r = r, q
		end
		table.insert(all, p)
		table.insert(all, q)
		table.insert(all, r)
		local f = em:AddTriangle(em:AddVertex(p), em:AddVertex(q), em:AddVertex(r))
		local nid = em:AddNormal()
		em:SetFaceNormals(f, { nid, nid, nid })
		local cid = tones[tone][math.floor(rand() * 3) + 1]
		em:SetFaceColors(f, { cid, cid, cid })
	end
	local ring = {}
	for k = 0, A do
		ring[k] = {}
		for b = 0, B do
			local a = (math.pi / 2) * k / A
			local bb = TAU * (b % B) / B
			local jr = if k == A or k == 0 then 1 else 1 + (hash2(k * 7 + seed, b * 3) - 0.5) * 0.05
			ring[k][b] = Vector3.new(rl * jr * math.sin(a) * math.cos(bb), s * rl * jr * math.cos(a), rl * jr * math.sin(a) * math.sin(bb))
		end
	end
	for k = 0, A - 1 do
		for b = 0, B - 1 do
			local p00, p01, p10, p11 = ring[k][b], ring[k][b + 1], ring[k + 1][b], ring[k + 1][b + 1]
			local tone = if k >= A - 1 then 2 else 1
			if k > 0 then
				tri(p00, p10, p01, tone, (p00 + p10 + p01) / 3)
			end
			tri(p01, p10, p11, tone, (p01 + p10 + p11) / 3)
		end
	end
	local out = Vector3.new(0, -s, 0)
	for b = 0, B - 1 do
		local b0, b1 = TAU * b / B, TAU * (b + 1) / B
		local ri, y = 0.99, -s * 0.03
		local o0, o1 = ring[A][b], ring[A][b + 1]
		local i0 = Vector3.new(ri * math.cos(b0), y, ri * math.sin(b0))
		local i1 = Vector3.new(ri * math.cos(b1), y, ri * math.sin(b1))
		tri(o0, i0, o1, 3, out)
		tri(o1, i0, i1, 3, out)
	end
	symmetricBounds(em, boundsOf(all))
	em:RemoveUnused()
	return em
end

-- Colmillo low-poly: base en y=0, punta en y=1, curvo hacia +z
local function buildFangMesh()
	local N = 5
	local rings = { { 0, 0.34, 0 }, { 0.5, 0.22, 0.05 }, { 0.82, 0.1, 0.1 } }
	local tip = Vector3.new(0, 1, 0.14)
	local em = AssetService:CreateEditableMesh()
	local bone = em:AddColor(Color3.fromHex("e6dcc3"), 1)
	local root = em:AddColor(Color3.fromHex("a8927a"), 1)
	local pts = {}
	local ringPts = {}
	for k, rr in rings do
		ringPts[k] = {}
		for i = 0, N - 1 do
			local a = TAU * i / N + 0.3
			ringPts[k][i] = Vector3.new(math.cos(a) * rr[2], rr[1], math.sin(a) * rr[2] * 0.8 + rr[3])
		end
	end
	local function tri(a: Vector3, b: Vector3, c: Vector3, cid)
		local cen = (a + b + c) / 3
		local axis = Vector3.new(0, cen.Y, cen.Y * 0.14)
		if (b - a):Cross(c - a):Dot(cen - axis) < 0 then
			b, c = c, b
		end
		table.insert(pts, a)
		table.insert(pts, b)
		table.insert(pts, c)
		local f = em:AddTriangle(em:AddVertex(a), em:AddVertex(b), em:AddVertex(c))
		local nid = em:AddNormal()
		em:SetFaceNormals(f, { nid, nid, nid })
		em:SetFaceColors(f, { cid, cid, cid })
	end
	for k = 1, #rings - 1 do
		for i = 0, N - 1 do
			local a, b = ringPts[k][i], ringPts[k][(i + 1) % N]
			local c, d = ringPts[k + 1][i], ringPts[k + 1][(i + 1) % N]
			local cid = if k == 1 then root else bone
			tri(a, c, b, cid)
			tri(b, c, d, cid)
		end
	end
	for i = 0, N - 1 do
		tri(ringPts[3][i], tip, ringPts[3][(i + 1) % N], bone)
	end
	symmetricBounds(em, boundsOf(pts))
	em:RemoveUnused()
	return em
end

---------------------------------------------------------------------
-- Textura del ojo (EditableImage)
---------------------------------------------------------------------
local function eyeTexture(look, S2, seed)
	local rand = prng(seed)
	local buf = buffer.create(S2 * S2 * 4)
	local N = 384
	local f1, f2 = table.create(N), table.create(N)
	for i = 1, N do
		f1[i] = rand()
		f2[i] = rand()
	end
	local function per(arr, x)
		x = x % N
		local i = math.floor(x)
		local f = x - i
		local u = f * f * (3 - 2 * f)
		local a, b = arr[i + 1], arr[(i + 1) % N + 1]
		return a + (b - a) * u
	end
	local ir, ig, ib = hex(look.iris.inner)
	local orr, og, ob = hex(look.iris.outer)
	local lr, lg, lb = hex(look.iris.limbal)
	local scr, scg, scb = hex(look.sclera)
	local ser, seg, seb = hex(look.sclEdge)
	local pr, pg, pb = 0.015, 0.01, 0.015
	if look.cataract then
		pr, pg, pb = hex(0x5d646b)
	end
	local ti, tp = 0.47, look.pupil
	for py = 0, S2 - 1 do
		for px = 0, S2 - 1 do
			local dx, dy = (px + 0.5) / S2 - 0.5, (py + 0.5) / S2 - 0.5
			local rho = math.sqrt(dx * dx + dy * dy)
			local th = math.pi * math.min(1, (2 * rho) ^ 2)
			local ph = math.atan2(-dy, dx)
			local sn = 0.5 * vnoise(ph * 6 + 11, th * 8) + 0.5 * vnoise(ph * 20 + 3, th * 25)
			local k = sstep(0.75, 1.9, th) * 0.9
			local m = 0.94 + 0.08 * sn
			local r, g, b = lerp(scr, ser, k) * m, lerp(scg, seg, k) * m, lerp(scb, seb, k) * m
			local ks = (1 - sstep(ti, ti + 0.25, th)) * 0.35
			r, g, b = lerp(r, scr * 0.78, ks), lerp(g, scg * 0.78, ks), lerp(b, scb * 0.78, ks)
			if th < ti + 0.12 then
				local t = th / ti
				local a = ph / TAU * N
				local warp = 0.6 * math.sin(t * 9 + ph * 3)
				local f = 0.55 * per(f1, a + warp * 4) + 0.45 * per(f2, a * 3 + warp * 9)
				local kk = sstep(0.28, 0.62, t)
				local cr, cg, cb = lerp(ir, orr, kk), lerp(ig, og, kk), lerp(ib, ob, kk)
				local co = math.exp(-((t - 0.4) / 0.07) ^ 2) * 0.6 * f
				cr, cg, cb = lerp(cr, math.min(1, ir * 1.35), co), lerp(cg, math.min(1, ig * 1.35), co), lerp(cb, math.min(1, ib * 1.35), co)
				local crypt = sstep(0.62, 0.82, vnoise(ph * 9 + 3, t * 7))
				local bri = (0.62 + 0.62 * f) * (1 - 0.35 * crypt * sstep(0.3, 0.5, t))
				local kl = sstep(0.78, 1.0, t)
				cr, cg, cb = lerp(cr * bri, lr, kl), lerp(cg * bri, lg, kl), lerp(cb * bri, lb, kl)
				local edge = tp / ti + 0.012 * (per(f1, a * 2) - 0.5)
				local kp = sstep(edge + 0.035, edge - 0.005, t)
				cr, cg, cb = lerp(cr, pr, kp), lerp(cg, pg, kp), lerp(cb, pb, kp)
				if look.cataract then
					local kc = 0.45 * (1 - sstep(0.2, 0.9, t)) + 0.15
					cr, cg, cb = lerp(cr, 0xcc / 255, kc), lerp(cg, 0xd5 / 255, kc), lerp(cb, 0xda / 255, kc)
				end
				local km = sstep(ti + 0.025, ti - 0.02, th)
				r, g, b = lerp(r, cr, km), lerp(g, cg, km), lerp(b, cb, km)
			end
			local o = (py * S2 + px) * 4
			buffer.writeu8(buf, o, math.floor(math.clamp(r, 0, 1) * 255))
			buffer.writeu8(buf, o + 1, math.floor(math.clamp(g, 0, 1) * 255))
			buffer.writeu8(buf, o + 2, math.floor(math.clamp(b, 0, 1) * 255))
			buffer.writeu8(buf, o + 3, 255)
		end
		if py % 24 == 0 then
			task.wait()
		end
	end
	local vr, vg, vb = hex(look.vein)
	local function stamp(th, ph, w, al)
		local rho = 0.5 * math.sqrt(th / math.pi)
		local cx, cy = (0.5 + rho * math.cos(ph)) * S2, (0.5 - rho * math.sin(ph)) * S2
		local rp = math.max(0.55, w * S2 * rho / math.max(0.2, math.sin(th)))
		local rad = math.ceil(rp + 1)
		for y = math.floor(cy) - rad, math.floor(cy) + rad do
			for x = math.floor(cx) - rad, math.floor(cx) + rad do
				if x >= 0 and y >= 0 and x < S2 and y < S2 then
					local d = math.sqrt((x + 0.5 - cx) ^ 2 + (y + 0.5 - cy) ^ 2)
					if d <= rp + 0.5 then
						local kk = al * math.clamp(rp + 0.5 - d, 0, 1) * (1 - 0.45 * d / (rp + 0.5))
						local o = (y * S2 + x) * 4
						buffer.writeu8(buf, o, math.floor(lerp(buffer.readu8(buf, o), vr * 255, kk)))
						buffer.writeu8(buf, o + 1, math.floor(lerp(buffer.readu8(buf, o + 1), vg * 255, kk)))
						buffer.writeu8(buf, o + 2, math.floor(lerp(buffer.readu8(buf, o + 2), vb * 255, kk)))
					end
				end
			end
		end
	end
	local nV = math.round(10 + 24 * look.blood)
	for _ = 1, nV do
		local a1, a2, a3, a4 = rand(), rand(), rand(), rand()
		local stack = { { 1.55 + a1 * 0.5, a2 * TAU, 0.010 + a3 * 0.013, (a4 - 0.5) * 0.4 } }
		while #stack > 0 do
			local s = table.remove(stack)
			local th, ph, w, m = s[1], s[2], s[3], s[4]
			local steps = 0
			while th > ti + 0.07 and w > 0.0018 and steps < 220 do
				steps += 1
				stamp(th, ph, w, math.min(0.9, 0.5 * (0.4 + 0.6 * look.blood)) * sstep(ti + 0.05, ti + 0.4, th))
				th -= 0.012 * (0.6 + rand() * 0.8)
				m = (m + (rand() - 0.5) * 0.35) * 0.85
				ph += m * 0.02 / math.max(0.3, math.sin(th))
				w *= 0.982
				if rand() < 0.05 and #stack < 6 then
					table.insert(stack, { th, ph, w * 0.75, -m + (rand() - 0.5) })
				end
			end
		end
		task.wait()
	end
	local img = AssetService:CreateEditableImage({ Size = Vector2.new(S2, S2) })
	img:WritePixelsBuffer(Vector2.zero, Vector2.new(S2, S2), buf)
	return img
end

local function eyeLooks(s)
	local size = if s.R >= 0.18 then 512 elseif s.R >= 0.12 then 384 elseif s.R >= 0.08 then 256 else 192
	local normal
	if s.black then
		normal = { iris = s.iris, sclera = 0x17121c, sclEdge = 0x2a1424, vein = 0x5a1020, blood = 0.6, pupil = s.pupil }
	else
		normal = {
			iris = s.iris, cataract = s.iris.cataract == true,
			sclera = if s.nuevo then 0xd9cfa6 else 0xeee5d8, sclEdge = if s.nuevo then 0xb98e6a else 0xd8a69c,
			vein = 0x9e2733, blood = if s.nuevo then 0.9 else 0.55, pupil = s.pupil,
		}
	end
	local out = { size = size, normal = normal }
	if s.id == "E1" or s.id == "E2" then
		out.sangre = { iris = { inner = 0x8a1010, outer = 0x3a0505, limbal = 0x100000 }, sclera = 0xe6aaa0, sclEdge = 0xb8584e, vein = 0x8a0d18, blood = 1.6, pupil = s.pupil * 0.6 }
	end
	return out
end

---------------------------------------------------------------------
-- Estados de fase
---------------------------------------------------------------------
local function phaseState(name)
	local F = FASES[name]
	local open, hollow = {}, {}
	for i, s in L.slots do
		open[i] = F.open[s.id] or (if s.nuevo then F.openNuevos else 0)
		hollow[i] = F.hollow[s.id] or 0
	end
	local pal = {}
	for _, c in CLASES do
		pal[c] = hex3(F.pal[c])
	end
	local mouth = {}
	for k, v in F.mouth do
		mouth[k] = v
	end
	return {
		name = name, bite = F.bite, melt = F.melt, pulse = F.pulse, laugh = F.laugh, cry = F.cry, drip = F.drip, missing = F.missing,
		mouth = mouth, teeth = table.clone(F.teeth), open = open, hollow = hollow, pal = pal, variant = F.variant,
		lid = { hex3(F.lid[1]), hex3(F.lid[2]), hex3(F.lid[3]) }, glow = hex3(F.glow),
		tint = hex3(F.tint[1]), bright = F.tint[2], sat = F.tint[3],
	}
end

local function mixState(A, B, t)
	local function m(a, b)
		return lerp(a, b, t)
	end
	local pal = {}
	for _, c in CLASES do
		pal[c] = mix3(A.pal[c], B.pal[c], t)
	end
	local mo = {}
	for k, v in A.mouth do
		mo[k] = m(v, B.mouth[k])
	end
	local teeth, open, hollow = {}, {}, {}
	for i = 1, 4 do
		teeth[i] = m(A.teeth[i], B.teeth[i])
	end
	for i = 1, #A.open do
		open[i] = m(A.open[i], B.open[i])
		hollow[i] = m(A.hollow[i], B.hollow[i])
	end
	return {
		name = B.name, bite = m(A.bite, B.bite), melt = m(A.melt, B.melt), pulse = m(A.pulse, B.pulse), laugh = m(A.laugh, B.laugh),
		cry = m(A.cry, B.cry), drip = m(A.drip, B.drip), missing = m(A.missing, B.missing),
		mouth = mo, teeth = teeth, open = open, hollow = hollow, pal = pal, variant = if t < 0.5 then A.variant else B.variant,
		lid = { mix3(A.lid[1], B.lid[1], t), mix3(A.lid[2], B.lid[2], t), mix3(A.lid[3], B.lid[3], t) },
		glow = mix3(A.glow, B.glow, t), tint = mix3(A.tint, B.tint, t), bright = m(A.bright, B.bright), sat = m(A.sat, B.sat),
	}
end

----------------------------------------------------------------
local LunaConOjos = {}

-- Una sola luna por cliente (Moon.start lo llama una vez).
local running = false

function LunaConOjos.start(opts)
	if running then
		warn("[LunaConOjos] start() ya se llamó; se ignora la segunda vez.")
		return nil
	end
	running = true
	local CONFIG = makeConfig(opts)

	-----
	-- Construcción
	---------------------------------------------------------------------
	local okApi, apiErr = pcall(function()
		AssetService:CreateEditableMesh():Destroy()
	end)
	if not okApi then
		running = false
		warn("[LunaConOjos] EditableMesh no está disponible. Activa «Allow Mesh / Image APIs» en Experience Settings > Security.", apiErr)
		return nil
	end

	local function hashString(str: string): number
		local h = 7
		for i = 1, #str do
			h = (h * 31 + string.byte(str, i)) % P31
		end
		return h % 1000000
	end
	local seed: number
	if typeof(CONFIG.Semilla) == "number" then
		seed = CONFIG.Semilla
	elseif game.JobId ~= "" then
		seed = hashString(game.JobId) + 7
	else
		seed = Random.new():NextInteger(1, 99999)
	end

	local RAD = CONFIG.Radio
	L = generarLuna(seed)
	for _, s in L.slots do
		s.rs = rBase(L, s.d)
	end

	-- malla de la Luna
	local dirs, faces = icosphere(3)
	faces = refine(L, dirs, faces, 2.2)
	faces = refine(L, dirs, faces, 1.5)
	do
		local a, b, c = dirs[faces[1][1]], dirs[faces[1][2]], dirs[faces[1][3]]
		local ab = { b[1] - a[1], b[2] - a[2], b[3] - a[3] }
		local ac = { c[1] - a[1], c[2] - a[2], c[3] - a[3] }
		local nx, ny, nz = ab[2] * ac[3] - ab[3] * ac[2], ab[3] * ac[1] - ab[1] * ac[3], ab[1] * ac[2] - ab[2] * ac[1]
		if nx * a[1] + ny * a[2] + nz * a[3] < 0 then
			for _, fc in faces do
				fc[2], fc[3] = fc[3], fc[2]
			end
		end
	end
	local NV, NF = #dirs, #faces
	local vr0, vdrip, vyaw, vpitch, vn1, vnp = table.create(NV), table.create(NV), table.create(NV), table.create(NV), table.create(NV), table.create(NV)
	do
		local rn = prng(seed + 4243)
		for i, d in dirs do
			vr0[i] = rBase(L, d)
			vyaw[i] = yawOf(d)
			vpitch[i] = pitchOf(d)
			vdrip[i] = dripBase(L, vyaw[i], vpitch[i])
			vn1[i] = rn() - 0.5
			vnp[i] = rn()
			if i % 300 == 0 then
				task.wait()
			end
		end
	end

	-- clases fijas por cara
	local fcls, fjit, fyaw, fpitch, fcand = table.create(NF), table.create(NF), table.create(NF), table.create(NF), {}
	do
		local rj = prng(seed + 101)
		local s1, s2 = L.slots[2], L.slots[3]
		for k, fc in faces do
			local a, b, c = dirs[fc[1]], dirs[fc[2]], dirs[fc[3]]
			local m = norm({ a[1] + b[1] + c[1], a[2] + b[2] + c[2], a[3] + b[3] + c[3] })
			local y, p = yawOf(m), pitchOf(m)
			fyaw[k], fpitch[k] = y, p
			fjit[k] = math.floor(rj() * 4) + 1
			local cls, best = 0, 1e9
			for i, s in L.slots do
				local dx, dy, dz = m[1] - s.d[1], m[2] - s.d[2], m[3] - s.d[3]
				local dd = math.sqrt(dx * dx + dy * dy + dz * dz) / s.R
				if dd < 1.75 and dd < best then
					best = dd
					cls = if dd < 1.12 then 10 + 2 * (i - 1) else 9 + 2 * (i - 1)
				end
			end
			if cls == 0 then
				for _, s in { s1, s2 } do
					for _, side in { -0.55, 0.6 } do
						local yy = s.yaw + side * s.R + 0.06 * (s.pitch - p)
						if math.abs(y - yy) < 0.032 and p < s.pitch - s.R * 1.05 and p > s.pitch - 0.95 then
							cls = 4
						end
					end
				end
			end
			if cls == 0 and m[3] > -0.3 then
				local f = 0.6 * vnoise(y * 5 + 3.1, p * 5 + 1.7) + 0.4 * vnoise(y * 11 + 9.2, p * 11 + 4.4)
				if math.abs(f - 0.5) < 0.016 then
					cls = 3
				end
			end
			if cls == 0 then
				cls = craterClass(L, m)
			end
			if cls == 0 and dripBase(L, y, p) > 0.06 then
				cls = 5
			end
			fcls[k] = cls
			if m[3] > 0.1 and math.abs(y) < 1.45 and p < 0.45 and p > -1.05 then
				table.insert(fcand, k)
			end
			if k % 400 == 0 then
				task.wait()
			end
		end
	end

	local JIT = { 0.93, 0.98, 1.02, 1.07 }
	local moonEM = AssetService:CreateEditableMesh()
	local vids, fids = table.create(NV), table.create(NF)
	local cids = {} -- cids[cls][jit]
	local nClasses = 9 + 2 * #L.slots
	for cls = 0, nClasses - 1 do
		cids[cls] = {}
		for j = 1, 4 do
			cids[cls][j] = moonEM:AddColor(Color3.new(1, 1, 1), 1)
		end
	end
	for i, d in dirs do
		vids[i] = moonEM:AddVertex(Vector3.new(d[1], d[2], d[3]) * RAD)
	end
	for k, fc in faces do
		local f = moonEM:AddTriangle(vids[fc[1]], vids[fc[2]], vids[fc[3]])
		fids[k] = f
		local nid = moonEM:AddNormal() -- normal propia y automática: sombreado plano que sigue a la deformación
		moonEM:SetFaceNormals(f, { nid, nid, nid })
		local cid = cids[fcls[k]][fjit[k]]
		moonEM:SetFaceColors(f, { cid, cid, cid })
		if k % 500 == 0 then
			task.wait()
		end
	end
	-- caja fija y simétrica: la escala de la pieza no cambia aunque la malla se deforme
	symmetricBounds(moonEM, Vector3.new(-1.75, -1.9, -1.75) * RAD, Vector3.new(1.75, 1.75, 1.75) * RAD)
	moonEM:RemoveUnused()

	local function meshPart(em, name, parent)
		local part = AssetService:CreateMeshPartAsync(Content.fromObject(em), {
			CollisionFidelity = Enum.CollisionFidelity.Box,
			RenderFidelity = Enum.RenderFidelity.Precise,
		})
		part.Name = name
		part.Anchored = true
		part.CanCollide = false
		part.CanQuery = false
		part.CanTouch = false
		part.CastShadow = false
		part.Material = Enum.Material.SmoothPlastic
		part.Color = Color3.new(1, 1, 1)
		part.Parent = parent
		return part
	end

	local model = Instance.new("Model")
	model.Name = "LunaConOjos_" .. seed
	local moonPart = meshPart(moonEM, "Luna", model)

	local highlight
	if CONFIG.Brillo < 1 then
		highlight = Instance.new("Highlight")
		highlight.Adornee = moonPart
		highlight.FillTransparency = CONFIG.Brillo
		highlight.OutlineTransparency = 1
		highlight.DepthMode = Enum.HighlightDepthMode.Occluded
		highlight.Parent = model
	end
	local tintFx
	if CONFIG.TintarCielo then
		tintFx = Lighting:FindFirstChild("LunaTinte") or Instance.new("ColorCorrectionEffect")
		tintFx.Name = "LunaTinte"
		tintFx.Parent = Lighting
	end

	-- ojos
	local eyeballEM, corneaEM = buildEyeballMesh(), buildCorneaMesh()
	local lidTones = {}
	local upperEM = buildLidMesh(1.07, 1, 11, lidTones)
	local lowerEM = buildLidMesh(1.04, -1, 23, lidTones)
	local fangEM = buildFangMesh()

	local eyes = {}
	for i, s in L.slots do
		local Rw = s.R * RAD
		local looks = eyeLooks(s)
		local tex = {}
		for _, variant in { "normal", "sangre" } do
			if looks[variant] then
				local okT, img = pcall(eyeTexture, looks[variant], looks.size, seed * 13 + i * 77 + (if variant == "sangre" then 5000 else 1000))
				if okT then
					tex[variant] = Content.fromObject(img)
				else
					warn("[LunaConOjos] textura del ojo " .. i .. " (" .. variant .. "):", img)
				end
			end
		end
		local ball = meshPart(eyeballEM, "Ojo" .. i, model)
		ball.Size *= Rw
		if tex.normal then
			ball.TextureContent = tex.normal
		end
		local cornea = meshPart(corneaEM, "Cornea" .. i, model)
		cornea.Size *= Rw
		cornea.Material = Enum.Material.Glass
		cornea.Transparency = 0.65
		cornea.Reflectance = 0.35
		local upper = meshPart(upperEM, "ParpadoSup" .. i, model)
		upper.Size *= Rw
		local lower = meshPart(lowerEM, "ParpadoInf" .. i, model)
		lower.Size *= Rw
		local glint = Instance.new("Part")
		glint.Name = "Brillo" .. i
		glint.Shape = Enum.PartType.Ball
		glint.Size = Vector3.one * (Rw * 0.09)
		glint.Material = Enum.Material.Neon
		glint.Color = Color3.new(1, 1, 1)
		glint.Anchored, glint.CanCollide, glint.CanQuery, glint.CanTouch, glint.CastShadow = true, false, false, false, false
		glint.Parent = model
		local T = TEMPER[s.blink]
		local el, az = 0.3, -0.3
		table.insert(eyes, {
			s = s, i = i, Rw = Rw, tex = tex, variant = "normal",
			parts = { ball, cornea, upper, lower, glint }, baseT = { 0, 0.65, 0, 0, 0 }, shown = true,
			ball = ball, glint = glint,
			glintDir = Vector3.new(math.sin(az) * math.cos(el), math.sin(el), math.cos(az) * math.cos(el)).Unit,
			open = { T[1], T[2] }, sac = T[3], dir = Vector3.zAxis, off = Vector2.zero, nextSac = 0, events = {}, nextBlink = 0, twitch = 0,
			rng = Random.new(seed + i),
		})
	end

	-- dientes
	local teethParts = {}
	for k, th in L.teeth do
		local p = meshPart(fangEM, "Diente" .. k, model)
		p.Size *= th.size * RAD
		table.insert(teethParts, { t = th, part = p, shown = true })
	end

	-- gotas (lágrimas y goteo)
	local drops = {}
	for k = 1, 24 do
		local p = Instance.new("Part")
		p.Name = "Gota" .. k
		p.Shape = Enum.PartType.Ball
		p.Material = Enum.Material.Glass
		p.Anchored, p.CanCollide, p.CanQuery, p.CanTouch, p.CastShadow = true, false, false, false, false
		p.Transparency = 1
		p.Size = Vector3.new(0.03, 0.045, 0.03) * RAD
		p.Parent = model
		table.insert(drops, { part = p, alive = false })
	end

	local homeParent = Workspace
	model.Parent = homeParent
	print(string.format("[LunaConOjos] semilla %d · %d triángulos · %d ojos en la luna nueva", seed, NF, #L.slots - 3))

	---------------------------------------------------------------------
	-- Actualización
	---------------------------------------------------------------------
	local function setShown(list, baseT, shown)
		for n, p in list do
			p.Transparency = if shown then baseT[n] else 1
		end
	end

	local function faceColor(cls)
		local P = S.pal
		if cls >= 9 then
			local i = math.floor((cls - 9) / 2) + 1
			local rim = (cls - 9) % 2
			local o, h = S.open[i], S.hollow[i]
			local c = mix3(P.superficie, if rim == 1 then P.carneBorde else P.carne, sstep(0.05, 0.6, o))
			return mix3(c, { 0.01, 0.008, 0.01 }, h * (if rim == 1 then 0.4 else 0.92))
		end
		return P[CLASES[cls + 1]]
	end

	local function updateColors()
		for cls = 0, nClasses - 1 do
			local c = faceColor(cls)
			for j = 1, 4 do
				local k = JIT[j]
				moonEM:SetColor(cids[cls][j], Color3.new(math.clamp(c[1] * k, 0, 1), math.clamp(c[2] * k, 0, 1), math.clamp(c[3] * k, 0, 1)))
			end
		end
		for _, t in lidTones do
			local c = S.lid[t.tone]
			t.em:SetColor(t.id, Color3.new(math.clamp(c[1] * t.jit, 0, 1), math.clamp(c[2] * t.jit, 0, 1), math.clamp(c[3] * t.jit, 0, 1)))
		end
		if highlight then
			highlight.FillColor = Color3.new(S.glow[1], S.glow[2], S.glow[3])
		end
		if tintFx then
			tintFx.TintColor = Color3.new(S.tint[1], S.tint[2], S.tint[3])
			tintFx.Brightness = S.bright
			tintFx.Saturation = S.sat
		end
	end

	local candClass = {}
	local function updateMouthFaces(Mo)
		for _, k in fcand do
			local cls = fcls[k]
			if cls < 9 then
				local q = mouthQ(Mo, fyaw[k], fpitch[k])
				if q > 0.06 then
					cls = 6
				elseif q > 0 then
					cls = 7
				elseif q > -0.03 and Mo.o > 0.02 then
					cls = 8
				end
			end
			if candClass[k] ~= cls then
				candClass[k] = cls
				local cid = cids[cls][fjit[k]]
				moonEM:SetFaceColors(fids[k], { cid, cid, cid })
			end
		end
	end

	-- Vértices que mueve la boca de la fase actual: los únicos que cambian cuando la fase ya está quieta
	local mouthVerts, mouthVids, mouthPositions = {}, {}, {}
	local function rebuildMouthVerts()
		table.clear(mouthVerts)
		table.clear(mouthVids)
		table.clear(mouthPositions)
		local M = S.mouth
		if M.w <= 0.001 then
			return
		end
		local wide = { w = M.w, v0 = M.v0, ku = M.ku, kl = M.kl, o = M.o * 1.3, depth = M.depth }
		for i = 1, NV do
			if dirs[i][3] > 0 and mouthQ(wide, vyaw[i], vpitch[i]) > -0.09 then
				table.insert(mouthVerts, i)
				table.insert(mouthVids, vids[i])
			end
		end
	end
	local bx, by, bz = table.create(NV, 0), table.create(NV, 0), table.create(NV, 0)
	local positions = table.create(NV)
	local batchOk = true
	local function pushPositions(ids, values)
		if batchOk then
			batchOk = pcall(function()
				moonEM:BatchSetValues(ids, values)
			end)
		end
		if not batchOk then
			for k = 1, #ids do
				moonEM:SetPosition(ids[k], values[k])
			end
		end
	end
	local function computeVertex(i, t, Mo)
		local d = dirs[i]
		local r = radial(d, vyaw[i], vpitch[i], vr0[i], t, Mo)
		bx[i], by[i], bz[i] = post(d[1] * r, d[2] * r, d[3] * r, vdrip[i], vn1[i])
	end
	local function updateMesh(t, Mo, full)
		eyeCenters()
		if full then
			for i = 1, NV do
				computeVertex(i, t, Mo)
			end
			rebuildMouthVerts()
		else
			for _, i in mouthVerts do
				computeVertex(i, t, Mo)
			end
		end
		local pulse = S.pulse
		if full or pulse > 0.001 then
			for i = 1, NV do
				local np = vnp[i]
				local pf = (1 + pulse * 0.035 * np * math.sin(t * 2.3 + np * 7)) * RAD
				positions[i] = Vector3.new(bx[i] * pf, by[i] * pf, bz[i] * pf)
			end
			pushPositions(vids, positions)
		else
			for k, i in mouthVerts do
				mouthPositions[k] = Vector3.new(bx[i] * RAD, by[i] * RAD, bz[i] * RAD)
			end
			pushPositions(mouthVids, mouthPositions)
		end
	end

	local function schedule(e, t)
		local r = e.rng
		local function ev(t0, c, h, o)
			table.insert(e.events, { t0 = t0, c = c, h = h, o = o })
		end
		local b = e.s.blink
		if b == "lento" then
			ev(t, 0.35, 0.25, 0.6)
			e.nextBlink = t + 6 + r:NextNumber() * 4
		elseif b == "nervioso" then
			ev(t, 0.06, 0.03, 0.1)
			if r:NextNumber() < 0.5 then
				ev(t + 0.24, 0.06, 0.03, 0.1)
			end
			e.nextBlink = t + 1.2 + r:NextNumber() * 2.3
		elseif b == "317" then
			local tt = t
			for _, g in { 3, 1, 7 } do
				for _ = 1, g do
					ev(tt, 0.07, 0.05, 0.12)
					tt += 0.3
				end
				tt += 0.9
			end
			e.nextBlink = tt + 5
		else
			e.nextBlink = math.huge
		end
	end
	local function blinkAmount(e, t)
		local evs = e.events
		while #evs > 0 and t > evs[1].t0 + evs[1].c + evs[1].h + evs[1].o do
			table.remove(evs, 1)
		end
		local v = evs[1]
		if not v or t < v.t0 then
			return 0
		end
		local d = t - v.t0
		if d < v.c then
			return sstep(0, 1, d / v.c)
		elseif d < v.c + v.h then
			return 1
		end
		return 1 - sstep(0, 1, (d - v.c - v.h) / v.o)
	end

	local function socketLocalCF(s, cd)
		local x, y, z = post(s.d[1] * cd, s.d[2] * cd, s.d[3] * cd, dripBase(L, s.yaw, s.pitch), 0)
		local zf = Vector3.new(s.d[1], s.d[2], s.d[3] + 0.35).Unit
		local xf = Vector3.yAxis:Cross(zf).Unit
		local yf = zf:Cross(xf)
		local cf = CFrame.fromMatrix(Vector3.new(x, y, z) * RAD, xf, yf, zf)
		if s.roll ~= 0 then
			cf *= CFrame.Angles(0, 0, s.roll)
		end
		return cf
	end

	local CLOSED = { w = 0, v0 = 0, ku = 0, kl = 0, o = 0, depth = 0 }
	local function toothCF(th, t, Mo, uc)
		local u = th.f * uc * 0.96
		local upperRow = th.row == 0 or th.row == 2
		local v
		if upperRow then
			v = Mo.v0 + Mo.ku * u * u + 0.012
		else
			v = Mo.v0 + Mo.kl * u * u - Mo.o * (1 - (u / Mo.w) ^ 2) - 0.012
		end
		local d = dirYP(u, v)
		local d2 = dirYP(u, v + (if upperRow then -0.05 else 0.05))
		local x0, y0, z0 = surfaceAt(d, t, Mo)
		local x1, y1, z1 = surfaceAt(d2, t, CLOSED)
		local n = Vector3.new(d[1], d[2], d[3])
		local Y = (Vector3.new(x1 - x0, y1 - y0, z1 - z0).Unit - n * 0.18).Unit
		local X = Y:Cross(n).Unit
		local Z = X:Cross(Y)
		local ext = S.teeth[th.row + 1] * (if th.missing then 1 - S.missing else 1)
		local inset = if th.row >= 2 then 0.05 else 0
		local P = Vector3.new(x0, y0, z0) - n * (0.012 + inset) - Y * (th.size * (1 - ext) * 1.1)
		return CFrame.fromMatrix(P * RAD, X, Y, Z) * CFrame.Angles(0, 0, th.crook), ext
	end

	local VALID = { creciente = true, llena = true, roja = true, nueva = true }
	local function desiredPhase()
		local attr = Workspace:GetAttribute("FaseLuna")
		if typeof(attr) == "string" and VALID[attr] then
			return attr
		end
		if CONFIG.Fase ~= "auto" and VALID[CONFIG.Fase] then
			return CONFIG.Fase
		end
		local now = Workspace:GetServerTimeNow()
		return CONFIG.Orden[math.floor(now / CONFIG.DuracionFase) % #CONFIG.Orden + 1]
	end

	local current = desiredPhase()
	local target = phaseState(current)
	S = target
	local trans = nil
	local moonRot = CFrame.new()
	local lastMesh, colorsDirty = -1, true
	local nextTear, nextDrip = 0, 0
	local tearRng = Random.new(seed)

	local function spawnDrop(kind, t, moonCF, Mo)
		local dr
		for _, x in drops do
			if not x.alive then
				dr = x
				break
			end
		end
		if not dr then
			return
		end
		local d
		if kind == "lagrima" then
			local idx = if tearRng:NextNumber() < 0.5 then 2 else 3
			if S.open[idx] < 0.8 then
				return
			end
			local s = L.slots[idx]
			local side = if tearRng:NextNumber() < 0.5 then -0.55 else 0.6
			d = dirYP(s.yaw + side * s.R, s.pitch - s.R * 1.12)
			dr.part.Color = Color3.fromHex("cfe0ff")
			dr.part.Transparency = 0.25
		else
			local k = L.drips[tearRng:NextInteger(1, #L.drips)]
			if math.abs(k.yaw) > 1.8 then
				return
			end
			d = dirYP(k.yaw, -1.0)
			dr.part.Color = if current == "nueva" then Color3.fromHex("0a0610") else Color3.fromHex("6e0b12")
			dr.part.Transparency = 0.1
		end
		dr.alive, dr.kind, dr.d, dr.onSurface, dr.vel, dr.age, dr.speed = true, kind, d, kind == "lagrima", 0, 0, 0.08
		if kind ~= "lagrima" then
			local x, y, z = surfaceAt(d, t, Mo)
			dr.pos = moonCF:PointToWorldSpace(Vector3.new(x, y, z) * RAD)
		end
	end

	local allParts, allCF = {}, {}
	RunService.RenderStepped:Connect(function(dt)
		if model.Parent == nil then
			return
		end
		dt = math.min(dt, 0.05)
		local t = os.clock()
		local camera = Workspace.CurrentCamera
		local camPos = camera.CFrame.Position

		-- fase
		local want = desiredPhase()
		if want ~= current then
			trans = { from = S, t0 = t }
			current = want
			target = phaseState(want)
		end
		local closeAll = 0
		if trans then
			local k = math.clamp((t - trans.t0) / CONFIG.Transicion, 0, 1)
			S = mixState(trans.from, target, sstep(0, 1, k))
			closeAll = math.sin(math.pi * k) ^ 0.5
			colorsDirty = true
			if k >= 1 then
				trans = nil
				lastMesh = -1 -- un último recálculo con la fase final
			end
		else
			S = target
		end

		local Mo = {}
		for key, v in S.mouth do
			Mo[key] = v
		end
		Mo.o = S.mouth.o * (1 + 0.16 * S.laugh * math.sin(t * 14) + 0.35 * S.cry * math.sin(t * 9))

		-- la Luna te mira con la cara, con retraso
		local base = CONFIG.Posicion
		if CONFIG.SeguirConLaCara then
			local look = CFrame.lookAt(base, base - (camPos - base))
			moonRot = moonRot:Lerp(look - look.Position, 1 - math.exp(-dt * 0.9))
		end
		local sob = math.exp(-(((t % 2.8) - 0.15) ^ 2) / 0.004)
		local bob = math.sin(t * 14) * 0.012 * S.laugh - sob * 0.012 * S.cry + math.sin(t * 0.5) * 0.02
		local roll = 0.28 * S.bite + math.sin(t * 7) * 0.03 * S.laugh
		local moonCF = CFrame.new(base + Vector3.new(0, bob * RAD, 0)) * moonRot * CFrame.Angles(0, 0, roll)

		-- malla
		local animated = trans ~= nil or S.laugh > 0.01 or S.cry > 0.01 or S.pulse > 0.01 or lastMesh < 0
		local meshNow = false
		if animated and t - lastMesh >= 1 / CONFIG.FrecuenciaMalla then
			meshNow = true
			updateMesh(t, Mo, trans ~= nil or lastMesh < 0)
			lastMesh = t
			updateMouthFaces(Mo)
		end
		if colorsDirty then
			updateColors()
			colorsDirty = trans ~= nil
		end
		if not EYE[1] then
			eyeCenters()
		end

		local n = 0
		local function put(p, cf)
			n += 1
			allParts[n] = p
			allCF[n] = cf
		end
		put(moonPart, moonCF)

		-- ojos
		for _, e in eyes do
			local s, i = e.s, e.i
			local o, h = S.open[i], S.hollow[i]
			local show = o > 0.02
			if show ~= e.shown then
				e.shown = show
				setShown(e.parts, e.baseT, show)
			end
			if show then
				local E = EYE[i]
				local socketCF = moonCF * socketLocalCF(s, E.cd)
				local inner = socketCF * CFrame.new(0, 0, -2.6 * h * e.Rw)
				if e.variant ~= S.variant then
					local tx = e.tex[S.variant] or e.tex.normal
					if tx then
						e.ball.TextureContent = tx
					end
					e.variant = S.variant
				end
				if t >= e.nextBlink then
					schedule(e, t)
				end
				if t > e.nextSac then
					local a = e.rng:NextNumber() * TAU
					local r = math.sqrt(e.rng:NextNumber()) * e.sac
					e.off = Vector2.new(math.cos(a) * r, math.sin(a) * r)
					e.nextSac = t + 0.3 + e.rng:NextNumber() * 1.7
				end
				local loc = inner:PointToObjectSpace(camPos).Unit
				local yaw = math.atan2(loc.X, loc.Z) + e.off.X * (1 - S.laugh * 0.3)
				local pitch = math.asin(math.clamp(loc.Y, -1, 1)) + e.off.Y
				if S.laugh > 0.5 and s.nuevo then
					yaw += math.sin(t * 7 + i) * 0.08
				end
				local ang = math.sqrt(yaw * yaw + pitch * pitch)
				if ang > 0.62 then
					yaw, pitch = yaw * 0.62 / ang, pitch * 0.62 / ang
				end
				local wantDir = Vector3.new(math.sin(yaw) * math.cos(pitch), math.sin(pitch), math.cos(yaw) * math.cos(pitch))
				e.dir = e.dir:Lerp(wantDir, 1 - math.exp(-dt * 22)).Unit
				local fwd = e.dir
				local ballCF = inner * CFrame.lookAt(Vector3.zero, -fwd)
				local lp = math.asin(math.clamp(fwd.Y, -1, 1))
				local gAng = math.acos(math.clamp(fwd:Dot(e.glintDir), -1, 1))
				local cdot = 0.47 * math.cos(gAng)
				local rr = if gAng < 0.47 then cdot + math.sqrt(cdot * cdot - 0.2209 + 0.3844) else 1.006
				local b = math.max(blinkAmount(e, t), closeAll)
				if s.blink == "nervioso" and e.twitch <= 0 and e.rng:NextNumber() < dt * 0.25 then
					e.twitch = 0.45
				end
				e.twitch -= dt
				local tw = if e.twitch > 0 then math.sin(t * 70) * 0.05 else 0
				local side = if s.yaw < 0 then 1 else -1
				local up = e.open[1] - 0.14 * S.cry + 0.12 * S.laugh
				local lo = math.max(0.08, e.open[2] - 0.28 * math.min(1, S.laugh))
				local upRot = lerp(-(up + lp * 0.6), 0.12, b)
				local loRot = lerp(lo - lp * 0.35 + tw, 0.06, b)
				put(e.parts[1], ballCF)
				put(e.parts[2], ballCF)
				put(e.parts[3], inner * CFrame.Angles(0, 0, side * 0.34 * S.cry) * CFrame.Angles(upRot, 0, 0))
				put(e.parts[4], inner * CFrame.Angles(loRot, 0, 0))
				put(e.parts[5], if h < 0.5 then inner * CFrame.new(e.glintDir * (rr + 0.004) * e.Rw) else inner)
			end
		end

		-- dientes (se recalculan junto con la malla; cada cuadro sólo siguen a la Luna)
		if meshNow then
			local uc = mouthCorner(Mo)
			for _, tp in teethParts do
				local cf, ext = nil, 0
				if Mo.w >= 0.05 then
					cf, ext = toothCF(tp.t, t, Mo, uc)
				end
				tp.localCF, tp.ext = cf, ext
				local show = ext >= 0.01
				if show ~= tp.shown then
					tp.shown = show
					tp.part.Transparency = if show then 0 else 1
				end
			end
		end
		for _, tp in teethParts do
			if tp.shown and tp.localCF then
				put(tp.part, moonCF * tp.localCF)
			end
		end

		-- lágrimas y goteo
		if S.cry > 0.6 and t > nextTear then
			spawnDrop("lagrima", t, moonCF, Mo)
			nextTear = t + 0.35 + tearRng:NextNumber() * 0.5
		end
		if S.drip > 0.5 and t > nextDrip then
			spawnDrop("goteo", t, moonCF, Mo)
			nextDrip = t + (0.25 + tearRng:NextNumber() * 0.4) / S.drip
		end
		local down = moonCF:VectorToObjectSpace(Vector3.new(0, -1, 0))
		for _, dr in drops do
			if dr.alive then
				dr.age += dt
				if dr.onSurface then
					local d = dr.d
					local dv = down.X * d[1] + down.Y * d[2] + down.Z * d[3]
					local gx, gy, gz = down.X - dv * d[1], down.Y - dv * d[2], down.Z - dv * d[3]
					local gl = len3(gx, gy, gz)
					if gl < 1e-6 then
						gl = 1
					end
					dr.speed = math.min(0.5, dr.speed + dt * 0.18)
					local st = dr.speed * dt / gl
					dr.d = norm({ d[1] + gx * st, d[2] + gy * st, d[3] + gz * st })
					local x, y, z = surfaceAt(dr.d, t, Mo)
					local nn = dr.d
					dr.pos = moonCF:PointToWorldSpace(Vector3.new(x + nn[1] * 0.012, y + nn[2] * 0.012, z + nn[3] * 0.012) * RAD)
					if pitchOf(dr.d) < -0.95 or dr.d[3] < 0.05 then
						dr.onSurface = false
					end
				else
					dr.vel += 2 * RAD * dt
					dr.pos -= Vector3.new(0, dr.vel * dt, 0)
				end
				if dr.age > 9 or dr.pos.Y < base.Y - 6 * RAD then
					dr.alive = false
					dr.part.Transparency = 1
				else
					put(dr.part, CFrame.new(dr.pos))
				end
			end
		end

		for k = n + 1, #allParts do
			allParts[k] = nil
			allCF[k] = nil
		end
		Workspace:BulkMoveTo(allParts, allCF, Enum.BulkMoveMode.FireCFrameChanged)
	end)

	return {
		model = model,
		getPosition = function()
			return CONFIG.Posicion
		end,
		setPosition = function(pos: Vector3)
			CONFIG.Posicion = pos
		end,
		setVisible = function(visible: boolean)
			if visible and model.Parent == nil then
				lastMesh = -1
				colorsDirty = true
			end
			model.Parent = if visible then homeParent else nil
		end,
	}
end

return LunaConOjos
