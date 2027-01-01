-- La versión sin EditableMesh conserva el apoyo de la mano al bajar a las casas.
local r = require("@lune/roblox")
require("../support/compressed-pages")
local rt = require("../support/chapter-runtime")("game")
local game, req = rt.game, rt.req
local shared = game.ReplicatedStorage.Game
local client = game.StarterPlayer.StarterPlayerScripts.Game.road
local basin = req(shared.appearances.road.Basin)
local course = req(shared.appearances.road.Palms)
local camera, walk = req(client.LastLook), req(client.Vigilia)
local calls = 0
assert(not basin.simplifiedCity(function()
    calls += 1
    return calls < 3
end))
assert(calls == 3)
local map = basin.simplifiedCity(function() return true end)
local all = map:GetChildren()
local walls, details, nearby = {}, {}, {}
local roads, roofs, doors = 0, 0, 0
for _, p in all do
    assert(p.Anchored and not p.CastShadow and not p.CanTouch and not p.CanCollide and not p.CanQuery)
    local delta = p.CFrame.Position - basin.mouth
    if (delta-r.Vector3.new(-485,0,-12)).Magnitude < 98 then table.insert(nearby,p) end
    if p.Name=="Fachada" then
        table.insert(walls,p)
    elseif p.Name=="Calle" then
        roads += 1
        if p.CFrame.UpVector.Y > .99999 then
            local y = delta.Y + p.Size.Y/2
            assert(y <= .001 and y > -.05, "La calle tapa los dedos")
        end
    elseif p.Name=="Teja" then
        if p:IsA("WedgePart") then roofs += 1 end
    elseif p.Name~="Pozo" then
        if p.Name=="Puerta" then doors += 1 end
        table.insert(details,p)
    end
end
assert(roads==1560 and #walls==1517 and #all<=5000)
assert(doors>20 and roofs==8*doors and #details>=5*doors)
-- Las ventanas, incluso en caras negativas del eje, quedan fuera del muro.
for _, pane in details do
    local attached=false
    for _, wall in walls do
        local v = wall.CFrame:PointToObjectSpace(pane.CFrame.Position):Abs()-wall.Size/2
        local gap = math.max(v.X,v.Z)
        if gap > .04 and gap < .14 and v.Y < 0 then attached=true break end
    end
    assert(attached, "Abertura oculta o separada de la fachada")
end
local rays=0
for i=81,106 do
    local t=i/10
    local path, pose=course.pathOfVigilia(t),walk.march(t)
    for _, still in {false,true} do
        local eye=camera.finalShot(r.Vector3.zero,t,0,still).cf.Position
        for j=25,27 do
            local target=(path*pose[j]).Position
            for _,p in nearby do
                local start = p.CFrame:PointToObjectSpace(eye)
                local dir = p.CFrame:VectorToObjectSpace(target-eye)
                local a,b = (-p.Size/2-start)/dir,(p.Size/2-start)/dir
                local entry,exit = a:Min(b),a:Max(b)
                assert(math.max(0,entry.X,entry.Y,entry.Z)>math.min(1,exit.X,exit.Y,exit.Z),
                    p.Name.." delante de la mano en "..t.." s")
            end
            rays+=1
        end
    end
end
map:Destroy()
print("Ciudad nativa ·",#all,"piezas,",doors,"viviendas en primer plano y",rays,"líneas de visión libres.")

-- Retener la conversión de mallas y soltarla después de preparar los anillos.
local hills = req(shared.road.Hills)
local scene = req(client.OtherSide).OtherSide.new()
local world = r.Instance.new("Model")
local pending = {}
local defer = rt.task.defer
local function hold()
    rt.task.defer=function(fn) table.insert(pending,fn) end
end
local function release()
    rt.task.defer=defer
    for _,fn in pending do fn() end
    table.clear(pending)
end
scene:update(world,true,hills.hill(1,5,1))
hold()
scene:update(world,true,hills.hill(150,125,1))
local country=game.Workspace.Pradera
local first=#pending
assert(first>0)
scene:update(world,true,hills.highField)
assert(#pending==first)
rt.task.wait(2.1)
scene:update(world,true,hills.highField)
assert(#pending==first+1 and not country:FindFirstChild("Anillos"))
local fallback=table.remove(pending)
fallback()
scene:update(world,true,hills.rim)
local city=assert(country:FindFirstChild("Anillos"))
release()
scene:update(world,true,hills.rim,game.Workspace:GetServerTimeNow())
assert(country.Anillos==city and country.Vigilia and not country:FindFirstChild("Ciudad hundida"))
scene:update(world,false,hills.highField)
assert(not city.Parent and not country.Parent)

-- Salto de prueba directo al borde, retroceso y reentrada con trabajos pendientes.
hold()
scene:update(world,true,hills.rim)
local old=game.Workspace.Pradera
assert(old.Horizonte.Talud and old.Horizonte.Fondo)
local count=#pending
scene:update(world,true,hills.rim)
assert(#pending==count)
scene:update(world,true,hills.highField)
assert(not old:FindFirstChild("Horizonte"))
scene:update(world,false,hills.highField)
scene:update(world,true,hills.rim)
local fresh=game.Workspace.Pradera
assert(fresh~=old and fresh.Horizonte.Fondo)
release()
scene:update(world,true,hills.rim)
assert(fresh.Anillos.Talud and not fresh:FindFirstChild("Horizonte") and not old.Parent)
scene:update(world,false,hills.highField)
assert(not fresh.Parent)
print("Mirador · carga lenta, horizonte provisional y descarte de resultados tardíos.")
