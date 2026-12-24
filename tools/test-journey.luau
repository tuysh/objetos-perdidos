-- npm run build && lune run tools/test-journey
local test = require("./load-place")("game.rbxlx")
local game = test.place
local shared = game.ReplicatedStorage.Game
local Map = test.load(shared.dream.Map)
local Album = test.load(shared.dream.Album)
local Journey = test.load(game.ServerScriptService.Game.dream.Journey).Journey
local Story = test.load(shared.story.Dream)
local wings = test.load(shared.story.Vigil).wings
local Fragments = test.load(game.ReplicatedStorage.Common.Fragments)
local pairsOfClues = {
	{ "Skip", "Diario" }, { "Swing", "Reloj" }, { "Reflection", "Anillo" },
	{ "Chair", "Caja" }, { "Shadow", "Medalla" }, { "Beacon", "Brujula" },
}

for seed=0,Map.MAP_COUNT-1 do
	local map = Map.generateMap(seed)
	local seam = 9+seed%3
	local run = Journey.new(map,seam)
	assert(#run:album().links==0 and not run:album().positions.Hall)
	assert(not run:act("EnterHouse").line and run:visible("Latch") and not run:visible("LastPath"))
	assert(not run:act("Llave").line and not run:act("Foto").line and not run:act("Window").line)
	assert(not run:act("HallCorner").line and not run:act("PoolCorner").line)
	assert(not run:arrive("Bedroom").line and not run.found.Foto)
	local a,b = table.unpack(map.links[seam])
	local first = run:arrive(a,map.routes[a].cross).changed
	assert(first)
	assert(#run:album().links==1 and run:album().positions[b])
	local again = run:arrive(a,map.routes[a].cross).changed
	assert(not again and not run.flags.Memory)
	assert(run:arrive(b,map.routes[b].cross).line=="Memory")
	assert(not run:arrive(b,map.routes[b].cross).line and #run:album().links==1)
	local function photo()
		local first = if seed%2==0 then "Lift" else "Board"
		local x = if first=="Lift" then "HallCorner" else "PoolCorner"
		local y = if first=="Lift" then "PoolCorner" else "HallCorner"
		run:act(first)
		assert(run:act(x).line==x and not Album.hasPhoto(run.flags))
		assert(Story.hint("Field",run:album())~=Story.hints.Field)
		local room = if first=="Lift" then "Hall" else "Pool"
		assert(Story.discovered(room,run:album()) and Story.hint(room,run:album())~=Story.hints[room])
		run:act(if first=="Lift" then "Board" else "Lift")
		assert(run:act(y).line=="Together" and Album.hasPhoto(run.flags))
		assert(not run:act(x).line and not run:act(y).line)
		if seed%7==0 then assert(run:act("Table").line=="Together") end
		assert(Story.hint(room,run:album())==Story.lines.Together)
		assert(run:arrive("Bedroom").line=="Foto" and not run:arrive("Bedroom").line)
		local held = Album.pendingCount(run:album())
		assert(held>0 and held+run.count<=7)
		assert(Story.countLabel(run:album()):find(string.format(Story.album.inBag,held),1,true))
		assert(Story.hint("Field",run:album())==Story.album.pending)
		run:act("Table")
		assert(Album.pendingCount(run:album())==0 and Story.hint("Field",run:album())~=Story.hints.Field)
		if run.count<7 then assert(run:act("Table").line=="More") end
		assert(Album.hasPhoto(run.flags) and run:visible("ExtraBed") and run:visible("ExtraPillow"))
	end
	local at = seed%7
	for i=1,6 do
		if at==i-1 then photo() end
		local clue,item = table.unpack(pairsOfClues[1+(seed+i)%6])
		assert(not run:act(item).line)
		assert(run:available(clue))
		if clue=="Shadow" then
			local n=1+seed%3
			assert(not run:act("Case"..n).line)
			assert(run:act(clue).line=="Ticket"..n and not run:visible(item))
			assert(run:act("Case"..(n%3+1)).line=="Mismatch"..n and not run:visible(item))
			assert(run:act("Case"..n).line==clue and run:visible(item))
			assert(not run:act("Case"..n).line and not run:available(clue))
		elseif clue=="Beacon" then
			assert(not run:act("Follow").line)
			assert(run:act(clue).line=="Lit" and not run:visible(item))
			assert(run:act("Follow").line=="Surf" and not run:visible(item))
			assert(run:act("Follow").line==clue and run:visible(item))
			assert(not run:act("Follow").line and not run:available(clue))
		else
			assert(run:act(clue).line==clue and run:visible(item))
			assert(run:available(clue)==(clue~="Chair"))
		end
		assert(run:act(item).line==item and not run:act(item).line)
		assert(not run:available(clue))
		assert(not run:visible(item) and not run:visible("Trace_"..item))
		assert(not run:act("Llave").line and run:visible("Sealed"))
		if seed%3==0 then run:act("Table") end
	end
	if at==6 then photo() end
	run:act("Table")
	assert(run.count==7 and not run:visible("Llave") and not run:act("Llave").line)
	assert(run:act("Table").line=="MissingBoth")
	for room in Album.DISCOVERY do
		assert(Story.localCamera(room,run:album()):find(wings[room],1,true))
	end
	assert(not Story.localCamera("Field",run:album()) and not Story.localCamera("Bedroom",run:album()))
	assert(not run:act("Ninth").line and not run:act("PrintField").line)
	for n,sign in {"Feather","Petal"} do
		if bit32.btest(seed,n) then
			assert(run:signal(sign).changed and not run:signal(sign).changed)
		else
			for j,id in Album.negatives[sign] do
				assert(not run.flags[sign] and not run:visible("Ninth"))
				local shot = "Print"..id
				assert(run:act(shot).changed and not run:act(shot).changed)
				assert(not Story.localCamera(id,run:album()))
				assert(run:visible("Evidence"..id) and run:visible("Negative"..id))
				assert(#Album.remaining(run.flags,sign)==4-j)
			end
		end
		assert(run.flags[sign])
		if n==1 then
			assert(run:act("Table").line=="MissingPetal" and not run:act("Llave").line)
			assert(Story.hint("Bedroom",run:album())==Story.lines.MissingPetal)
		end
	end
	assert(run:visible("Llave"))
	assert(run:available("Ninth")==(seed%4==0))
	if seed%4==0 then assert(run:act("Ninth").line=="Ninth") end
	assert(run:act("Table").line=="Under" and Story.hint("Bedroom",run:album())==Story.lines.Under)
	for _,pair in pairsOfClues do assert(run:visible("Trace_"..pair[2])) end
	assert(run:act("Llave").line=="Llave" and not run:act("Llave").line)
	assert(run:act("Window").line=="Window" and not run:visible("Sealed"))
	assert(not run:act("EnterHouse").line)
	assert(run:act("Table").line=="Path" and run.count==8)
	local seen = {}
	for item,note in run.delivered do
		assert(not seen[note] and run.found[item])
		assert(Story.noteFor(note)==Fragments.fragmentById["nota_"..note].text)
		seen[note]=true
	end
	assert(#seen==8 and run.delivered.Llave==8)
	assert(not run:visible("Latch") and run:visible("LastPath"))
	for _,room in Map.ROOM_IDS do assert(Story.hint(room,run:album())==Story.album.complete) end
	local playerA,playerB = run:act("EnterHouse").line,run:act("EnterHouse").line
	assert(playerA=="End" and playerB=="End")
	assert(run:act("Table").line=="Path" and run.count==8)
end
print("192 recorridos compartidos, foto antes, entre o después de los otros seis hallazgos.")
