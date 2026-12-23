-- Colas de los cuartos del lobby: quien entra en un cuarto se une a su grupo. Cuando entra
-- el primero empieza la cuenta atrás del cuarto (más corta si el cuarto se llena); al terminar,
-- el grupo (hasta `size` jugadores) viaja junto a un servidor RESERVADO del juego.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local TeleportService = game:GetService("TeleportService")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Story = require(ReplicatedStorage.Shared.Story)
local Places = require(ReplicatedStorage.Common.Places)
local Room = require(script.Parent.Room)
local Boards = require(script.Parent.Boards)

local Queue = {}

type RoomQueue = {
	room: Room.Bedroom,
	members: { Player }, -- en orden de llegada; solo los primeros `room.size` viajan
	countdownEndsAt: number?,
}

local queues: { RoomQueue } = {}
local launching: { [Player]: boolean } = {} -- ya en proceso de teletransporte
local lastSent: { [Player]: string } = {} -- último estado enviado, para no repetir mensajes

local function isInZone(player: Player, zone: BasePart): boolean
	local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
	if not root then
		return false
	end
	local rel = zone.CFrame:PointToObjectSpace(root.Position)
	local half = zone.Size / 2
	return math.abs(rel.X) <= half.X and math.abs(rel.Y) <= half.Y and math.abs(rel.Z) <= half.Z
end

-- Actualiza `q.members`: conserva el orden de llegada, quita a quien salió y añade a los nuevos.
local function refreshMembers(q: RoomQueue)
	local zone = q.room.zone
	local stillHere = {}
	for _, player in q.members do
		if player.Parent and not launching[player] and isInZone(player, zone) then
			table.insert(stillHere, player)
		end
	end
	for _, player in Players:GetPlayers() do
		if not launching[player] and not table.find(stillHere, player) and isInZone(player, zone) then
			table.insert(stillHere, player)
		end
	end
	q.members = stillHere
end

local function party(q: RoomQueue): { Player }
	return table.move(q.members, 1, math.min(#q.members, q.room.size), 1, {})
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

local function launch(group: { Player }, beds: number)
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
	-- El cuarto del sueño conserva sus camas, incluso si el grupo no lo llenó.
	options:SetTeleportData({ beds = beds, mods = if Places.DREAM then nil else Boards.mods(group[1]) })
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

-- Estado de la cola para un jugador: la del cuarto donde está, o vacío si no está en ninguno.
local function stateFor(player: Player)
	for _, q in queues do
		if table.find(q.members, player) then
			local group = party(q)
			return {
				inQueue = table.find(group, player) ~= nil,
				waiting = table.find(group, player) == nil, -- en el cuarto pero sin cama
				count = #group,
				max = q.room.size,
				secondsLeft = q.countdownEndsAt and math.max(0, math.ceil(q.countdownEndsAt - os.clock())),
			}
		end
	end
	return { inQueue = false, waiting = false, count = 0, max = 0 }
end

-- Envía a cada jugador su estado de la cola (solo si cambió).
local function broadcast()
	for _, player in Players:GetPlayers() do
		local state = stateFor(player)
		local key = string.format("%s|%s|%d|%d|%s", tostring(state.inQueue), tostring(state.waiting), state.count, state.max, tostring(state.secondsLeft))
		if lastSent[player] ~= key then
			lastSent[player] = key
			Remotes.QueueState:FireClient(player, state)
		end
	end
end

local function tick(q: RoomQueue)
	refreshMembers(q)
	local now = os.clock()
	if #q.members == 0 then
		q.countdownEndsAt = nil
		return
	end
	if not q.countdownEndsAt then
		q.countdownEndsAt = now + q.room.countdown
	end
	if #q.members >= q.room.size then
		q.countdownEndsAt = math.min(q.countdownEndsAt :: number, now + Config.FULL_COUNTDOWN)
	end
	if now >= q.countdownEndsAt :: number then
		q.countdownEndsAt = nil
		launch(party(q), q.room.size)
		refreshMembers(q) -- los que viajaron salen; los que sobraron vuelven a esperar
	end
end

function Queue.start()
	for _, room in Room.bedrooms do
		table.insert(queues, { room = room, members = {}, countdownEndsAt = nil })
	end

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
			for _, q in queues do
				tick(q)
			end
			broadcast()
		end
	end)
end

return Queue
