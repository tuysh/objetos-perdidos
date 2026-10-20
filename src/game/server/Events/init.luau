-- Las cartas del mazo (server/Deck.luau). Un archivo por evento, mismo id que Config.CARDS.
-- Cada módulo exporta start(ctx) y, si los necesita, stop(ctx), dusk(ctx), eligible(ctx).
-- Los números están en Config.EVENT[id]; los textos en shared/Story/EventCopy.luau.
local Events = {}

for _, child in script:GetChildren() do
	if child:IsA("ModuleScript") then
		Events[child.Name] = require(child)
	end
end

return Events
