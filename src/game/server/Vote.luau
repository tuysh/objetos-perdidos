-- Decisiones de historia por voto (docs/diseno-loop.md, sección 12): VOTE_TIME s, gana la
-- mayoría; con empate decide quien esté más cerca de `where`; si nadie vota, `default`.
-- Solo, la decisión es tuya (mismo panel). Lo usan: el visitante que toca la puerta, la
-- Llamada de las 3:17 y poner la Carta y el Ojo en la mesa (Final 2).
--   Vote.ask(question, options, where, default, onDone(choice))
local Players = game:GetService("Players")
local HttpService = game:GetService("HttpService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)

local Vote = {}

local current = nil -- { id, options = {[id]=true}, votes = {[Player]=id}, where, default, onDone, finished }

local function closest(where: Vector3?, voters: { [Player]: string }): string?
	if not where then
		return nil
	end
	local best, bestDist = nil, math.huge
	for player, choice in voters do
		local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
		if root then
			local d = (root.Position - where).Magnitude
			if d < bestDist then
				best, bestDist = choice, d
			end
		end
	end
	return best
end

local function finish(v)
	if v.finished then
		return
	end
	v.finished = true
	if current == v then
		current = nil
	end
	Remotes.Vote:FireAllClients(nil)
	local tally = {}
	local top, topCount, tie = nil, 0, false
	for _, choice in v.votes do
		tally[choice] = (tally[choice] or 0) + 1
	end
	for choice, n in tally do
		if n > topCount then
			top, topCount, tie = choice, n, false
		elseif n == topCount then
			tie = true
		end
	end
	if tie then
		local tied = {}
		for player, choice in v.votes do
			if tally[choice] == topCount then
				tied[player] = choice
			end
		end
		top = closest(v.where, tied) or top
	end
	task.spawn(v.onDone, top or v.default)
end

-- Si ya hay una votación, la nueva espera a que termine.
function Vote.ask(question: string, options: { { id: string, label: string } }, where: Vector3?, default: string, onDone: (string) -> ())
	while current do
		task.wait(0.5)
	end
	local set = {}
	for _, o in options do
		set[o.id] = true
	end
	local v = { id = HttpService:GenerateGUID(false), options = set, votes = {}, where = where, default = default, onDone = onDone, finished = false }
	current = v
	Remotes.Vote:FireAllClients({ id = v.id, question = question, options = options, seconds = Config.VOTE_TIME })
	task.delay(Config.VOTE_TIME, finish, v)
end

function Vote.start()
	Remotes.VoteCast.OnServerEvent:Connect(function(player, id, choice)
		local v = current
		if not v or type(id) ~= "string" or id ~= v.id or type(choice) ~= "string" or not v.options[choice] then
			return
		end
		v.votes[player] = choice
		-- todos votaron: no hace falta esperar
		local all = true
		for _, p in Players:GetPlayers() do
			if not v.votes[p] then
				all = false
				break
			end
		end
		if all then
			finish(v)
		end
	end)
end

return Vote
