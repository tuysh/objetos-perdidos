-- Televisores con noticias (6.2): televisores encendidos en el campo con el noticiero de la
-- desaparición. Verlo completo (40 s quieto cerca) muestra un mapa borroso que marca la zona de
-- un objeto perdido durante 60 s. Fragmento "noticiero"; verlo completo = Verdad +5.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Copy = require(ReplicatedStorage.Shared.Story.EventCopy)
local EventProps = require(ReplicatedStorage.Shared.Appearances.EventProps)
local MapIcons = require(ReplicatedStorage.Shared.MapIcons)

local Event = {}

local RANGE = 14

local function server(name: string)
	return require(script.Parent.Parent[name])
end

local folder: Folder? = nil
local tvs = {} -- { pos, ticker }
local watch = {} -- [Player] = { tv, seconds, last: Vector3 }
local done = {} -- [Player] = true
local running = false

local function nearestTv(pos: Vector3)
	for _, tv in tvs do
		if (Vector3.new(tv.pos.X, 0, tv.pos.Z) - Vector3.new(pos.X, 0, pos.Z)).Magnitude <= RANGE then
			return tv
		end
	end
	return nil
end

function Event.start(ctx)
	local cfg = Config.EVENT.Televisores
	local TerrainGen = server("TerrainGen")
	folder = Instance.new("Folder")
	folder.Name = "Noticias"
	folder.Parent = workspace
	table.clear(tvs)
	table.clear(watch)
	table.clear(done)
	local half = Config.MAP_SIZE / 2 - 40
	for _ = 1, cfg.count do
		local x, z = ctx.rng:NextInteger(-half, half), ctx.rng:NextInteger(-half, half)
		if Vector2.new(x, z).Magnitude < 70 then
			x, z = -x - 80, -z - 80
		end
		local pos = Vector3.new(x, TerrainGen.groundAt(x, z), z)
		local cf = CFrame.lookAt(pos, Vector3.new(0, pos.Y, 0))
		local screen, ticker = EventProps.newsTv(cf, folder :: Folder)
		MapIcons.add(screen, "tv")
		table.insert(tvs, { pos = pos, ticker = ticker })
	end
	running = true
	task.spawn(function()
		local k = 1
		while running do
			task.wait(1)
			k += 1
			for _, tv in tvs do
				tv.ticker.Text = Copy.tvNews[(k // 4) % #Copy.tvNews + 1]
			end
			for _, player in Players:GetPlayers() do
				local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
				if not root or done[player] then
					continue
				end
				local tv = nearestTv(root.Position)
				local w = watch[player]
				if not tv then
					watch[player] = nil
				elseif not w or w.tv ~= tv or (root.Position - w.last).Magnitude > 1.5 then
					if not w or w.tv ~= tv then
						Remotes.Notify:FireClient(player, Copy.lines.tvWatch)
					end
					watch[player] = { tv = tv, seconds = 0, last = root.Position }
				else
					w.seconds += 1
					if w.seconds >= cfg.watch then
						done[player] = true
						watch[player] = nil
						local spot = server("Digging").lostSpot()
						if spot then
							local off = Vector3.new(math.random(-1, 1), 0, math.random(-1, 1)) * cfg.zoneRadius * 0.4
							Remotes.MapZone:FireClient(player, spot + off, cfg.zoneRadius, cfg.zoneTime)
						end
						Remotes.Notify:FireClient(player, Copy.lines.tvMap)
						local Run = server("Run")
						Run.fragment("noticiero")
						Run.addMeter(5)
					end
				end
			end
		end
	end)
end

function Event.stop()
	running = false
	if folder then
		folder:Destroy()
		folder = nil
	end
end

return Event
