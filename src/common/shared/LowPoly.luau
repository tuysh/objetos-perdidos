-- Primitivas low-poly hechas solo con Parts (nada de assets ni EditableMesh):
--   triangle  un triángulo cualquiera = dos WedgeParts
--   blob      sólido facetado (octaedro o icosaedro deformado): almohadas, nubes, cabezas
--   prism     polígono 2D extruido (o plano si depth = 0): corazones, estrellas, nubes de pared
--   frustum   cono truncado de n lados: lámparas, macetas, columnas
--   bevelBox  caja con las 4 aristas del eje Z biseladas: muebles gruesos
--
-- `props` se copia a cada Part (Color, Material, Parent, CanCollide...). Por defecto todo es
-- decorado: anclado, sin colisión, sin consultas ni toques.
--
-- Lo usan los dos places (muebles del lobby, campamento, objetos y criaturas del juego).
-- Para algo que se mueve con física (una herramienta, una criatura con Humanoid), constrúyelo
-- anclado en su sitio dentro de un contenedor y luego llama a LowPoly.attach(contenedor, base).
local LowPoly = {}

export type Props = { [string]: any }

local THICKNESS = 0.08 -- grosor de cada triángulo
local DEFAULTS: Props = {
	Anchored = true,
	CanCollide = false,
	CanQuery = false,
	CanTouch = false,
	Material = Enum.Material.SmoothPlastic,
	TopSurface = Enum.SurfaceType.Smooth,
	BottomSurface = Enum.SurfaceType.Smooth,
}

local function make(className: string, props: Props, extra: Props?): any
	local p = Instance.new(className)
	for key, value in DEFAULTS do
		p[key] = value
	end
	for _, t in { props, extra or {} } do
		for key, value in t do
			if key ~= "Parent" then
				p[key] = value
			end
		end
	end
	p.Parent = (extra and extra.Parent) or props.Parent -- al final: más barato
	return p
end

function LowPoly.part(props: Props, extra: Props?): Part
	return make("Part", props, extra)
end

-- Triángulo a-b-c con dos WedgePart (el método clásico de EgoMoose): se parte por la altura
-- sobre el lado más largo. Los triángulos degenerados se ignoran. Con `up`, el grosor va todo
-- hacia el lado contrario (una losa que se pisa: LowPoly.slab).
local function wedges(a: Vector3, b: Vector3, c: Vector3, props: Props, thickness: number, up: Vector3?)
	local ab, ac, bc = b - a, c - a, c - b
	local abd, acd, bcd = ab:Dot(ab), ac:Dot(ac), bc:Dot(bc)
	if abd > acd and abd > bcd then
		c, a = a, c
	elseif acd > bcd and acd > abd then
		a, b = b, a
	end
	ab, ac, bc = b - a, c - a, c - b
	local normal = ac:Cross(ab)
	if normal.Magnitude < 1e-6 then
		return
	end
	local right = normal.Unit
	local vertical = bc:Cross(right).Unit
	local back = bc.Unit
	local height = math.abs(ab:Dot(vertical))
	local shift = Vector3.zero
	if up then
		shift = (if right:Dot(up) >= 0 then -right else right) * (thickness / 2)
	end

	make("WedgePart", props, {
		Size = Vector3.new(thickness, height, math.abs(ab:Dot(back))),
		CFrame = CFrame.fromMatrix((a + b) / 2 + shift, right, vertical, back),
	})
	make("WedgePart", props, {
		Size = Vector3.new(thickness, height, math.abs(ac:Dot(back))),
		CFrame = CFrame.fromMatrix((a + c) / 2 + shift, -right, vertical, -back),
	})
end

function LowPoly.triangle(a: Vector3, b: Vector3, c: Vector3, props: Props)
	wedges(a, b, c, props, THICKNESS, nil)
end

-- Triángulo con grosor hacia abajo (contra `up`, +Y por defecto): suelo que se puede pisar.
function LowPoly.slab(a: Vector3, b: Vector3, c: Vector3, thickness: number, props: Props, up: Vector3?)
	wedges(a, b, c, props, thickness, up or Vector3.yAxis)
end

-- Malla: vértices locales + caras (índices de 3), colocada en `cf`.
function LowPoly.mesh(verts: { Vector3 }, faces: { { number } }, cf: CFrame, props: Props)
	for _, f in faces do
		LowPoly.triangle(cf * verts[f[1]], cf * verts[f[2]], cf * verts[f[3]], props)
	end
end

local PHI = (1 + math.sqrt(5)) / 2
local ICO_VERTS = {}
for _, v in {
	{ -1, PHI, 0 }, { 1, PHI, 0 }, { -1, -PHI, 0 }, { 1, -PHI, 0 },
	{ 0, -1, PHI }, { 0, 1, PHI }, { 0, -1, -PHI }, { 0, 1, -PHI },
	{ PHI, 0, -1 }, { PHI, 0, 1 }, { -PHI, 0, -1 }, { -PHI, 0, 1 },
} do
	table.insert(ICO_VERTS, Vector3.new(v[1], v[2], v[3]).Unit)
end
local ICO_FACES = {
	{ 1, 12, 6 }, { 1, 6, 2 }, { 1, 2, 8 }, { 1, 8, 11 }, { 1, 11, 12 },
	{ 2, 6, 10 }, { 6, 12, 5 }, { 12, 11, 3 }, { 11, 8, 7 }, { 8, 2, 9 },
	{ 4, 10, 5 }, { 4, 5, 3 }, { 4, 3, 7 }, { 4, 7, 9 }, { 4, 9, 10 },
	{ 5, 10, 6 }, { 3, 5, 12 }, { 7, 3, 11 }, { 9, 7, 8 }, { 10, 9, 2 },
}
local OCTA_VERTS = { Vector3.xAxis, -Vector3.xAxis, Vector3.yAxis, -Vector3.yAxis, Vector3.zAxis, -Vector3.zAxis }
local OCTA_FACES = {
	{ 3, 1, 5 }, { 3, 5, 2 }, { 3, 2, 6 }, { 3, 6, 1 },
	{ 4, 5, 1 }, { 4, 2, 5 }, { 4, 6, 2 }, { 4, 1, 6 },
}

-- Para formas que asoman de un plano opaco como el mar de nubes, solo hacen falta
-- las caras con al menos un vértice por encima del ecuador local.
local function upper(verts,faces)
	local result = {}
	for _,face in faces do
		if math.max(verts[face[1]].Y,verts[face[2]].Y,verts[face[3]].Y)>0 then
			table.insert(result,face)
		end
	end
	return result
end
local ICO_UPPER = upper(ICO_VERTS,ICO_FACES)
local OCTA_UPPER = upper(OCTA_VERTS,OCTA_FACES)

export type BlobOptions = {
	openBottom: boolean?,
	detail: ("octa" | "ico")?, -- 8 caras (piezas chicas) o 20 (por defecto)
	jitter: number?, -- deformación de cada vértice, 0..1 (0 = sólido perfecto)
	seed: number?, -- misma semilla = misma forma
}

-- Sólido facetado que cabe en una caja `size`, centrado en `cf`.
function LowPoly.blob(cf: CFrame, size: Vector3, props: Props, opts: BlobOptions?)
	local o = opts or {}
	local octa = o.detail == "octa"
	local base, faces = if octa then OCTA_VERTS else ICO_VERTS, if octa then OCTA_FACES else ICO_FACES
	if o.openBottom then faces = if octa then OCTA_UPPER else ICO_UPPER end
	local rng = Random.new(o.seed or 1)
	local jitter = o.jitter or 0
	local verts = table.create(#base)
	for i, v in base do
		verts[i] = v * (size / 2) * (1 + (rng:NextNumber() * 2 - 1) * jitter)
	end
	LowPoly.mesh(verts, faces, cf, props)
end

-- Polígono en el plano XY local de `cf`, extruido `depth` en Z (0 = una sola cara, plano).
-- Se triangula en abanico desde el centroide: vale para formas "estrelladas" (estrella,
-- corazón, nube), no para cualquier polígono cóncavo.
function LowPoly.prism(points: { Vector2 }, depth: number, cf: CFrame, props: Props)
	local center = Vector2.zero
	for _, p in points do
		center += p
	end
	center /= #points
	local n = #points
	local function at(p: Vector2, z: number): Vector3
		return cf * Vector3.new(p.X, p.Y, z)
	end
	local zs = if depth > 0 then { depth / 2, -depth / 2 } else { 0 }
	for _, z in zs do
		for i = 1, n do
			LowPoly.triangle(at(center, z), at(points[i], z), at(points[i % n + 1], z), props)
		end
	end
	if depth > 0 then
		for i = 1, n do
			local p, q = points[i], points[i % n + 1]
			LowPoly.triangle(at(p, zs[1]), at(q, zs[1]), at(q, zs[2]), props)
			LowPoly.triangle(at(p, zs[1]), at(q, zs[2]), at(p, zs[2]), props)
		end
	end
end

-- Cono truncado de `sides` lados, de alto `height`, centrado en `cf` (eje Y local).
function LowPoly.frustum(cf: CFrame, sides: number, rBottom: number, rTop: number, height: number, props: Props, caps: boolean?)
	local function ring(r: number, y: number): { Vector3 }
		local pts = {}
		for i = 0, sides - 1 do
			local a = i / sides * 2 * math.pi
			table.insert(pts, cf * Vector3.new(math.cos(a) * r, y, math.sin(a) * r))
		end
		return pts
	end
	local bottom, top = ring(rBottom, -height / 2), ring(rTop, height / 2)
	for i = 1, sides do
		local j = i % sides + 1
		LowPoly.triangle(bottom[i], bottom[j], top[j], props)
		LowPoly.triangle(bottom[i], top[j], top[i], props)
	end
	if caps then
		for _, r in { { bottom, -height / 2 }, { top, height / 2 } } do
			local c = cf * Vector3.new(0, r[2], 0)
			for i = 1, sides do
				LowPoly.triangle(c, r[1][i], r[1][i % sides + 1], props)
			end
		end
	end
end

-- Prisma recto de `sides` lados, sin tapas, con una tabla por cara: `sides` Parts en vez de las
-- 4 cuñas por cara de un frustum. Las caras coinciden con las de LowPoly.frustum (con 6 lados,
-- una cara mira justo a -Z: ahí van caras, estampados, ventanas). El grosor va hacia adentro.
function LowPoly.band(cf: CFrame, sides: number, radius: number, height: number, props: Props, thickness: number?)
	local t = thickness or 0.08
	local apothem = radius * math.cos(math.pi / sides)
	local width = 2 * radius * math.sin(math.pi / sides)
	for i = 0, sides - 1 do
		local a = (i + 0.5) / sides * 2 * math.pi
		local out = Vector3.new(math.cos(a), 0, math.sin(a))
		local center = out * (apothem - t / 2)
		make("Part", props, { Size = Vector3.new(width, height, t), CFrame = cf * CFrame.lookAt(center, center + out) })
	end
end

-- Caja con las cuatro aristas paralelas al eje Z local biseladas `bevel`. Son 6 Parts:
-- dos cajas en cruz y un cuadrado girado 45° en cada esquina (su diagonal es el bisel).
-- Devuelve la caja ancha, por si hay que pegarle un SurfaceGui en Front.
function LowPoly.bevelBox(cf: CFrame, size: Vector3, bevel: number, props: Props): Part
	local b = math.min(bevel, size.X / 2 - 0.01, size.Y / 2 - 0.01)
	local wide = LowPoly.part(props, { Size = Vector3.new(size.X, size.Y - 2 * b, size.Z), CFrame = cf })
	LowPoly.part(props, { Size = Vector3.new(size.X - 2 * b, size.Y, size.Z), CFrame = cf })
	local side = b * math.sqrt(2)
	for _, sx in { -1, 1 } do
		for _, sy in { -1, 1 } do
			local corner = cf * CFrame.new(sx * (size.X / 2 - b), sy * (size.Y / 2 - b), 0) * CFrame.Angles(0, 0, math.pi / 4)
			LowPoly.part(props, { Size = Vector3.new(side, side, size.Z), CFrame = corner })
		end
	end
	return wide
end

-- Suelda a `base` todas las Parts dentro de `container` (tal como están colocadas) y las suelta:
-- desancladas, sin masa ni colisión. Así una pieza low-poly sigue a la Part que la mueve.
function LowPoly.attach(container: Instance, base: BasePart)
	for _, p in container:GetDescendants() do
		if p:IsA("BasePart") and p ~= base then
			local weld = Instance.new("WeldConstraint")
			weld.Part0, weld.Part1 = base, p
			weld.Parent = p
			p.Anchored = false
			p.Massless = true
			p.CanCollide = false
		end
	end
end

-- Formas 2D para prism ------------------------------------------------------------------

function LowPoly.starPoints(spikes: number, rOuter: number, rInner: number): { Vector2 }
	local pts = {}
	for i = 0, spikes * 2 - 1 do
		local a = math.pi / 2 + i / (spikes * 2) * 2 * math.pi
		local r = if i % 2 == 0 then rOuter else rInner
		table.insert(pts, Vector2.new(math.cos(a) * r, math.sin(a) * r))
	end
	return pts
end

local HEART = {
	{ 0, -1 }, { 0.6, -0.4 }, { 0.95, 0.1 }, { 0.95, 0.5 }, { 0.7, 0.85 }, { 0.35, 0.9 },
	{ 0, 0.6 }, { -0.35, 0.9 }, { -0.7, 0.85 }, { -0.95, 0.5 }, { -0.95, 0.1 }, { -0.6, -0.4 },
}
function LowPoly.heartPoints(size: number): { Vector2 }
	local pts = {}
	for _, p in HEART do
		table.insert(pts, Vector2.new(p[1], p[2]) * size / 2)
	end
	return pts
end

-- Contorno de nube: un óvalo con 6 bultos y la base más plana.
function LowPoly.cloudPoints(width: number, height: number): { Vector2 }
	local pts = {}
	for i = 0, 11 do
		local a = i / 12 * 2 * math.pi
		local bump = 1 + 0.18 * math.abs(math.sin(a * 3))
		local y = math.sin(a) * height / 2 * bump
		if y < 0 then
			y *= 0.45
		end
		table.insert(pts, Vector2.new(math.cos(a) * width / 2 * bump, y))
	end
	return pts
end

return LowPoly
