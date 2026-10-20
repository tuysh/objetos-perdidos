-- Carteles SE BUSCA (6.2): seis carteles en postes por el campo con la foto familiar y una cara
-- borrosa. Se pueden arrancar: 15 cada uno; los 6 antes del atardecer, +60 extra.
-- Fragmento "se_busca"; cada cartel arrancado = Víctima +2.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Copy = require(ReplicatedStorage.Shared.Story.EventCopy)
local EventProps = require(ReplicatedStorage.Shared.Appearances.EventProps)

local Event = {}

local function server(name: string)
	return require(script.Parent.Parent[name])
end

local folder: Folder? = nil
local left = 0

function Event.start(ctx)
	local cfg = Config.EVENT.SeBusca
	local TerrainGen = server("TerrainGen")
	folder = Instance.new("Folder")
	folder.Name = "SeBusca"
	folder.Parent = workspace
	left = cfg.posters
	local half = Config.MAP_SIZE / 2 - 30
	for _ = 1, cfg.posters do
		local x, z = ctx.rng:NextInteger(-half, half), ctx.rng:NextInteger(-half, half)
		if Vector2.new(x, z).Magnitude < 70 then
			x, z = x + 90, z + 90
		end
		local cf = CFrame.new(x, TerrainGen.groundAt(x, z), z) * CFrame.Angles(0, ctx.rng:NextNumber() * 6, 0)
		local model = Instance.new("Model")
		model.Name = "Cartel"
		local paper = EventProps.poster(cf, model)
		model.Parent = folder
		local prompt = Instance.new("ProximityPrompt")
		prompt.ActionText = "Arrancar"
		prompt.ObjectText = Copy.poster.title
		prompt.HoldDuration = 0.6
		prompt.RequiresLineOfSight = false
		prompt.MaxActivationDistance = 8
		prompt.Parent = paper
		prompt.Triggered:Connect(function(player)
			if not paper.Parent then
				return
			end
			paper:Destroy()
			left -= 1
			local Run = server("Run")
			server("PlayerData").addMoney(player, cfg.each)
			Run.addMeter(-2)
			Run.fragment("se_busca")
			Remotes.Notify:FireClient(player, string.format(Copy.lines.poster, cfg.each))
			if left <= 0 then
				server("PlayerData").addMoney(player, cfg.allBonus)
				Remotes.Notify:FireAllClients(string.format(Copy.lines.posterAll, cfg.allBonus))
			end
		end)
	end
end

function Event.stop()
	if folder then
		folder:Destroy()
		folder = nil
	end
end

return Event
