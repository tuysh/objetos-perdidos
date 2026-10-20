-- El cuerpo con tu ropa (6.2): un ciclo anterior. Solo si alguien presente ya terminó una partida.
-- La ropa del avatar boca abajo, acomodada como si alguien siguiera adentro; debajo el pasto está
-- más verde. Al tocarla se desinfla despacio. En la bolsa: 10 % del dinero de la partida anterior
-- (tope 500) y 1 nivel gratis de una mejora. Fragmento "ciclo_anterior"; Verdad +15. Una vez por partida.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerScriptService = game:GetService("ServerScriptService")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Copy = require(ReplicatedStorage.Shared.Story.EventCopy)
local EventProps = require(ReplicatedStorage.Shared.Appearances.EventProps)
local Collection = require(ServerScriptService.Common.Collection)

local Event = {}

local function server(name: string)
	return require(script.Parent.Parent[name])
end

local model: Model? = nil
local patch: Model? = nil

local function owner(): Player?
	for _, player in Players:GetPlayers() do
		if Collection.counter(player, "runsFinished") >= 1 and Collection.lastRun(player) then
			return player
		end
	end
	return nil
end

function Event.eligible(): boolean
	return owner() ~= nil
end

local function colorsOf(player: Player): (Color3, Color3)
	local bc = player.Character and player.Character:FindFirstChildOfClass("BodyColors")
	if bc then
		return bc.TorsoColor3, bc.LeftLegColor3
	end
	return Color3.fromRGB(120, 140, 200), Color3.fromRGB(60, 60, 80)
end

function Event.start(ctx)
	local who = owner()
	if not who then
		return
	end
	local TerrainGen = server("TerrainGen")
	local half = Config.MAP_SIZE / 2 - 50
	local x, z = ctx.rng:NextInteger(-half, half), ctx.rng:NextInteger(-half, half)
	if Vector2.new(x, z).Magnitude < 90 then
		x, z = x + 120, z - 120
	end
	local pos = Vector3.new(x, TerrainGen.groundAt(x, z), z)
	patch = Instance.new("Model")
	patch.Name = "PastoMasVerde"
	EventProps.greenPatch(pos, 4, patch :: Model, TerrainGen.groundAt)
	patch.Parent = workspace
	local shirt, pants = colorsOf(who)
	model = EventProps.clothes(CFrame.new(pos) * CFrame.Angles(0, ctx.rng:NextNumber() * 6, 0), shirt, pants, workspace)
	local hit = Instance.new("Part")
	hit.Anchored, hit.CanCollide, hit.Transparency = true, false, 1
	hit.Size = Vector3.new(4, 2, 6)
	hit.CFrame = model:GetPivot() * CFrame.new(0, 1, -1)
	hit.Parent = model
	local prompt = Instance.new("ProximityPrompt")
	prompt.ActionText = "Tocar"
	prompt.HoldDuration = 1
	prompt.RequiresLineOfSight = false
	prompt.MaxActivationDistance = 8
	prompt.Parent = hit
	prompt.Triggered:Connect(function(player)
		if not prompt.Parent or not model then
			return
		end
		prompt:Destroy()
		local m = model
		-- Se desinfla despacio
		task.spawn(function()
			for i = 1, 30 do
				if not m.Parent then
					return
				end
				m:ScaleTo(math.max(0.35, 1 - i * 0.022))
				task.wait(0.1)
			end
		end)
		Remotes.Notify:FireClient(player, Copy.lines.bodyFound)
		local last = Collection.lastRun(who)
		local cfg = Config.EVENT.Cuerpo
		local money = math.min(cfg.moneyCap, math.floor((last and last.money or 0) * cfg.moneyShare))
		server("PlayerData").addMoney(player, money)
		local profile = server("PlayerData").get(player)
		local gift = "nada"
		if profile then
			local options = {}
			for _, id in Config.UPGRADE_ORDER do
				if profile.Upgrades[id] < #Config.UPGRADES[id].costs then
					table.insert(options, id)
				end
			end
			if #options > 0 then
				local id = options[math.random(#options)]
				profile.Upgrades[id] += 1
				gift = Config.UPGRADES[id].name
				server("PlayerData").sync(player)
			end
		end
		Remotes.Notify:FireClient(player, string.format(Copy.lines.bodyGift, money, gift))
		local Run = server("Run")
		Run.fragment("ciclo_anterior")
		Run.addMeter(15)
	end)
end

function Event.stop()
	if model then
		model:Destroy()
		model = nil
	end
	if patch then
		patch:Destroy()
		patch = nil
	end
end

return Event
