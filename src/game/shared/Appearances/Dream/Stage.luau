-- Construcción local en studs. El origen de un cuarto está a ras del suelo.
-- Los constructores dibujan y devuelven referencias. Solo el servidor da efectos a las acciones.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local LP = require(ReplicatedStorage.Common.LowPoly)
local Theme = require(ReplicatedStorage.Common.Theme)
local Items = require(ReplicatedStorage.Shared.Appearances.Items)
local Stage = {}
Stage.__index = Stage

local function model(name, parent)
	local m = Instance.new("Model")
	m.Name = name
	m.Parent = parent
	return m
end

function Stage.new(name, origin, routes, variant)
	local root = model(name)
	return setmetatable({
		name = name, model = root, parent = root, cf = origin, routes = routes,
		variant = variant, gates = {}, actions = {}, details = {}, views = {},
	}, Stage)
end

-- Los grupos heredan las tablas de referencias del cuarto. Solo cambia el marco local.
function Stage:at(cf, name)
	local child = table.clone(self)
	child.cf = self.cf * cf
	if name then
		child.parent = model(name, self.parent)
	end
	return child
end

-- Los detalles se muestran u ocultan según los hallazgos de TODO el grupo.
function Stage:detail(key, cf)
	assert(not self.details[key], key)
	local child = self:at(cf or CFrame.identity, key)
	self.details[key] = child.parent
	return child
end

function Stage:part(name, cf, size, color, solid, material)
	return LP.part({
		Name = name, CFrame = self.cf * cf, Size = size, Color = color,
		CanCollide = solid == true, CanQuery = solid == true, Material = material, Parent = self.parent,
	})
end

function Stage:box(name, x, y, z, w, h, d, color, solid, material)
	return self:part(name, CFrame.new(x,y,z), Vector3.new(w,h,d), color, solid, material)
end

function Stage:beam(name, a, b, thickness, color, material)
	return self:part(name, CFrame.lookAt((a+b)/2, b), Vector3.new(thickness, thickness, (b-a).Magnitude), color, false, material)
end

function Stage:props(name, color, material)
	return { Name = name, Parent = self.parent, Color = color, Material = material }
end

function Stage:blob(name, pos, size, color, material)
	LP.blob(self.cf * CFrame.new(pos), size, self:props(name, color, material), { detail = "octa" })
end

function Stage:lamp(part, color, radius, intensity, face)
	local light = Instance.new(if face then "SurfaceLight" else "PointLight")
	if face then
		light.Face = face
		light.Angle = 140
	end
	light.Range, light.Brightness, light.Color = radius, intensity, color
	light.Parent = part
	return light
end

function Stage:sign(part, caption, ink, face, font)
	local gui = Instance.new("SurfaceGui")
	gui.Name = "Sign"
	gui.Face = face or Enum.NormalId.Front
	gui.SizingMode = Enum.SurfaceGuiSizingMode.PixelsPerStud
	gui.PixelsPerStud, gui.LightInfluence = 38, 0.35
	gui.MaxDistance = 140
	local label = Instance.new("TextLabel")
	label.Size = UDim2.fromScale(0.94, 0.86)
	label.Position = UDim2.fromScale(0.03, 0.07)
	label.BackgroundTransparency = 1
	label.FontFace = font or Theme.font.type
	label.TextColor3, label.TextScaled, label.TextWrapped = ink, true, true
	label.Text = caption
	label.Parent = gui
	gui.Parent = part
	return label
end

function Stage:action(key, x, y, z, radius)
	assert(not self.actions[key], key)
	local point = self:box(key, x,y,z, 0.2,0.2,0.2, Theme.color.paper)
	point.Transparency = 1
	self.actions[key] = { part = point, radius = radius or 6 }
	return point
end

-- Un objeto de Sol se queda en la escena hasta que alguien lo encuentra.
function Stage:object(id, cf, scale)
	local group = self:detail(id, cf)
	Items.build(id, group.cf, scale, group.parent)
	group:action(id, 0,0.65,0):SetAttribute("LostItem",id)
end

-- Posición opcional para mirar una pista en perspectiva.
function Stage:view(key, eye, target)
	self.views[key] = self.cf * CFrame.lookAt(eye, target)
end

return Stage
