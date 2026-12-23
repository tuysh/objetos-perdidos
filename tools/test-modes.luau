-- npm run build && lune run tools/test-modes
local test = require("./load-place")("game.rbxlx")
local storage = test.place.ReplicatedStorage
local modes = test.load(storage.Common.GameMode)
local rules = test.load(storage.Game.Rules)

for _,beds in {1,2,4,6} do
	local data = modes.tripFor("dream",beds,{"SinEco"})
	local result = modes.readTrip(data)
	assert(result.mode=="dream" and result.beds==beds and not result.mods)
end
for _,mode in {"normal","hard"} do
	local data = modes.tripFor(mode,6,{"SinEco","SinEco"})
	local result = modes.readTrip(data,"dream")
	assert(result.mode==mode and result.beds==nil and #result.mods==1)
	assert(rules.rulesFor(mode).storyOn == (mode=="normal"))
end
for _,bad in {0/0,math.huge,5,-1,2.5,"2",false,{}} do
	assert(modes.readTrip({mode=bad}).mode=="normal")
	assert(modes.readTrip({mode="dream",beds=bad}).beds==1)
end
assert(modes.readTrip(nil).mode=="normal")
assert(modes.readTrip(nil,"dream").mode=="dream")
assert(modes.readTrip(nil,"hard").mode=="hard")
assert(modes.readTrip({mode="hard",mods=false}).mode=="hard")
assert(modes.readTrip({mode="normal",mods={true,4,"SinEco",false}}).mods[1]=="SinEco")
assert(#test.load(storage.Common.Fragments).FRAGMENTS==27)
print("Tres destinos, cuatro tamaños de cuarto, datos inválidos y reglas de historia comprobados.")
