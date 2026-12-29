-- El compilador, los vértices y el cambio de modelo son reales.
-- Solo se reemplaza el servicio de mallas, que Lune no implementa.
local r = require("@lune/roblox")
local rt = require("../support/chapter-runtime")("game")
local game, req = rt.game, rt.req
local client = game.StarterPlayer.StarterPlayerScripts.Game.dream
local portrait = req(game.ReplicatedStorage.Game.appearances.dream.Portrait).portrait
local api = {}
rt.test.services.AssetService = api
rt.test.overrides.Content = {
	fromObject = function(mesh)
		return mesh
	end,
}
local Relief = req(client.Relief).Relief
local made, active, faces = 0, 0, 0
local mode, job

function api:CreateEditableMesh()
	made += 1
	if mode == "Denied" then
		error("Disabled")
	end
	if mode == "LowMemory" and made == 3 then
		return nil
	end
	active += 1
	local mesh = { vertices = 0, triangles = 0, colors = 0, normals = 0 }
	function mesh:AddVertex(p)
		assert(p.Magnitude < 32)
		self.vertices += 1
		return self.vertices
	end
	function mesh:AddColor(c, alpha)
		assert(c and alpha == 1)
		self.colors += 1
		return self.colors
	end
	function mesh:AddNormal()
		self.normals += 1
		return self.normals
	end
	function mesh:AddTriangle(a, b, c)
		assert(a > 0 and a <= self.vertices and b > 0 and b <= self.vertices and c > 0 and c <= self.vertices)
		self.triangles += 1
		return self.triangles
	end
	function mesh:SetFaceColors(id, ids)
		assert(id == self.triangles and #ids == 3 and ids[1] > 0 and ids[1] <= self.colors)
	end
	function mesh:SetFaceNormals(id, ids)
		assert(id == self.triangles and #ids == 3 and math.max(table.unpack(ids)) <= self.normals)
	end
	function mesh:Destroy()
		assert(not self.freed)
		self.freed = true
		active -= 1
	end
	return mesh
end

function api:CreateMeshPartAsync(mesh, opts)
	assert(mesh.vertices > 0 and mesh.triangles > 0 and opts.CollisionFidelity == r.Enum.CollisionFidelity.Box)
	faces += mesh.triangles
	if mode == "Exit" then
		job:clear()
	end
	return r.Instance.new("MeshPart")
end

for _, case in { "Denied", "LowMemory", "Exit", "Field", "Park" } do
	made, faces, mode, job = 0, 0, case, Relief.new()
	local fig = portrait(case ~= "Park", r.CFrame.new(1100, 0, 1100))
	local model = fig.base.model
	model.Parent = game.Workspace
	job:start(fig)
	if case == "Field" or case == "Park" then
		assert(not model:FindFirstChild("Paper", true) and active == #fig.patterns + 1 and faces > 30000, case)
		for _, pattern in fig.patterns do
			local part = assert(pattern.pivot.parent:FindFirstChild("Relief"))
			assert(part.Anchored and not part.CanCollide and not part.CanTouch and not part.CanQuery)
		end
	else
		assert(model:FindFirstChild("Paper", true) and not model:FindFirstChild("Relief", true), case)
		assert(active == 0)
	end
	job:clear()
	assert(active == 0)
	model:Destroy()
end
local amanita = req(game.ReplicatedStorage.Game.appearances.dream.Amanita).amanita
local choir = {}
for i = 1, 3 do
	local mushroom = amanita(r.CFrame.new(20 * i, 0, 0))
	mushroom.base.model.Parent = game.Workspace
	table.insert(choir, mushroom)
end
made, faces, mode, job = 0, 0, "Choir", Relief.new()
job:start(choir[1], { choir[2], choir[3] })
assert(made == 6 and active == 6 and faces > 50000 and faces < 60000)
for i, mushroom in choir do
	assert(not mushroom.base.model:FindFirstChild("Paper", true))
	local part = mushroom.head.parent:FindFirstChild("Relief")
	assert(part and math.abs(part.CFrame.X - i * 20) < 0.5)
end
job:clear()
for i, mushroom in choir do
	assert(not mushroom.base.model:FindFirstChild("Relief", true))
	mushroom.base.model:Destroy()
end
assert(active == 0)
print("Mallas locales, memoria insuficiente, permiso desactivado y salida durante la carga.")
