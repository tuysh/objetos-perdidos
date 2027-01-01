-- El álbum se prepara al abrir y diferencia la espera, los datos temporales y las marcas personales.
local r = require("@lune/roblox")
local rt = require("../support/ui-runtime")()
local req, game = rt.req, rt.game
local collection = req(rt.common.CollectionUi).collectionUi
local ui = req(rt.common.ui)
rt.simulateLists(ui)
local remotes = game.ReplicatedStorage.CollectionRemotes
local copy = req(game.ReplicatedStorage.Common.CollectionCopy).CollectionCopy
local sent = {}
r.implementMethod("RemoteEvent", "FireServer", function(event, ...)
	table.insert(sent, { name = event.Name, ... })
end)
rt.device:use("touch")
rt.viewport(320,568)
collection:start()
local layer = rt.gui.CollectionUi
local frame = layer.Panel
local body = frame.Body
local function text(value)
	for _, label in body:GetDescendants() do
		if label:IsA("TextLabel") and label.Text == value then return label end
	end
end
local function open(tab)
	collection:open(tab)
	rt.show(frame, true)
end
assert(not frame.Visible and #body:GetDescendants() < 8, "Se crearon las filas de un álbum cerrado")
open("fragments")
assert(text(copy.loading) and not text(copy.unknownName))
local snapshot = {
	achievements = {}, collectibles = {}, fragments = { nota_1 = true, futuro = true },
	skins = { manta = true }, equipped = {}, requests = {},
	counters = { runsFinished = 2, sewerVisits = 1 },
	records = { best = 12, weekBest = 7, bestScore = 23.54 },
	hardRecords = { best = 0 },
}
local function publish()
	remotes.Snapshot.OnClientEvent:Fire(snapshot)
end
publish()
local fragments = req(game.ReplicatedStorage.Common.Fragments).FRAGMENTS
local hint = text(fragments[2].hint)
assert(text(fragments[1].title) and not text(fragments[2].title) and hint)
assert(hint.AutomaticSize == r.Enum.AutomaticSize.Y)
assert(text(copy.fragmentsCount(1,#fragments)))
rt.show(frame,false)
local cached = #body:GetDescendants()
snapshot.saveState = "temporary"
publish()
assert(#body:GetDescendants() == cached and not text(copy.temporary))
open("records")
assert(text(copy.temporary) and text(copy.bestNight(12)) and not text(copy.hardHeader))
assert(text(copy.weekBest(7)) and text(copy.bestScore(23.54)))
snapshot.hardRecords = { best = 19, weekBest = 13, bestScore = 31 }
snapshot.saveState = "delayed"
publish()
assert(text(copy.delayed) and not text(copy.temporary))
assert(text(copy.hardHeader) and text(copy.bestNight(12)) and text(copy.bestNight(19)))
assert(text(copy.weekBest(13)) and text(copy.bestScore(31)))
snapshot.saveState = nil
publish()
assert(not text(copy.delayed) and not text(copy.temporary))
rt.show(frame,false)
rt.device:use("gamepad")
open("skins")
local controls = function() return body:FindFirstChild("skin_manta",true) end
local hat = controls()
assert(hat and hat.Text == copy.skinPutOn)
rt.test.services.GuiService.SelectedObject = hat
hat.Activated:Fire()
assert(sent[1].name == "Equip" and sent[1][1] == "hat" and sent[1][2] == "manta")
snapshot.equipped = { hat = "manta" }
publish()
assert(controls().Text == copy.skinTakeOff and rt.test.services.GuiService.SelectedObject == controls())
controls().Activated:Fire()
assert(sent[2][1] == "hat" and sent[2][2] == "")
rt.show(frame,false)
assert(not ui.isModalOpen() and layer.OpenCollection.Visible)
print("Álbum bajo demanda, pistas sin revelar, avisos de guardado, marcas por modo y mando sobre cosméticos.")
