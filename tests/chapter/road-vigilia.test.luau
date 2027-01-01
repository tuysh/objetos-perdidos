-- La figura usa los datos reales del FBX, aunque el equipo no tenga permiso para crear la malla.
local r = require("@lune/roblox")
require("../support/compressed-pages")
local rt = require("../support/chapter-runtime")("game")
local game, req = rt.game, rt.req
local shared = game.ReplicatedStorage.Game
local client = game.StarterPlayer.StarterPlayerScripts.Game.road
local env = rt.test
local api = {}
env.services.AssetService = api
env.overrides.Content = { fromObject = function(obj)
	if obj.texture then return r.Content.fromUri("rbxasset://test/Palmas") end
	return obj
end }
local rig, textures, released, attempts = {}, 0, 0, 0
local colors, painted = {}, 0
local mode = "skinned"
function api:CreateEditableMesh()
	attempts += 1
	if mode == "denied" then return nil end
	rig, colors, painted = {}, {}, 0
	local mesh = {nv=0, nf=0, uv=0, normals=0}
	local sizes = {}
	function mesh:AddBone(props)
		assert(not props.Virtual and (not props.ParentId or rig[props.ParentId]))
		table.insert(rig, props)
		return #rig
	end
	function mesh:AddVertex(v)
		assert(v.Magnitude < 230)
		self.nv += 1
		return self.nv
	end
	function mesh:AddNormal(n)
		assert(math.abs(n.Magnitude-1)<.0001)
		self.normals+=1
		return self.normals
	end
	function mesh:SetVertexBones(i,bones)
		assert(#bones>=1 and #bones<=2)
		for _,id in bones do assert(rig[id]) end
		sizes[i]=#bones
	end
	function mesh:SetVertexBoneWeights(i,weights)
		assert(#weights==sizes[i] and math.abs(weights[1]+(weights[2] or 0)-1)<.0001)
	end
	function mesh:AddUV(uv)
		assert(uv.X>=0 and uv.X<=1 and uv.Y>=0 and uv.Y<=1)
		self.uv+=1
		return self.uv
	end
	function mesh:AddTriangle(a,b,c)
		assert(a~=b and b~=c and a~=c and math.max(a,b,c)<=self.nv)
		self.nf+=1
		return self.nf
	end
	function mesh:SetFaceNormals(i,ns)
		assert(i==self.nf and math.max(table.unpack(ns))<=self.normals)
	end
	function mesh:SetFaceUVs(i,ids)
		assert(mode=="skinned")
		assert(i==self.nf and math.max(table.unpack(ids))<=self.uv)
	end
	function mesh:AddColor(rgb,opacity)
		assert(opacity==1 and mode~="skinned" and self.uv==0)
		table.insert(colors,rgb)
		return #colors
	end
	function mesh:SetFaceColors(i,ids)
		assert(i==self.nf and #ids==3)
		for _,id in ids do assert(colors[id]) end
		painted+=1
	end
	function mesh:Destroy()
		released+=1
	end
	return mesh
end
function api:CreateMeshPartAsync(mesh)
	assert(mesh.nf==19584 and mesh.nv==9944 and #rig==42)
	return r.Instance.new("MeshPart")
end
function api:CreateEditableImage(opts)
	assert(opts.Size == r.Vector2.new(512,512))
	if mode=="budget" then return nil end
	textures+=1
	return {texture=true, WritePixelsBuffer=function(_,_,_,buf)
		if mode=="write" then error("Sin imagen") end
		assert(buffer.len(buf)==512*512*4)
	end, Destroy=function() textures-=1 end}
end
local walk=req(client.Vigilia)
local map = r.Instance.new("Model")
map.Parent=game.Workspace
local walker=walk.Vigilia.new()
walker:update(map,0)
assert(attempts==0)
walker:update(map,150)
assert(attempts==1 and not map:FindFirstChild("Vigilia"))
walker:update(map,320,0)
local part = assert(map.Vigilia:FindFirstChild("Vigilia_Walk"),"Falló la carga de la malla con huesos")
assert(part.Anchored and not part.CanTouch and not part.CanCollide and not part.CanQuery)
local function hand()
	local p = part.CFrame
	for _,name in {"Root","Torso","Arm_01_I","Forearm_01_I","Hand_01_I"} do
		local bone=part:FindFirstChild(name,true)
		p = p * bone.CFrame * bone.Transform
	end
	return p.Position
end
local course=req(shared.appearances.road.Palms)
local function wrist(t)
	return (course.pathOfVigilia(t)*walk.march(t)[5]).Position
end
-- La composición de cinco CFrame se cuantiza a float32. El margen de
-- 0,005 studs equivale a 1,4 mm en la escala del jugador.
local tolerance=.005
local rest=hand()
assert((rest-wrist(0)).Magnitude<tolerance)
local previous=rest
local height, air, still = rest.Y, 0, 0
for i=1,180 do
	local t=i/10
	walker:update(map,320,t)
	local p=hand()
	assert((p-wrist(t)).Magnitude<tolerance)
	assert((p-previous).Magnitude<6, "Salto en la muñeca")
	height=math.min(height,p.Y)
	if (p-previous).Magnitude<.01 then still+=1 end
	if p.Y-height>3 then air+=1 end
	previous=p
end
assert(air>6 and still>75 and textures==1)
-- Medir las ocho muñecas durante el recorrido. Cada una se planta y
-- despega, y cabe entre las fachadas reservadas por el exportador.
local hills=req(shared.road.Hills)
local lanes=hills.rows(req(shared.road.Pasture).palms)
local mouth=req(shared.appearances.road.Basin).mouth
local planted, lifted={},{}
for j=0,180 do
	local t=j/10
	local pose, base=walk.march(t),course.pathOfVigilia(t)
	for k=1,8 do
		local p=(base*pose[k*5]).Position-mouth
		if p.Y < 3.5 then
			local clear=false
			for _,bounds in lanes do
				local a,b,c,d=table.unpack(bounds)
				if p.X>a and p.X<b and p.Z>c and p.Z<d then clear=true end
			end
			assert(clear,"Palma fuera de la calle "..k.." en "..t)
			planted[k]=true
		end
		if p.Y>9 then lifted[k]=true end
	end
end
for i=1,8 do assert(planted[i] and lifted[i]) end
local shift=wrist(12)-rest
assert((shift-r.Vector3.zAxis*course.giant*course.stride).Magnitude<.002)
walker:clear()
assert(textures==0 and released==1 and not map:FindFirstChild("Vigilia"))
-- Agotar el presupuesto de imágenes no obliga a perder los huesos ni la piel.
for _, cause in {"budget","write"} do
	mode=cause
	walker:update(map,150)
	assert(textures==0 and painted==19584 and #colors>100 and #colors<256)
	local dark,teeth=false,false
	for _,rgb in colors do
		if rgb.R<.1 and rgb.G<.1 and rgb.B<.1 then dark=true end
		if rgb.R>.8 and rgb.G>.65 and rgb.B<.6 then teeth=true end
	end
	assert(dark and teeth)
	walker:update(map,320,10)
	part=assert(map.Vigilia:FindFirstChild("Vigilia_Walk"))
	assert((hand()-wrist(10)).Magnitude<tolerance)
	walker:clear()
	assert(textures==0 and not map:FindFirstChild("Vigilia"))
end
assert(released==3)
print("Atlas sin EditableImage ·",#colors,"colores en",painted,"triángulos.")
mode="denied"
walker:update(map,300,2)
local model=map.Vigilia
local palms=0
for _,obj in model:GetChildren() do
	assert(obj.Anchored and not obj.CanTouch and not obj.CanCollide and not obj.CanQuery)
	if obj.Name=="Palma" then palms+=1 end
end
assert(palms==8 and model:FindFirstChild("Diente"))
local last=model.Palma.CFrame
walker:update(map,321,5)
assert(last~=model.Palma.CFrame)
walker:clear()
assert(not map:FindFirstChild("Vigilia"))
print("Vigilia · 42 huesos, 8 palmas, textura, pesos, apoyo, paso cíclico y alternativa nativa.")

-- Cada participante conserva su lugar al borde. El apoyo de la primera mano
-- derecha a los diez segundos y el regreso al mirador deben caber en el visor.
local take=req(client.LastLook)
local steps={}
local frames=0
for i=32,180 do steps[i]=walk.march(i/10) end
for _,ratio in {21/9,16/9,4/3,1,9/16,375/812,2/5} do
	local narrow=take.portrait(ratio)
	for _,position in {-1.455,-.485,.485,1.455} do
		local at=hills.hill(321.74,151.11+position)+r.Vector3.yAxis*3
		for _,still in {false,true} do
			for i=32,180 do
				local t=i/10
				local shot=take.finalShot(at,t,narrow,still)
				assert(shot.fov>0 and shot.fov<=120)
				local function visible(v,label,margin)
					local q=shot.cf:PointToObjectSpace(v)
					local h=-q.Z*math.tan(math.rad(shot.fov/2))*(margin or .92)
					assert(math.abs(q.Y)<h and math.abs(q.X)<h*ratio,
						label.." fuera de plano en "..t.." s con proporción "..ratio)
				end
				local path=course.pathOfVigilia(t)
				if t<take.rooftops or t>=take.panorama then
					assert(shot.full)
					visible(at+r.Vector3.yAxis*1.6,"Cabeza")
					visible(path.Position+r.Vector3.yAxis*145,"Dorso")
					if t>=take.panorama then
						visible(at-r.Vector3.yAxis*3,"Pies")
						for j=5,40,5 do visible((path*steps[i][j]).Position,"Muñeca "..j) end
					end
				elseif t<10.63 then
					assert(not shot.full)
					for j=25,27 do visible((path*steps[i][j]).Position,"Mano derecha",.8) end
				else
					visible(path.Position+r.Vector3.yAxis*133,"Fauces")
				end
				frames+=1
			end
		end
		for _,range in {{3.2,8.09},{8.1,10.62},{10.63,13.34},{13.35,18}} do
			local a=take.finalShot(at,range[1],narrow,true)
			local b=take.finalShot(at,range[2],narrow,true)
			assert(a.cf==b.cf and a.fov==b.fov,"Movimiento en una toma reducida")
		end
	end
end
print("Mirador ·",frames,"encuadres, cuatro posiciones y siete proporciones.")
