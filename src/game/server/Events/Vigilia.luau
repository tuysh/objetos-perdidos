-- Vigilia de velas (6.2, carta de noche): cinco velas alrededor del refugio; el hijo las apaga al
-- pasar. Volver a encenderlas exige salir. Mientras las 5 estén encendidas el hijo no rompe partes
-- (Creature lee nightFlag "noBreak") y, si siguen así al amanecer, bono ×1.5 y fragmento "vigilia".
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Copy = require(ReplicatedStorage.Shared.Story.EventCopy)
local EventProps = require(ReplicatedStorage.Shared.Appearances.EventProps)

local Event = {}

local OUT_RADIUS = 8 -- el hijo apaga las que pasa a esta distancia

local function server(name: string)
	return require(script.Parent.Parent[name])
end

local folder: Folder? = nil
local candles = {} -- { pos, flame, light, lit, prompt }
local conn: RBXScriptConnection? = nil

local function allLit(): boolean
	for _, c in candles do
		if not c.lit then
			return false
		end
	end
	return #candles > 0
end

local function update()
	local Run = server("Run")
	local all = allLit()
	Run.nightFlag("noBreak", all)
	Run.nightFlag("vigilMult", if all then Config.EVENT.Vigilia.bonusMult else 1)
end

local function setLit(c, on: boolean)
	c.lit = on
	c.flame.Transparency = if on then 0 else 1
	c.light.Enabled = on
	c.prompt.Enabled = not on
	update()
end

function Event.start()
	folder = Instance.new("Folder")
	folder.Name = "Vigilia"
	folder.Parent = workspace
	table.clear(candles)
	local TerrainGen = server("TerrainGen")
	local c0 = Config.REFUGE_CENTER
	local n = Config.EVENT.Vigilia.candles
	for i = 1, n do
		local a = (i - 0.5) / n * math.pi * 2
		local x, z = c0.X + math.cos(a) * (Config.REFUGE_RADIUS + 12), c0.Z + math.sin(a) * (Config.REFUGE_RADIUS + 12)
		local pos = Vector3.new(x, TerrainGen.groundAt(x, z), z)
		local flame, light = EventProps.vigilCandle(CFrame.new(pos), folder :: Folder)
		local prompt = Instance.new("ProximityPrompt")
		prompt.ActionText = "Encender"
		prompt.ObjectText = "Vela"
		prompt.RequiresLineOfSight = false
		prompt.MaxActivationDistance = 8
		prompt.Parent = flame
		local c = { pos = pos, flame = flame, light = light, lit = true, prompt = prompt }
		prompt.Triggered:Connect(function(player)
			if not c.lit then
				setLit(c, true)
				Remotes.Notify:FireClient(player, Copy.lines.candleLit)
				if allLit() then
					Remotes.Notify:FireAllClients(Copy.lines.candlesAll)
				end
			end
		end)
		table.insert(candles, c)
		setLit(c, true)
	end
	conn = server("Creature").Moved.Event:Connect(function(pos: Vector3)
		for _, c in candles do
			if c.lit and (Vector3.new(c.pos.X, 0, c.pos.Z) - Vector3.new(pos.X, 0, pos.Z)).Magnitude <= OUT_RADIUS then
				setLit(c, false)
				Remotes.Notify:FireAllClients(Copy.lines.candleOut)
			end
		end
	end)
end

function Event.stop()
	-- Se llama al amanecer, después de cobrar la noche: si llegaron las 5, el fragmento.
	if allLit() then
		server("Run").fragment("vigilia")
	end
	if conn then
		conn:Disconnect()
		conn = nil
	end
	if folder then
		folder:Destroy()
		folder = nil
	end
	table.clear(candles)
end

return Event
