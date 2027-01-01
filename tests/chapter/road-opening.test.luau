-- Óptica del despertar y de los contactos del sedán. Proyectar sobre el visor
-- a partir de la misma cámara que se entrega al cliente, sin WorldToViewportPoint.
local r = require("@lune/roblox")
local rt = require("../support/chapter-runtime")("game")
local game,req = rt.game,rt.req
local client = game.StarterPlayer.StarterPlayerScripts.Game.road
local shared = game.ReplicatedStorage.Game
rt.test.services.GuiService={ReducedMotionEnabled=false}
rt.test.services.VRService={VREnabled=false}
local route=req(shared.road.Route)
local bedroom=req(shared.appearances.road.Parts).assemble(nil,"Room")
local intro=req(client.Awakening).Awakening.new()
local motion=req(client.DriverPose)
local driver=req(client.Driver).DriverScene.new()
local camera=r.Instance.new("Camera")
local root=r.Instance.new("Part")
local s={phase="bed",slot=0}
local count=0
local function check(point,margin,what,f)
    local q=camera.CFrame:PointToObjectSpace(point)
    local half=-q.Z*math.tan(math.rad(camera.FieldOfView/2))
    local ratio=camera.ViewportSize.X/camera.ViewportSize.Y
    assert(camera.FieldOfView<=120 and camera.FieldOfView>0)
    assert(half>0 and math.abs(q.X)<half*ratio*margin and math.abs(q.Y)<half*margin,
        what.." fuera de cuadro en "..f.." a "..ratio.." ("..q.X/(half*ratio)..", "..q.Y/half..")")
    count+=1
end
local function corners(name,f)
    local obj=bedroom[name]
    for x=-1,1,2 do for y=-1,1,2 do for z=-1,1,2 do
        local at=obj.CFrame*(obj.Size*r.Vector3.new(x,y,z)/2)+route.roomOffset(s.slot)
        check(at,.96,name,f)
    end end end
end
for _,ratio in {21/9,16/9,4/3,1,9/16,375/812,2/5} do
    camera.ViewportSize=r.Vector2.new(ratio*1000,1000)
    for _,reduced in {false,true} do
        rt.test.services.GuiService.ReducedMotionEnabled=reduced
        root.Position=route.point(-4.5,0,3)
        s.slot=if reduced then 3 else 0
        for f=177,276 do
            s.introAt=game.Workspace:GetServerTimeNow()-f/30
            intro:update(camera,s,root,75)
            if f<=234 or reduced then
                corners("Pantalla.001",f)
                corners("Cinco_minutos_más",f)
            end
            corners("Sol.002",f)
        end
        root.Position=route.point(1,25,3)
        camera.CFrame=r.CFrame.new(root.Position+r.Vector3.yAxis*1.6)
        camera.FieldOfView=75
        local who={search=true,inserted=false}
        for _,f in {19,25,29,35,39,43,87,139,183,242,261,299,323,367,391,461,515,519,523,529,535} do
            local take=motion.driverTake(f,who,reduced)
            driver:view(camera,root,take)
            if f==242 or f==261 or f==299 or f==391 then check(take.key.Position,.93,"Llaves",f) end
            if f==87 or f==183 or f==323 or f==391 or f==461 then check(take.left.Position,.96,"Izquierda",f) end
            if f<=43 or f==139 or f==261 or f==299 or f==367 or f==391 or f>=515 then
                check(take.right.Position,.96,"Derecha",f)
            end
        end
        driver:view(camera,root,nil)
        assert(camera.FieldOfView==75 and camera.CameraType==r.Enum.CameraType.Custom)
    end
end
intro:destroy()
bedroom:Destroy()
print("Despertar ·",count,"proyecciones de pantalla, tecla, llavero y manos en siete proporciones.")
