-- lune run tools/test-journey
local Map = require("../src/game/shared/DreamMap")
local Journey = require("../src/game/server/Dream/Journey")
local Story = require("../src/game/shared/Story/Dream")
local pairsOfClues = {
	{ "Skip", "Diario" }, { "Swing", "Reloj" }, { "Reflection", "Anillo" },
	{ "Chair", "Caja" }, { "Shadow", "Medalla" }, { "Beacon", "Brujula" },
}

for seed=0,Map.count-1 do
	local map = Map.generate(seed)
	local seam = 9+seed%3
	local run = Journey.new(map,seam)
	assert(#run:album().links==0 and not run:album().positions.Hall)
	assert(not run:act("EnterHouse") and run:visible("Latch") and not run:visible("LastPath"))
	assert(not run:act("Llave") and not run:act("Foto") and not run:act("Window"))
	assert(not run:act("HallCorner") and not run:act("PoolCorner"))
	assert(not run:arrive("Bedroom") and not run.found.Foto)
	local a,b = table.unpack(map.links[seam])
	local _,first = run:arrive(a,map.routes[a].cross)
	assert(first)
	assert(#run:album().links==1 and run:album().positions[b])
	local _,again = run:arrive(a,map.routes[a].cross)
	assert(not again and not run.flags.Memory)
	assert(run:arrive(b,map.routes[b].cross)=="Memory")
	assert(not run:arrive(b,map.routes[b].cross) and #run:album().links==1)
	local function photo()
		local first = if seed%2==0 then "Lift" else "Board"
		local x = if first=="Lift" then "HallCorner" else "PoolCorner"
		local y = if first=="Lift" then "PoolCorner" else "HallCorner"
		run:act(first)
		assert(run:act(x)==x and not run:photo())
		local room = if first=="Lift" then "Hall" else "Pool"
		assert(Story.discovered(room,run:album()) and Story.hint(room,run:album())~=Story.hints[room])
		run:act(if first=="Lift" then "Board" else "Lift")
		assert(run:act(y)=="Together" and run:photo())
		assert(not run:act(x) and not run:act(y))
		if seed%7==0 then assert(run:act("Table")=="Together") end
		assert(Story.hint(room,run:album())==Story.lines.Together)
		assert(run:arrive("Bedroom")=="Foto" and not run:arrive("Bedroom"))
		run:act("Table")
		assert(run:photo() and run:visible("ExtraBed") and run:visible("ExtraPillow"))
	end
	local at = seed%7
	for i=1,6 do
		if at==i-1 then photo() end
		local clue,item = table.unpack(pairsOfClues[1+(seed+i)%6])
		assert(not run:act(item))
		assert(run:available(clue))
		assert(run:act(clue)==clue and run:visible(item))
		assert(run:available(clue)==(clue~="Chair"))
		assert(run:act(item)==item and not run:act(item))
		assert(not run:available(clue))
		assert(not run:visible(item) and not run:visible("Trace_"..item))
		assert(not run:act("Llave") and run:visible("Sealed"))
		if seed%3==0 then run:act("Table") end
	end
	if at==6 then photo() end
	run:act("Table")
	assert(run.count==7 and run:visible("Llave"))
	assert(run:act("Table")=="Under" and Story.hint("Bedroom",run:album())==Story.lines.Under)
	for _,pair in pairsOfClues do assert(run:visible("Trace_"..pair[2])) end
	assert(run:act("Llave")=="Llave" and not run:act("Llave"))
	assert(run:act("Window")=="Window" and not run:visible("Sealed"))
	assert(not run:act("EnterHouse"))
	assert(run:act("Table")=="Path" and run.count==8)
	assert(not run:visible("Latch") and run:visible("LastPath"))
	for _,room in Map.rooms do assert(Story.hint(room,run:album())==Story.album.complete) end
	local playerA,playerB = run:act("EnterHouse"),run:act("EnterHouse")
	assert(playerA=="End" and playerB=="End")
	assert(run:act("Table")=="Path" and run.count==8)
end
print("192 recorridos compartidos, foto antes, entre o después de los otros seis hallazgos.")
