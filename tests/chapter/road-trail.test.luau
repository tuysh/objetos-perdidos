-- Recorrer el rastro real de El otro lado en ambos sentidos, incluso por las laderas.
local r = require("@lune/roblox")
local rt = require("../support/chapter-runtime")("game")
local shared, req = rt.game.ReplicatedStorage.Game, rt.req
local hills = req(shared.road.Hills)
local route = hills.rows(req(shared.road.Pasture).soles)
local track = req(shared.appearances.road.Countryside).Footprints.new()
local parent = r.Instance.new("Model")
parent.Parent = rt.game.Workspace
local seen, peak, pieces, checked = {}, 0, 0, {}
local function sample(index)
    local mark = route[index]
    local pos = hills.hill(mark[1], mark[2], 1)
    track:update(parent, pos)
    local visible = parent:GetChildren()
    peak = math.max(peak, #visible)
    assert(#visible > 0)
    local expected = 0
    for _, point in route do
        if (hills.hill(point[1],point[2],.01)-pos).Magnitude < 36*hills.metre then expected += 1 end
    end
    assert(#visible == expected, "Quedó un hueco en el rastro "..index)
    for _, model in visible do
        if not seen[model] then seen[model]=true pieces+=1 end
        local heel = model.Suela.CFrame.Position
        local id = tostring(heel)
        if checked[id] then continue end
        checked[id]=true
        local count=0
        for _, part in model:GetChildren() do
            assert(part.Anchored and not part.CanQuery and not part.CanTouch and not part.CanCollide)
            if part.Name ~= "Suela" then continue end
            count+=1
            for _, sx in {-1,1} do
                for _, sz in {-1,1} do
                    local corner = part.CFrame * r.Vector3.new(sx*part.Size.X/2,0,sz*part.Size.Z/2)
                    local xy = hills.survey(corner)
                    local lift = corner.Y - hills.hill(xy.x,xy.y).Y
                    assert(lift>.023 and lift<.049, "Apoyo irregular en la pisada "..id.." ("..lift..")")
                end
            end
        end
        assert(count==3)
    end
end
for i=1,#route,9 do sample(i) end
track:update(parent, hills.hill(0,1,1))
assert(#parent:GetChildren() == 0)
for i=#route,1,-9 do sample(i) end
local total=0
for _ in checked do total+=1 end
assert(total==521 and peak==pieces and peak<120)
track:clear()
assert(#parent:GetChildren()==0)
print("El otro lado ·",total,"pisadas,",12*total,"apoyos comprobados,",pieces,"modelos reutilizados.")
