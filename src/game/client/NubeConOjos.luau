--[[
	NubeConOjos — generador de nubes con ojos (EditableMesh).

	Port del LocalScript Descargas/NubeConOjos.client.lua.
	Misma semilla = misma nube (paridad con la vista previa web).

	No lo arranques desde init.client: el pegamento del juego está en Clouds.luau.

	Requisito: Experience Settings → Security → «Allow Mesh / Image APIs».
]]

local AssetService = game:GetService("AssetService")
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local Workspace = game:GetService("Workspace")

local DEFAULTS = {
	Semilla = "servidor", -- número o "servidor"
	Nubes = {
		{ Posicion = Vector3.new(0, 140, -90), Giro = 0, Escala = 1.5 },
	},
	MirarA = "camara", -- "camara" o "personaje"
	RangoMirada = 1200,
	Bamboleo = true,
	ProyectarSombra = true,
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
-- Utilidades (idénticas a la vista previa: misma semilla, misma nube)
---------------------------------------------------------------------
local TAU = math.pi * 2
local P31 = 2147483647

-- Park–Miller con mezcla inicial. Toda la aritmética es exacta en doubles,
-- así que da la misma secuencia que la versión JavaScript.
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
local function smin(a, b, k)
	local h = math.max(k - math.abs(a - b), 0) / k
	return math.min(a, b) - h * h * k * 0.25
end
local function smax(a, b, k)
	return -smin(-a, -b, k)
end
local function norm(p)
	local l = len3(p[1], p[2], p[3])
	return { p[1] / l, p[2] / l, p[3] / l }
end

---------------------------------------------------------------------
-- Generador: forma de la nube y ojos (frente y atrás)
-- Usa sólo números Lua (doubles), nunca Vector3 (float32), para que
-- coincida con la vista previa.
---------------------------------------------------------------------
local IRIS = {
	{ inner = 0xb39d76, outer = 0x7d8994, limbal = 0x22262d }, -- gris lavado
	{ inner = 0x7a4a26, outer = 0x47301f, limbal = 0x160f0a }, -- café
	{ inner = 0x9a6b2e, outer = 0x5a6a3a, limbal = 0x1c210e }, -- avellana
	{ inner = 0xb9c3c8, outer = 0x8f9ca5, limbal = 0x56606a, cataract = true }, -- lechoso
	{ inner = 0xa7b07a, outer = 0x4f7f78, limbal = 0x14302c }, -- verde agua
	{ inner = 0xd19a3a, outer = 0x9a5a1c, limbal = 0x2a1606 }, -- ámbar
	{ inner = 0x3a2618, outer = 0x1e140e, limbal = 0x070504 }, -- casi negro
}
local TEMPER = {
	nunca = { open = { 0.78, 0.44 }, sac = 0.06 },
	lento = { open = { 0.30, 0.27 }, sac = 0.14 },
	nervioso = { open = { 0.60, 0.50 }, sac = 0.26 },
	["317"] = { open = { 0.17, 0.20 }, sac = 0.10 },
}
local TEMPER_LIST = { "lento", "nervioso", "317", "nunca" }
local HEX6 = {
	{ 1, 0 }, { 0.5, 0.8660254037844386 }, { -0.5, 0.8660254037844386 },
	{ -1, 0 }, { -0.5, -0.8660254037844386 }, { 0.5, -0.8660254037844386 },
}

local function cloudRaw(G, x, y, z)
	local d = 1e9
	for _, b in G.blobs do
		d = smin(d, len3(x - b[1], y - b[2], z - b[3]) - b[4], 1.6)
	end
	return smax(d, G.base - y, 1.5)
end

local function cloudSDF(G, x, y, z)
	local d = cloudRaw(G, x, y, z)
	for _, e in G.eyes do
		d = smax(d, -(len3(x - e.cx, y - e.cy, z - e.cz) - e.R * 1.02), e.R * 0.35)
	end
	return d
end

local function grad(G, x, y, z)
	local e = 0.01
	local gx = cloudRaw(G, x + e, y, z) - cloudRaw(G, x - e, y, z)
	local gy = cloudRaw(G, x, y + e, z) - cloudRaw(G, x, y - e, z)
	local gz = cloudRaw(G, x, y, z + e) - cloudRaw(G, x, y, z - e)
	local l = math.sqrt(gx * gx + gy * gy + gz * gz)
	return gx / l, gy / l, gz / l
end

local function tryEye(G, x, y, side, Re)
	local z, hit = 45 * side, false
	for _ = 1, 400 do
		local d = cloudRaw(G, x, y, z)
		if d < 0.004 then
			hit = true
			break
		end
		z -= side * math.max(d * 0.9, 0.01)
		if z * side < -45 then
			break
		end
	end
	if not hit then
		return nil
	end
	local nx, ny, nz = grad(G, x, y, z)
	if nz * side < 0.45 then
		return nil
	end
	if y - Re < G.base + 0.4 then
		return nil
	end
	local k = Re * 0.34
	local cx, cy, cz = x - nx * k, y - ny * k, z - nz * k
	if cloudRaw(G, cx - nx * Re, cy - ny * Re, cz - nz * Re) > -0.75 * Re then
		return nil -- la cuenca no es lo bastante profunda
	end
	local ul = math.sqrt(nz * nz + nx * nx)
	local ux, uy, uz = -nz / ul, 0, nx / ul
	local vx, vy, vz = ny * uz - nz * uy, nz * ux - nx * uz, nx * uy - ny * ux
	for _, cs in HEX6 do -- el borde no debe flotar en el aire
		local s = 1.25 * Re
		local px = cx + (ux * cs[1] + vx * cs[2]) * s
		local py = cy + (uy * cs[1] + vy * cs[2]) * s
		local pz = cz + (uz * cs[1] + vz * cs[2]) * s
		if cloudRaw(G, px, py, pz) > 0.45 * Re then
			return nil
		end
	end
	for _, e in G.eyes do
		if len3(cx - e.cx, cy - e.cy, cz - e.cz) < (Re + e.R) * 1.3 + 0.5 then
			return nil
		end
	end
	return { cx, cy, cz, nx, ny, nz }
end

local function generar(seed: number)
	local R = prng(seed)
	local W = 11 + R() * 5
	local base = -5 + (R() - 0.5) * 1.5
	local blobs = {}
	local n = 5 + math.floor(R() * 4)
	for i = 0, n - 1 do -- cuerpo alargado
		local t = i / (n - 1)
		local edge = 1 - math.abs(2 * t - 1)
		local bx = lerp(-W, W, t) + (R() - 0.5) * 2
		local by = (R() - 0.5) * 2 + edge * 1.2
		local bz = (R() - 0.5) * 3
		local br = lerp(3.6, 8.2, math.sqrt(edge)) * (0.85 + R() * 0.3)
		table.insert(blobs, { bx, by, bz, br })
	end
	local m = 5 + math.floor(R() * 5)
	for _ = 1, m do -- cúmulos de arriba
		local x = (R() * 2 - 1) * W * 0.85
		local edge = 1 - math.abs(x) / W
		local by = 4.5 + edge * 4 + R() * 2
		local bz = (R() - 0.5) * 4
		local br = lerp(2.6, 5.6, edge) * (0.75 + R() * 0.5)
		table.insert(blobs, { x, by, bz, br })
	end
	for _, side in { 1, -1 } do -- panza al frente y atrás
		for _ = 1, 2 do
			local bx = (R() * 2 - 1) * W * 0.5
			local by = -1 + R() * 2
			local bz = side * (2.5 + R() * 1.5)
			local br = 4.5 + R() * 1.5
			table.insert(blobs, { bx, by, bz, br })
		end
	end
	local G = { seed = seed, W = W, base = base, blobs = blobs, eyes = {} }

	local want = {}
	local nF = 3 + math.floor(R() * 3)
	local nB = 2 + math.floor(R() * 3)
	for i = 0, nF - 1 do
		local r = R()
		table.insert(want, { side = 1, R = if i == 0 then 2.6 + r * 0.9 else 0.6 + r * 1.5, main = i == 0 })
	end
	for i = 0, nB - 1 do
		local r = R()
		table.insert(want, { side = -1, R = if i == 0 then 1.9 + r * 0.9 else 0.6 + r * 1.1, main = false })
	end

	for _, w in want do
		local placed, a, Rw = nil, 0, w.R
		while not placed and a < 80 do
			a += 1
			if a == 41 then
				Rw = w.R * 0.8 -- si no cabe, un poco más chico
			end
			local x = (R() * 2 - 1) * W * 0.85
			local y = lerp(base + 1.2, 9, R())
			placed = tryEye(G, x, y, w.side, Rw)
		end
		if placed then
			local blink = if w.main then "nunca" else TEMPER_LIST[math.floor(R() * 4) + 1]
			local iris
			if blink == "317" then
				iris = IRIS[4]
			elseif w.main then
				iris = IRIS[math.floor(R() * 3) + 1]
			else
				iris = IRIS[math.floor(R() * #IRIS) + 1]
			end
			local t = TEMPER[blink]
			local pupil
			if blink == "nunca" then
				pupil = 0.06 + R() * 0.02
			elseif blink == "lento" then
				pupil = 0.24 + R() * 0.08
			else
				pupil = 0.09 + R() * 0.08
			end
			local blood = if w.main then 1 else 0.3 + R() * 0.7
			local o0 = t.open[1] + (R() - 0.5) * 0.06
			local o1 = t.open[2] + (R() - 0.5) * 0.04
			local nx, ny, nz = placed[4], placed[5], placed[6]
			local rz = nz + 0.7 * w.side
			local rl = math.sqrt(nx * nx + ny * ny + rz * rz)
			table.insert(G.eyes, {
				R = Rw,
				side = w.side,
				main = w.main,
				cx = placed[1],
				cy = placed[2],
				cz = placed[3],
				rest = { nx / rl, ny / rl, rz / rl },
				irisR = 0.47,
				pupil = pupil,
				blood = blood,
				open = { o0, o1 },
				blink = blink,
				sac = t.sac,
				iris = iris,
				cataract = iris.cataract == true,
				tex = if Rw >= 2.5 then 512 elseif Rw >= 1.5 then 384 elseif Rw >= 0.9 then 256 else 192,
			})
		end
		task.wait()
	end
	return G
end

---------------------------------------------------------------------
-- Malla de la nube: icoesfera proyectada desde la columna de la nube,
-- refinada sólo alrededor de los ojos (sin grietas)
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

local function project(G, d)
	local ox, oy = d[1] * G.W * 0.7, 1
	local r = 45
	for _ = 1, 400 do
		local s = cloudSDF(G, ox + d[1] * r, oy + d[2] * r, d[3] * r)
		if s < 0.003 then
			break
		end
		r -= math.max(s * 0.8, 0.004)
	end
	return { ox + d[1] * r, oy + d[2] * r, d[3] * r }
end

local function refineNear(G, v, f, k)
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
	for i, fc in f do
		local a, b, c = v[fc[1]], v[fc[2]], v[fc[3]]
		local p = project(G, norm({ a[1] + b[1] + c[1], a[2] + b[2] + c[2], a[3] + b[3] + c[3] }))
		for _, e in G.eyes do
			if len3(p[1] - e.cx, p[2] - e.cy, p[3] - e.cz) < k * e.R then
				mid(fc[1], fc[2])
				mid(fc[2], fc[3])
				mid(fc[3], fc[1])
				break
			end
		end
		if i % 300 == 0 then
			task.wait()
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
-- Construcción de mallas
---------------------------------------------------------------------
-- Algunas versiones recentran la malla en su caja; con una caja simétrica
-- alrededor del origen, el pivote queda donde lo diseñamos (dos triángulos
-- microscópicos e invisibles en las esquinas opuestas).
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

local function addFlatTri(em, va, vb, vc, pa: Vector3, pb: Vector3, pc: Vector3, color: Color3)
	local f = em:AddTriangle(va, vb, vc)
	local nrm = (pb - pa):Cross(pc - pa)
	local nid = em:AddNormal(if nrm.Magnitude > 1e-9 then nrm.Unit else Vector3.yAxis)
	em:SetFaceNormals(f, { nid, nid, nid })
	local cid = em:AddColor(color, 1)
	em:SetFaceColors(f, { cid, cid, cid })
end

local function buildCloudMesh(G, scale)
	local rand = prng(G.seed + 7919)
	local dirs, faces = icosphere(3)
	faces = refineNear(G, dirs, faces, 2.6)
	faces = refineNear(G, dirs, faces, 1.7)

	local P = {}
	for i, d in dirs do
		local p = project(G, d)
		local near = 1
		for _, e in G.eyes do
			near = math.min(near, sstep(1.3 * e.R, 2.6 * e.R, len3(p[1] - e.cx, p[2] - e.cy, p[3] - e.cz)))
		end
		local j = 1 + (rand() - 0.5) * 0.05 * near
		local ox = d[1] * G.W * 0.7
		P[i] = { ox + (p[1] - ox) * j, 1 + (p[2] - 1) * j, p[3] * j }
		if i % 200 == 0 then
			task.wait()
		end
	end

	do -- caras hacia afuera
		local a, b, c = dirs[faces[1][1]], dirs[faces[1][2]], dirs[faces[1][3]]
		local ab = { b[1] - a[1], b[2] - a[2], b[3] - a[3] }
		local ac = { c[1] - a[1], c[2] - a[2], c[3] - a[3] }
		local nx = ab[2] * ac[3] - ab[3] * ac[2]
		local ny = ab[3] * ac[1] - ab[1] * ac[3]
		local nz = ab[1] * ac[2] - ab[2] * ac[1]
		if nx * a[1] + ny * a[2] + nz * a[3] < 0 then
			for _, fc in faces do
				fc[2], fc[3] = fc[3], fc[2]
			end
		end
	end

	local tr, tg, tb = hex(0xf6f0f3)
	local br, bg, bb = hex(0xaaa3bf)
	local fr, fg, fb = hex(0xe6b9b8)
	local rr, rg, rb = hex(0xb46d72)
	local sr, sg, sb = hex(0x93808c)
	local big
	for _, e in G.eyes do
		if e.main then
			big = e
		end
	end

	local em = AssetService:CreateEditableMesh()
	local vids, scaled = {}, {}
	for i, p in P do
		scaled[i] = Vector3.new(p[1], p[2], p[3]) * scale
		vids[i] = em:AddVertex(scaled[i])
	end
	for n, fc in faces do
		local a, b, c = P[fc[1]], P[fc[2]], P[fc[3]]
		local mx, my, mz = (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3, (a[3] + b[3] + c[3]) / 3
		local k = sstep(-6, 6, my)
		local cr, cg, cb = lerp(br, tr, k), lerp(bg, tg, k), lerp(bb, tb, k)
		for _, e in G.eyes do
			local dd = len3(mx - e.cx, my - e.cy, mz - e.cz) / e.R
			local kf = (1 - sstep(1.08, 1.9, dd)) * 0.8
			cr, cg, cb = lerp(cr, fr, kf), lerp(cg, fg, kf), lerp(cb, fb, kf)
			local kr = (1 - sstep(1.0, 1.12, dd)) * 0.7
			cr, cg, cb = lerp(cr, rr, kr), lerp(cg, rg, kr), lerp(cb, rb, kr)
		end
		if big then -- lágrima seca bajo el ojo grande
			local tx = math.abs(mx - big.cx - 0.25 * (big.cy - my)) / big.R
			if mz > 0 and tx < 0.32 and my < big.cy - 0.95 * big.R and my > big.cy - 4.2 * big.R then
				local ks = 0.55 * (1 - tx / 0.32) * sstep(big.cy - 4.2 * big.R, big.cy - 1.6 * big.R, my)
				cr, cg, cb = lerp(cr, sr, ks), lerp(cg, sg, ks), lerp(cb, sb, ks)
			end
		end
		local j = 0.96 + rand() * 0.07
		local color = Color3.new(math.clamp(cr * j, 0, 1), math.clamp(cg * j, 0, 1), math.clamp(cb * j, 0, 1))
		addFlatTri(em, vids[fc[1]], vids[fc[2]], vids[fc[3]], scaled[fc[1]], scaled[fc[2]], scaled[fc[3]], color)
		if n % 400 == 0 then
			task.wait()
		end
	end
	symmetricBounds(em, boundsOf(scaled))
	return em, #faces
end

-- Globo ocular unitario: esfera UV con polos en Z, iris en +Z.
-- UV azimutal: el radio en la textura crece con sqrt(θ), así el iris recibe más píxeles.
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

-- Córnea: casquete de esfera r=0.62 centrada en z=0.47 (sobresale del globo)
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

-- Párpado low-poly: domo (s=1 superior, s=-1 inferior) + borde húmedo
local function buildLidMesh(rl, s, seed)
	local rand = prng(seed)
	local A, B = 5, 18
	local base = Color3.fromHex("e2b3ae")
	local near = Color3.fromHex("c98b8d")
	local margin = Color3.fromHex("a4525a")
	local em = AssetService:CreateEditableMesh()
	local all = {}
	local function vary(c: Color3)
		local j = 0.95 + rand() * 0.09
		return Color3.new(math.clamp(c.R * j, 0, 1), math.clamp(c.G * j, 0, 1), math.clamp(c.B * j, 0, 1))
	end
	local function tri(p: Vector3, q: Vector3, r: Vector3, color: Color3, outward: Vector3)
		if (q - p):Cross(r - p):Dot(outward) < 0 then
			q, r = r, q
		end
		table.insert(all, p)
		table.insert(all, q)
		table.insert(all, r)
		addFlatTri(em, em:AddVertex(p), em:AddVertex(q), em:AddVertex(r), p, q, r, vary(color))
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
			local c = if k >= A - 1 then near else base
			if k > 0 then
				tri(p00, p10, p01, c, (p00 + p10 + p01) / 3)
			end
			tri(p01, p10, p11, c, (p01 + p10 + p11) / 3)
		end
	end
	local out = Vector3.new(0, -s, 0)
	for b = 0, B - 1 do
		local b0, b1 = TAU * b / B, TAU * (b + 1) / B
		local ri, y = 0.99, -s * 0.03
		local o0, o1 = ring[A][b], ring[A][b + 1]
		local i0 = Vector3.new(ri * math.cos(b0), y, ri * math.sin(b0))
		local i1 = Vector3.new(ri * math.cos(b1), y, ri * math.sin(b1))
		tri(o0, i0, o1, margin, out)
		tri(o1, i0, i1, margin, out)
	end
	symmetricBounds(em, boundsOf(all))
	return em
end

---------------------------------------------------------------------
-- Textura del ojo (EditableImage)
---------------------------------------------------------------------
local function eyeTexture(e, S, seed)
	local rand = prng(seed)
	local buf = buffer.create(S * S * 4)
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
	local ir, ig, ib = hex(e.iris.inner)
	local orr, og, ob = hex(e.iris.outer)
	local lr, lg, lb = hex(e.iris.limbal)
	local scr, scg, scb = hex(0xeee5d8)
	local ser, seg, seb = hex(0xd8a69c)
	local shr, shg, shb = hex(0xb9b3b6)
	local pr, pg, pb = 0.015, 0.01, 0.015
	if e.cataract then
		pr, pg, pb = hex(0x5d646b)
	end
	local ti, tp = e.irisR, e.pupil

	for py = 0, S - 1 do
		for px = 0, S - 1 do
			local dx, dy = (px + 0.5) / S - 0.5, (py + 0.5) / S - 0.5
			local rho = math.sqrt(dx * dx + dy * dy)
			local th = math.pi * math.min(1, (2 * rho) ^ 2)
			local ph = math.atan2(-dy, dx)
			local sn = 0.5 * vnoise(ph * 6 + 11, th * 8) + 0.5 * vnoise(ph * 20 + 3, th * 25)
			local k = sstep(0.75, 1.9, th) * 0.9
			local m = 0.94 + 0.08 * sn
			local r, g, b = lerp(scr, ser, k) * m, lerp(scg, seg, k) * m, lerp(scb, seb, k) * m
			local ks = (1 - sstep(ti, ti + 0.25, th)) * 0.35
			r, g, b = lerp(r, shr, ks), lerp(g, shg, ks), lerp(b, shb, ks)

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
				if e.cataract then
					local kc = 0.45 * (1 - sstep(0.2, 0.9, t)) + 0.15
					cr, cg, cb = lerp(cr, 0xcc / 255, kc), lerp(cg, 0xd5 / 255, kc), lerp(cb, 0xda / 255, kc)
				end
				local km = sstep(ti + 0.025, ti - 0.02, th)
				r, g, b = lerp(r, cr, km), lerp(g, cg, km), lerp(b, cb, km)
			end

			local o = (py * S + px) * 4
			buffer.writeu8(buf, o, math.floor(math.clamp(r, 0, 1) * 255))
			buffer.writeu8(buf, o + 1, math.floor(math.clamp(g, 0, 1) * 255))
			buffer.writeu8(buf, o + 2, math.floor(math.clamp(b, 0, 1) * 255))
			buffer.writeu8(buf, o + 3, 255)
		end
		if py % 24 == 0 then
			task.wait()
		end
	end

	-- venas: caminatas aleatorias desde atrás hacia el iris, con ramas
	local vr, vg, vb = hex(0x9e2733)
	local function stamp(th, ph, w, al)
		local rho = 0.5 * math.sqrt(th / math.pi)
		local cx, cy = (0.5 + rho * math.cos(ph)) * S, (0.5 - rho * math.sin(ph)) * S
		local rp = math.max(0.55, w * S * rho / math.max(0.2, math.sin(th)))
		local rad = math.ceil(rp + 1)
		for y = math.floor(cy) - rad, math.floor(cy) + rad do
			for x = math.floor(cx) - rad, math.floor(cx) + rad do
				if x >= 0 and y >= 0 and x < S and y < S then
					local d = math.sqrt((x + 0.5 - cx) ^ 2 + (y + 0.5 - cy) ^ 2)
					if d <= rp + 0.5 then
						local kk = al * math.clamp(rp + 0.5 - d, 0, 1) * (1 - 0.45 * d / (rp + 0.5))
						local o = (y * S + x) * 4
						buffer.writeu8(buf, o, math.floor(lerp(buffer.readu8(buf, o), vr * 255, kk)))
						buffer.writeu8(buf, o + 1, math.floor(lerp(buffer.readu8(buf, o + 1), vg * 255, kk)))
						buffer.writeu8(buf, o + 2, math.floor(lerp(buffer.readu8(buf, o + 2), vb * 255, kk)))
					end
				end
			end
		end
	end
	local nV = math.round(10 + 24 * e.blood)
	for _ = 1, nV do
		local a1, a2, a3, a4 = rand(), rand(), rand(), rand()
		local stack = { { 1.55 + a1 * 0.5, a2 * TAU, 0.010 + a3 * 0.013, (a4 - 0.5) * 0.4 } }
		while #stack > 0 do
			local s = table.remove(stack)
			local th, ph, w, m = s[1], s[2], s[3], s[4]
			local steps = 0
			while th > ti + 0.07 and w > 0.0018 and steps < 220 do
				steps += 1
				stamp(th, ph, w, 0.5 * (0.4 + 0.6 * e.blood) * sstep(ti + 0.05, ti + 0.4, th))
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

	local img = AssetService:CreateEditableImage({ Size = Vector2.new(S, S) })
	img:WritePixelsBuffer(Vector2.zero, Vector2.new(S, S), buf)
	return img
end

----------------------------------------------------------------
local NubeConOjos = {}

local running = false

function NubeConOjos.start(opts)
	if running then
		warn("[NubeConOjos] start() ya se llamó; se ignora la segunda vez.")
		return nil
	end
	running = true
	local CONFIG = makeConfig(opts)

	-----
	-- Ensamblado
	---------------------------------------------------------------------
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
		part.Material = Enum.Material.SmoothPlastic
		part.Color = Color3.new(1, 1, 1)
		part.Parent = parent
		return part
	end

	local ok, err = pcall(function()
		AssetService:CreateEditableMesh():Destroy()
	end)
	if not ok then
		running = false
		warn("[NubeConOjos] EditableMesh no está disponible. Activa «Allow Mesh / Image APIs» en Experience Settings > Security.", err)
		return nil
	end

	-- Semilla base
	local function hashString(str: string): number
		local h = 7
		for i = 1, #str do
			h = (h * 31 + string.byte(str, i)) % P31
		end
		return h % 1000000
	end
	local baseSeed: number
	if typeof(CONFIG.Semilla) == "number" then
		baseSeed = CONFIG.Semilla
	elseif game.JobId ~= "" then
		baseSeed = hashString(game.JobId)
	else
		baseSeed = Random.new():NextInteger(1, 99999)
	end

	-- Mallas compartidas por todos los ojos de todas las nubes
	local eyeballEM = buildEyeballMesh()
	local corneaEM = buildCorneaMesh()
	local upperEM = buildLidMesh(1.07, 1, 11)
	local lowerEM = buildLidMesh(1.04, -1, 23)

	local container = Instance.new("Folder")
	container.Name = "NubesConOjos"
	container.Parent = Workspace

	local clouds = {}

	local function crearNube(def, index: number)
		local seed = def.Semilla or (baseSeed + (index - 1) * 1013)
		local SC = def.Escala or 1
		local G = generar(seed)

		local model = Instance.new("Model")
		model.Name = "NubeConOjos_" .. seed
		local cloudEM, tris = buildCloudMesh(G, SC)
		local cloudPart = meshPart(cloudEM, "Nube", model)
		cloudPart.CastShadow = CONFIG.ProyectarSombra

		local parts, eyes = {}, {}
		local front = 0
		for n, e in G.eyes do
			if e.side > 0 then
				front += 1
			end
			local R = e.R * SC
			local ball = meshPart(eyeballEM, "Ojo" .. n, model)
			ball.Size *= R
			ball.CastShadow = false
			local okTex, img = pcall(eyeTexture, e, e.tex, seed * 13 + n * 77 + 1000)
			if okTex then
				ball.TextureContent = Content.fromObject(img)
			else
				warn("[NubeConOjos] No se pudo crear la textura del ojo " .. n .. " (¿presupuesto de memoria?):", img)
			end
			local cornea = meshPart(corneaEM, "Cornea" .. n, model)
			cornea.Size *= R
			cornea.Material = Enum.Material.Glass
			cornea.Transparency = 0.65
			cornea.Reflectance = 0.35
			cornea.CastShadow = false
			local upper = meshPart(upperEM, "ParpadoSup" .. n, model)
			upper.Size *= R
			local lower = meshPart(lowerEM, "ParpadoInf" .. n, model)
			lower.Size *= R
			for _, lid in { upper, lower } do
				lid.Reflectance = 0.04
				lid.CastShadow = false
			end
			local glint = Instance.new("Part")
			glint.Name = "Brillo" .. n
			glint.Shape = Enum.PartType.Ball
			glint.Size = Vector3.one * (R * 0.09)
			glint.Material = Enum.Material.Neon
			glint.Color = Color3.new(1, 1, 1)
			glint.Transparency = 0.15
			glint.Anchored, glint.CanCollide, glint.CanQuery, glint.CanTouch, glint.CastShadow = true, false, false, false, false
			glint.Parent = model

			local el, az = math.min(0.3, e.open[1] * 0.55), -0.3
			local c = Vector3.new(e.cx, e.cy, e.cz) * SC
			local rest = Vector3.new(e.rest[1], e.rest[2], e.rest[3])
			table.insert(eyes, {
				def = e,
				R = R,
				socketLocal = CFrame.lookAt(c, c - rest), -- +Z del socket = dirección de reposo
				ball = ball,
				upper = upper,
				lower = lower,
				glint = glint,
				glintDir = Vector3.new(math.sin(az) * math.cos(el), math.sin(el), math.cos(az) * math.cos(el)).Unit,
				dir = Vector3.zAxis,
				off = Vector2.zero,
				nextSac = 0,
				events = {},
				nextBlink = os.clock() + 0.5 + n * 0.7,
				twitch = 0,
				rng = Random.new(seed + n),
			})
			for _, p in { ball, cornea, upper, lower, glint } do
				table.insert(parts, p)
			end
		end
		table.insert(parts, cloudPart)
		-- Las MeshParts nacen en el origen, que es el centro del refugio: sin esto la nube se ve
		-- ahí hasta que terminan de generarse las demás y el primer RenderStepped la mueve.
		-- (Los ojos quedan dentro de la nube ese primer cuadro.)
		local baseCF = CFrame.new(def.Posicion) * CFrame.Angles(0, math.rad(def.Giro or 0), 0)
		for _, p in parts do
			p.CFrame = baseCF
		end
		model.Parent = container

		print(string.format("[NubeConOjos] nube %d · semilla %d · %d ojos al frente, %d atrás · %d triángulos", index, seed, front, #G.eyes - front, tris))
		return {
			baseCF = baseCF,
			SC = SC,
			eyes = eyes,
			parts = parts,
			cframes = table.create(#parts),
			bobT = (index - 1) * 3.7,
		}
	end

	for i, def in CONFIG.Nubes do
		local okCloud, cloud = pcall(crearNube, def, i)
		if okCloud then
			table.insert(clouds, cloud)
		else
			warn("[NubeConOjos] No se pudo crear la nube " .. i .. ":", cloud)
		end
	end

	---------------------------------------------------------------------
	-- Comportamiento
	---------------------------------------------------------------------
	local function schedule(st, t)
		local r = st.rng
		local function ev(t0, c, h, o)
			table.insert(st.events, { t0 = t0, c = c, h = h, o = o })
		end
		local kind = st.def.blink
		if kind == "lento" then
			ev(t, 0.35, 0.25, 0.6)
			st.nextBlink = t + 7 + r:NextNumber() * 4
		elseif kind == "nervioso" then
			ev(t, 0.06, 0.03, 0.1)
			if r:NextNumber() < 0.5 then
				ev(t + 0.24, 0.06, 0.03, 0.1)
			end
			st.nextBlink = t + 1.2 + r:NextNumber() * 2.3
		elseif kind == "317" then
			local tt = t
			for _, group in { 3, 1, 7 } do
				for _ = 1, group do
					ev(tt, 0.07, 0.05, 0.12)
					tt += 0.3
				end
				tt += 0.9
			end
			st.nextBlink = tt + 5
		else
			st.nextBlink = math.huge
		end
	end

	local function blinkAmount(st, t)
		local evs = st.events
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

	local player = Players.LocalPlayer
	local lastMove, lastLook = os.clock(), Vector3.zero

	RunService.RenderStepped:Connect(function(dt)
		dt = math.min(dt, 0.05)
		local t = os.clock()
		local camera = Workspace.CurrentCamera

		-- ¿dejaste de moverte?
		local char = player.Character
		local root = char and char:FindFirstChild("HumanoidRootPart")
		local look = camera.CFrame.LookVector
		if (root and root.AssemblyLinearVelocity.Magnitude > 0.8) or (look - lastLook).Magnitude > 0.002 then
			lastMove = t
		end
		lastLook = look
		local still = t - lastMove > 1.4

		local targetPos = camera.CFrame.Position
		if CONFIG.MirarA == "personaje" and char then
			local head = char:FindFirstChild("Head")
			if head then
				targetPos = head.Position
			end
		end

		for _, cloud in clouds do
			local toCloud = cloud.baseCF.Position - targetPos
			local dist = toCloud.Magnitude
			if dist > 220 and look:Dot(toCloud / dist) < -0.35 then
				continue
			end
			if CONFIG.Bamboleo and not still then
				cloud.bobT += dt
			end
			local SC = cloud.SC
			local cloudCF = cloud.baseCF
				* CFrame.new(0, math.sin(cloud.bobT * 0.45) * 0.6 * SC, 0)
				* CFrame.Angles(0, math.sin(cloud.bobT * 0.13) * 0.06, 0)
			local far = dist > CONFIG.RangoMirada
			local cframes = cloud.cframes

			local i = 0
			for _, st in cloud.eyes do
				local e = st.def
				if t >= st.nextBlink then
					schedule(st, t)
				end
				if t > st.nextSac then
					local a = st.rng:NextNumber() * TAU
					local r = math.sqrt(st.rng:NextNumber()) * (if far then 0.5 else e.sac)
					st.off = Vector2.new(math.cos(a) * r, math.sin(a) * r)
					st.nextSac = t + 0.3 + st.rng:NextNumber() * 1.7
				end
				local socketCF = cloudCF * st.socketLocal
				local loc = if far then Vector3.zAxis else socketCF:PointToObjectSpace(targetPos).Unit
				local k = if still then 0 else 1
				local yaw = math.atan2(loc.X, loc.Z) + st.off.X * k
				local pitch = math.asin(math.clamp(loc.Y, -1, 1)) + st.off.Y * k
				local ang = math.sqrt(yaw * yaw + pitch * pitch)
				local MAX = 0.62
				if ang > MAX then
					yaw, pitch = yaw * MAX / ang, pitch * MAX / ang
				end
				local want = Vector3.new(math.sin(yaw) * math.cos(pitch), math.sin(pitch), math.cos(yaw) * math.cos(pitch))
				st.dir = st.dir:Lerp(want, 1 - math.exp(-dt * (if still then 30 else 22))).Unit
				local fwd = st.dir
				local ballCF = socketCF * CFrame.lookAt(Vector3.zero, -fwd) -- +Z hacia la mirada
				local lp = math.asin(math.clamp(fwd.Y, -1, 1))

				-- el brillo se queda fijo hacia la luz, apoyado en la córnea
				local gAng = math.acos(math.clamp(fwd:Dot(st.glintDir), -1, 1))
				local cdot = 0.47 * math.cos(gAng)
				local rr = if gAng < 0.47 then cdot + math.sqrt(cdot * cdot - 0.2209 + 0.3844) else 1.006
				local glintCF = socketCF * CFrame.new(st.glintDir * (rr + 0.004) * st.R)

				local b = blinkAmount(st, t)
				if e.blink == "nervioso" and st.twitch <= 0 and st.rng:NextNumber() < dt * 0.25 then
					st.twitch = 0.45
				end
				st.twitch -= dt
				local tw = if st.twitch > 0 then math.sin(t * 70) * 0.05 else 0
				local wide = if still then (if e.blink == "nunca" then 0.2 else 0.08) else 0
				local upRot = lerp(-(e.open[1] + wide + lp * 0.6), 0.12, b)
				local loRot = lerp(e.open[2] + wide * 0.5 - lp * 0.35 + tw, 0.06, b)

				cframes[i + 1] = ballCF
				cframes[i + 2] = ballCF
				cframes[i + 3] = socketCF * CFrame.Angles(upRot, 0, 0)
				cframes[i + 4] = socketCF * CFrame.Angles(loRot, 0, 0)
				cframes[i + 5] = glintCF
				i += 5
			end
			cframes[i + 1] = cloudCF
			Workspace:BulkMoveTo(cloud.parts, cframes, Enum.BulkMoveMode.FireCFrameChanged)
		end
	end)

	return {
		folder = container,
		clouds = clouds,
	}
end

return NubeConOjos
