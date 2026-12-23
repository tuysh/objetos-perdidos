-- Después del build, lune run tools/test-figures [directorio] comprueba las tres
-- figuras y, si se especifica un destino, prepara los originales de Blender.
local fs = require("@lune/fs")
local process = require("@lune/process")
local serde = require("@lune/serde")
local r = require("@lune/roblox")
local test = require("./load-place")("game.rbxlx")
local make = test.load(test.place.ReplicatedStorage.Game.appearances.dream.Portrait).portrait
local amanita = test.load(test.place.ReplicatedStorage.Game.appearances.dream.Amanita).amanita
local directory = process.args[1]

-- Vista frontal en el marco de la cuenca. Una rotación del borde anterior
-- no debe descubrir el iris por detrás del pliegue.
local eyelid = test.load(test.place.ReplicatedStorage.Game.appearances.dream.sculpt.Lids)
for j = -20, 20 do
	local t = j / 20
	local function closed(side, v)
		local rot = r.CFrame.Angles(eyelid.shutAngle * side, 0, 0)
		return rot:VectorToWorldSpace(eyelid.mantle(t, v, side))
	end
	local a, b = closed(1, 0), closed(-1, 0)
	assert(a.Y <= b.Y and b.Y - a.Y < 0.02 and math.abs(a.Z - b.Z) < 0.004)
	local half = math.sqrt(math.max(0, 1 - (a.X / 1.36) ^ 2)) * 0.885
	for _, side in { -1, 1 } do
		local edge = closed(side, 1)
		assert(side * edge.Y >= half)
		for i = 0, 16 do
			local p = closed(side, i / 16)
			local shell = (p.X / 1.36) ^ 2 + (p.Y / 0.885) ^ 2 + ((p.Z - 0.07) / 0.325) ^ 2
			assert(shell > 1, "La esclerótica atraviesa el pliegue")
		end
	end
end

local function rgb(color)
	return { color.R, color.G, color.B }
end

local function xyz(p)
	return { p.X, p.Y, p.Z }
end

local function sculpt(surface)
	local data = { vertices = {}, colors = {}, quads = surface.quads, names = surface.names, paint = surface.paint }
	assert(#data.quads * 2 < 20000 and #surface.vertices < 60000)
	for _, p in surface.vertices do
		assert(p.Magnitude < 32)
		table.insert(data.vertices, xyz(p))
	end
	for _, c in surface.colors do
		table.insert(data.colors, rgb(c))
	end
	for i, quad in surface.quads do
		local a, b, c, d = table.unpack(quad)
		a, b, c, d = surface.vertices[a + 1], surface.vertices[b + 1], surface.vertices[c + 1], surface.vertices[d + 1]
		assert((b - a):Cross(c - a).Magnitude > 1e-9 and (c - a):Cross(d - a).Magnitude > 1e-9, data.names[i])
		assert(data.colors[data.paint[i] + 1])
	end
	return data
end

local function export(fig)
	local model = fig.base.model
	local data = { name = model.Name, nodes = {}, parts = {} }
	local nodes = {}
	local function node(stage, id, parent)
		nodes[stage.parent] = id
		data.nodes[id] = { pivot = { stage.cf:GetComponents() }, parent = parent, shapes = {} }
	end
	node(fig.base, "Root")
	node(fig.body, "Body", "Root")
	node(fig.head, "Head", "Root")
	node(fig.gaze.iris, "Iris", "Head")
	node(fig.gaze.lids[1], "Lower", "Head")
	node(fig.gaze.lids[2], "Upper", "Head")
	for i, wing in fig.wings do
		node(wing, if i == 1 then "Wing.L" else "Wing.R", "Root")
	end
	local triangles = 0
	for _, pattern in fig.patterns do
		local parent = pattern.pivot.parent
		local target = data.nodes[nodes[parent]]
		assert(parent:FindFirstChild("Paper") and target)
		for _, build in pattern.shapes do
			local shape = sculpt(build())
			triangles += 2 * #shape.quads
			table.insert(target.shapes, shape)
		end
	end
	local count = 0
	for _, p in model:GetDescendants() do
		if not p:IsA("BasePart") then
			continue
		end
		count += 1
		assert(p.Anchored and not p.CanCollide and not p.CanTouch and not p.CanQuery, p.Name)
		if p.Transparency >= 1 or p:FindFirstAncestor("Paper") then
			continue
		end
		local parent = p.Parent
		while parent and not nodes[parent] do
			parent = parent.Parent
		end
		local kind = if p:FindFirstChildOfClass("SpecialMesh") then "Sphere" else p.ClassName
		table.insert(data.parts, {
			nodes[parent],
			p.Name,
			kind,
			{ p.CFrame:GetComponents() },
			xyz(p.Size),
			rgb(p.Color),
			p.Material.Name,
			p.Transparency,
		})
	end
	assert(count < 850 and triangles < 60000)
	if directory then
		fs.writeFile(directory .. "/" .. model.Name .. ".json", serde.encode("json", data))
	end
	print(model.Name, triangles, "triángulos. Alternativa sin mallas editables", count, "partes.")
	model:Destroy()
end

export(make(true, r.CFrame.identity))
export(make(false, r.CFrame.identity))
-- El sombrero de piezas tiene que leerse también desde abajo cuando faltan
-- permisos de malla. Un radio unitario marca la piel de cada elipsoide.
local singer = amanita(r.CFrame.identity)
local hood = singer.head.parent.Paper
local cap, flesh = hood.Pileus, hood.Flesh
local function radius(p, point)
	return (p.CFrame:PointToObjectSpace(point) / (p.Size * 0.5)).Magnitude
end
for i = 0, 19 do
	local t = i / 20
	local under = r.Vector3.new(t, -math.sqrt(1 - t * t), 0)
	local point = flesh.CFrame * (flesh.Size * 0.5 * under)
	assert(radius(cap, point) > 1, "El rojo atraviesa las láminas")
end
assert(hood:FindFirstChild("Velum") and hood:FindFirstChild("Gill"))
for _, p in hood:GetChildren() do
	if p.Name == "Velum" then
		assert(math.abs(radius(cap, p.CFrame.Position) - 1) < 0.001, "Mota flotante o enterrada")
	elseif p.Name == "Gill" then
		local edge = p.CFrame.Position - p.CFrame.UpVector * (p.Size.Y * 0.5)
		assert(radius(flesh, p.CFrame.Position) < 1 and radius(flesh, edge) > 1, "Lámina suelta u oculta")
	end
end
export(singer)
