-- Cola frente a la puerta del lobby: quien se para sobre la alfombra entra en el grupo.
-- Cuando alguien entra empieza una cuenta atrás; al terminar, el grupo (hasta MAX_PARTY)
-- viaja junto a un servidor RESERVADO del juego, así juegan solos entre ellos.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local TeleportService = game:GetService("TeleportService")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Story = require(ReplicatedStorage.Shared.Story)
local Places = require(ReplicatedStorage.Common.Places)
local Room = require(script.Parent.Room)

local Queue = {}

local members: { Player } = {} -- en orden de llegada; solo los primeros MAX_PARTY viajan
local launching: { [Player]: boolean } = {} -- ya en proceso de teletransporte
local countdownEndsAt: number? = nil
local lastSent: { [Player]: string } = {} -- último estado enviado, para no repetir mensajes

local function isInZone(player: Player): boolean
	local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
	local zone = Room.queueZone
	if not root or not zone then
		return false
	end
	local rel = zone.CFrame:PointToObjectSpace(root.Position)
	local half = zone.Size / 2
	return math.abs(rel.X) <= half.X and math.abs(rel.Y) <= half.Y and math.abs(rel.Z) <= half.Z
end

-- Actualiza `members`: conserva el orden de llegada, quita a quien salió y añade a los nuevos.
local function refreshMembers()
	local stillHere = {}
	for _, player in members do
		if player.Parent and not launching[player] and isInZone(player) then
			table.insert(stillHere, player)
		end
	end
	for _, player in Players:GetPlayers() do
		if not launching[player] and not table.find(stillHere, player) and isInZone(player) then
			table.insert(stillHere, player)
		end
	end
	members = stillHere
end

local function party(): { Player }
	return table.move(members, 1, math.min(#members, Config.MAX_PARTY), 1, {})
end

local function notice(players: { Player }, text: string)
	for _, player in players do
		Remotes.Notice:FireClient(player, text)
	end
end

-- Por qué no se puede viajar ahora, o nil si sí se puede.
local function blockedReason(): string?
	if RunService:IsStudio() then
		return Story.doorStudio
	end
	if Places.GAME == 0 then
		return Story.doorNotConfigured
	end
	return nil
end

local function launch(group: { Player })
	local reason = blockedReason()
	if reason then
		notice(group, reason)
		return
	end

	for _, player in group do
		launching[player] = true
	end
	notice(group, Story.doorOpening)

	local options = Instance.new("TeleportOptions")
	options.ShouldReserveServer = true
	local ok, err = pcall(function()
		TeleportService:TeleportAsync(Places.GAME, group, options)
	end)
	if not ok then
		warn("[Queue] TeleportAsync falló:", err)
		for _, player in group do
			launching[player] = nil
		end
		notice(group, Story.doorFailed)
	end
end

-- Envía a cada jugador su estado de la cola (solo si cambió).
local function broadcast()
	local secondsLeft = countdownEndsAt and math.max(0, math.ceil(countdownEndsAt - os.clock()))
	local group = party()
	for _, player in Players:GetPlayers() do
		local state = {
			inQueue = table.find(group, player) ~= nil,
			waiting = table.find(members, player) ~= nil and table.find(group, player) == nil, -- en la zona pero sin sitio
			count = #group,
			max = Config.MAX_PARTY,
			secondsLeft = secondsLeft,
		}
		local key = string.format("%s|%s|%d|%s", tostring(state.inQueue), tostring(state.waiting), state.count, tostring(secondsLeft))
		if lastSent[player] ~= key then
			lastSent[player] = key
			Remotes.QueueState:FireClient(player, state)
		end
	end
end

local function tick()
	refreshMembers()
	if #members == 0 then
		countdownEndsAt = nil
	elseif not countdownEndsAt then
		countdownEndsAt = os.clock() + Config.QUEUE_COUNTDOWN
	elseif os.clock() >= countdownEndsAt then
		countdownEndsAt = nil
		launch(party())
		refreshMembers() -- los que viajaron salen de la cola; los que sobraron vuelven a esperar
	end
	broadcast()
end

function Queue.start()
	-- Si un teletransporte falla después de empezar (p. ej. el servidor reservado no responde),
	-- el jugador sigue aquí: lo devolvemos a la cola y le avisamos.
	TeleportService.TeleportInitFailed:Connect(function(player, _result, message)
		warn("[Queue] TeleportInitFailed:", player.Name, message)
		launching[player] = nil
		Remotes.Notice:FireClient(player, Story.doorFailed)
	end)

	Players.PlayerRemoving:Connect(function(player)
		launching[player] = nil
		lastSent[player] = nil
	end)

	task.spawn(function()
		while true do
			task.wait(Config.QUEUE_TICK)
			tick()
		end
	end)
end

return Queue
