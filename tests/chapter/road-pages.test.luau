-- Medir solo los módulos gráficos que abre el cliente antes de ver el cuarto.
require("../support/compressed-pages")
local rt = require("../support/chapter-runtime")("game")
local scripts = rt.game.StarterPlayer.StarterPlayerScripts
local road = scripts.Game.road
local atlas = road.baked
rt.test.provide(scripts.Common.Input, {})
rt.test.provide(scripts.Common.ui, {})
rt.req(road.RoadClient)
local pages = {}
for _, data in atlas:GetDescendants() do
    local image = data.Name:match("Page%d+$") or (data.Parent.Name=="finishes" and data.Name~="Catalog")
    if image and data:IsA("ModuleScript") and not data.Name:match("^VigiliaWalk") then
        assert(not rt.test.isLoaded(data), "Carga anticipada de "..data.Name)
        assert(not data.Source:match("require%s*%("), "Una página de datos importó código "..data.Name)
        table.insert(pages,data)
    end
end

-- Solo se abre el primer reflejo. La ciudad y los otros dos siguen cerrados.
local resources = rt.req(road.Resources)
local mirrors = rt.req(atlas.Reflections).reflections
local pixels = resources.unpackPage(mirrors[1])
assert(buffer.len(pixels)==320*320*4)
for _, page in pages do
    assert(rt.test.isLoaded(page)==(page.Name:match("^Mirror0Page")~=nil),page.Name)
end

-- Recorrer los índices del empaquetador. Todas las páginas deben resolver su
-- exportación y formar bloques zstd válidos, incluidos los materiales opcionales.
local visited = {}
local function check(value)
    if type(value)~="table" or visited[value] then return end
    visited[value]=true
    if type(value[1])=="table" and value[1].source then
        assert(buffer.len(resources.unpackPage(value))>0)
    else
        for _,entry in value do check(entry) end
    end
end
for _, name in {"BankPrint","City","Daylight","Hills","Horizon","Paving","Reflections",
                "Sculptures","Undergrowth","Vapor","Vigilia"} do
    check(rt.req(atlas[name]))
end
check(rt.req(atlas.finishes.Catalog))
assert(#pages>0)
for _, page in pages do assert(rt.test.isLoaded(page), "Página sin índice "..page.Name) end
print("Capítulo 1 · cero páginas gráficas en el arranque,",#pages,"verificadas bajo demanda.")
