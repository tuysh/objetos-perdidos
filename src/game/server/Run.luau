-- La partida: una sola por servidor y compartida por todos (docs/diseno-loop.md, sección 12).
-- Aquí vive lo que no es de un jugador: objetos entregados a Sol, piedad, medidor Verdad/Víctima,
-- modificadores, semilla del día, el bote del refugio y dónde está cada objeto perdido.
-- Lo de cada jugador (dinero, bolsa, mejoras, grietas, racha) está en PlayerData.
--
-- Atributos de workspace que publica (para el cliente):
--   Delivered (número) · DeliveredIds (JSON) · Loops · Mods (JSON) · Pot · DayEvent · NightEvent
-- El medidor y la piedad NO se publican: el jugador nunca debe verlos.
local Players = game:GetService("Players")
local HttpService = game:GetService("HttpService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerScriptService = game:GetService("ServerScriptService")

local Config = require(ReplicatedStorage.Shared.Config)
local Catalog = require(ReplicatedStorage.Common.Catalog)
local Daily = require(ReplicatedStorage.Common.Daily)
local Collection = require(ServerScriptService.Common.Collection)

local Run = {}

-- (key: string) algo de la partida cambió: "delivered", "lost", "meter", "pot", "mods", "event"
Run.Changed = Instance.new("BindableEvent")
-- Se entregó el 8.º objeto (Endings decide el final).
Run.AllDelivered = Instance.new("BindableEvent")
-- Empieza otra vuelta (El bucle sigue) o una partida nueva en el mismo servidor.
Run.Looped = Instance.new("BindableEvent")
Run.Restarted = Instance.new("BindableEvent")

local state = {
	seed = Daily.seed(),
	mods = {} :: { [string]: boolean },
	delivered = {} :: { [string]: boolean },
	deliveredOrder = {} :: { string },
	loops = 0,
	lost = {} :: { [string]: string }, -- [id] = "free" | "carried" | "bundle" | "delivered"
	pityD = 0,
	foundToday = 0,
	meter = 0,
	pot = 0,
	holesDug = 0,
	dayEvent = nil :: string?,
	nightEvent = nil :: string?,
	dayFlags = {} :: { [string]: any }, -- efectos del día actual (venta extra, detector apagado...)
	nightFlags = {} :: { [string]: any },
	startedAt = os.clock(),
	firstFoundAt = nil :: number?,
}

local function publish(key: string)
	workspace:SetAttribute("Delivered", #state.deliveredOrder)
	workspace:SetAttribute("DeliveredIds", HttpService:JSONEncode(state.deliveredOrder))
	workspace:SetAttribute("Loops", state.loops)
	workspace:SetAttribute("Pot", state.pot)
	local mods = {}
	for id in state.mods do
		table.insert(mods, id)
	end
	workspace:SetAttribute("Mods", HttpService:JSONEncode(mods))
	workspace:SetAttribute("DayEvent", state.dayEvent or "")
	workspace:SetAttribute("NightEvent", state.nightEvent or "")
	Run.Changed:Fire(key)
end

local function DayNight(): any
	return (require :: any)(script.Parent.DayNight) -- tardío: DayNight requiere a Run
end

---------------------------------------------------------------------------------------------
-- Semilla y azar
---------------------------------------------------------------------------------------------

-- Random propio para cada uso (mazo, mapa de hoyos…): con la semilla del día, todos los
-- servidores sacan lo mismo ese día para la misma noche.
function Run.rng(purpose: string, n: number?): Random
	local h = 0
	for i = 1, #purpose do
		h = (h * 31 + string.byte(purpose, i)) % 1000003
	end
	return Random.new(state.seed * 7919 + h * 131 + (n or 0) + state.loops * 104729)
end

function Run.seed(): number
	return state.seed
end

---------------------------------------------------------------------------------------------
-- Modificadores (se fijan con el primer jugador que llega desde el lobby)
---------------------------------------------------------------------------------------------

function Run.hasMod(id: string): boolean
	return state.mods[id] == true
end

function Run.mods(): { [string]: boolean }
	return table.clone(state.mods)
end

function Run.modsMultiplier(): number
	return Catalog.modsMultiplier(state.mods)
end

local modsLocked = false
local function readMods(player: Player)
	if modsLocked then
		return
	end
	modsLocked = true
	local ok, data = pcall(function()
		return player:GetJoinData().TeleportData
	end)
	if ok and type(data) == "table" and type(data.mods) == "table" then
		for _, id in data.mods do
			if type(id) == "string" and Catalog.modifierById[id] then
				state.mods[id] = true
			end
		end
	end
	publish("mods")
end

---------------------------------------------------------------------------------------------
-- Objetos perdidos: dónde está cada uno y entregas
---------------------------------------------------------------------------------------------

function Run.deliveredCount(): number
	return #state.deliveredOrder
end

function Run.isDelivered(id: string): boolean
	return state.delivered[id] == true
end

function Run.lostState(id: string): string
	return state.lost[id] or "free"
end

-- carried / bundle / free (delivered solo con Run.deliver).
function Run.setLost(id: string, where: string)
	state.lost[id] = where
	publish("lost")
end

-- Objetos que todavía se pueden encontrar (ni entregados, ni cargados, ni en un bulto).
function Run.freeLost(): { string }
	local out = {}
	for _, item in Config.LOST_ITEMS do
		if Run.lostState(item.id) == "free" then
			table.insert(out, item.id)
		end
	end
	return out
end

-- Recompensa de entregar ahora (sube con cada objeto ya entregado).
function Run.returnReward(): number
	return Config.RETURN_REWARD_BASE + Config.RETURN_REWARD_STEP * #state.deliveredOrder
end

-- Entrega a Sol. Devuelve el número de entrega (1..8) o nil si no se pudo.
function Run.deliver(id: string): number?
	if state.delivered[id] or not Config.getLostItem(id) then
		return nil
	end
	state.delivered[id] = true
	state.lost[id] = "delivered"
	table.insert(state.deliveredOrder, id)
	local k = #state.deliveredOrder
	publish("delivered")
	if k >= #Config.LOST_ITEMS then
		Run.AllDelivered:Fire()
	end
	return k
end

---------------------------------------------------------------------------------------------
-- Piedad (sección 7): el contador nunca se ve
---------------------------------------------------------------------------------------------

function Run.pityDays(): number
	return if Run.hasMod("SinPiedad") then 0 else state.pityD
end

local function pityScale(): number
	if state.foundToday >= Config.PITY_MAX_PER_DAY then
		return 0
	end
	return if state.foundToday >= 1 then 0.5 else 1
end

-- Probabilidad de objeto perdido en un hoyo (al tercer golpe). detMult = M_det del jugador.
function Run.pityHole(detMult: number): number
	if #Run.freeLost() == 0 then
		return 0
	end
	local d = Run.pityDays()
	return math.min(Config.PITY_HOLE_CAP, Config.PITY_HOLE_BASE + Config.PITY_HOLE_STEP * d) * detMult * pityScale()
end

-- Probabilidad en un punto brillante.
function Run.pityFlash(detMult: number): number
	if #Run.freeLost() == 0 then
		return 0
	end
	local d = Run.pityDays()
	return math.min(Config.PITY_FLASH_CAP, Config.PITY_FLASH_BASE + Config.PITY_FLASH_STEP * d) * detMult * pityScale()
end

-- Se levantó un objeto perdido NUEVO (no de un bulto): la piedad vuelve a 0.
function Run.onLostFound()
	state.foundToday += 1
	state.pityD = 0
	state.firstFoundAt = state.firstFoundAt or os.clock()
end

-- Amanecer: un día sin objeto sube D (más uno extra si la red contra espirales lo pide).
function Run.dawnPity(extra: number)
	if state.foundToday == 0 then
		state.pityD += 1
	end
	state.pityD += extra
	state.foundToday = 0
end

function Run.foundToday(): number
	return state.foundToday
end

function Run.firstFoundAt(): number?
	return state.firstFoundAt
end

---------------------------------------------------------------------------------------------
-- Medidor Verdad / Víctima (6.3): un número oculto, -100..100
---------------------------------------------------------------------------------------------

function Run.addMeter(delta: number)
	state.meter = math.clamp(state.meter + delta, Config.VERDAD_METER_MIN, Config.VERDAD_METER_MAX)
	Run.Changed:Fire("meter")
end

function Run.meter(): number
	return state.meter
end

function Run.isTruth(): boolean
	return state.meter >= Config.VERDAD_THRESHOLD
end

function Run.isVictim(): boolean
	return state.meter <= -Config.VERDAD_THRESHOLD
end

---------------------------------------------------------------------------------------------
-- Eventos del mazo y banderas del día / de la noche
---------------------------------------------------------------------------------------------

function Run.setEvent(kind: "day" | "night", id: string?)
	if kind == "day" then
		state.dayEvent = id
	else
		state.nightEvent = id
	end
	publish("event")
end

function Run.dayEvent(): string?
	return state.dayEvent
end

function Run.nightEvent(): string?
	return state.nightEvent
end

-- Banderas que los eventos dejan para otros sistemas (se borran solas al cambiar de fase).
function Run.dayFlag(key: string, value: any?): any
	if value ~= nil then
		state.dayFlags[key] = value
	end
	return state.dayFlags[key]
end

function Run.nightFlag(key: string, value: any?): any
	if value ~= nil then
		state.nightFlags[key] = value
	end
	return state.nightFlags[key]
end

function Run.clearDayFlags()
	table.clear(state.dayFlags)
end

function Run.clearNightFlags()
	table.clear(state.nightFlags)
end

---------------------------------------------------------------------------------------------
-- Economía compartida
---------------------------------------------------------------------------------------------

-- Multiplicador de venta de ahora: noche × eventos del día (Día de pago, día sin fin) × espiral.
function Run.sellMultiplier(spiral: boolean?): number
	local n = DayNight().getDay()
	local m = Config.sellMult(n) * (1 + (state.dayFlags.sellBonus or 0)) * (state.dayFlags.sellMult or 1)
	if spiral then
		m *= 1 + Config.SPIRAL_SELL_BONUS
	end
	return m
end

-- Primeros hoyos de la partida: siempre dan un común (aprender "tres golpes = algo").
function Run.holeDug(): number
	state.holesDug += 1
	return state.holesDug
end

function Run.pot(): number
	return state.pot
end

function Run.addPot(delta: number)
	state.pot = math.max(0, state.pot + delta)
	publish("pot")
end

---------------------------------------------------------------------------------------------
-- Fragmentos: los ganan todos los que están en el servidor
---------------------------------------------------------------------------------------------

function Run.fragment(id: string)
	for _, player in Players:GetPlayers() do
		Collection.fragment(player, id)
	end
end

function Run.awardAll(id: string)
	for _, player in Players:GetPlayers() do
		Collection.award(player, id)
	end
end

---------------------------------------------------------------------------------------------
-- Vueltas y partidas nuevas
---------------------------------------------------------------------------------------------

function Run.loops(): number
	return state.loops
end

-- El bucle sigue: la cuenta de noches no se reinicia y vuelven a aparecer 8 objetos.
function Run.loop()
	state.loops += 1
	table.clear(state.delivered)
	table.clear(state.deliveredOrder)
	table.clear(state.lost)
	state.pityD, state.foundToday = 0, 0
	publish("delivered")
	Run.Looped:Fire()
end

-- Partida nueva en el mismo servidor (cuando todos se quedaron sin grietas y no hay lobby).
function Run.restart()
	state.seed = Daily.seed()
	state.loops = 0
	table.clear(state.delivered)
	table.clear(state.deliveredOrder)
	table.clear(state.lost)
	state.pityD, state.foundToday, state.meter, state.pot, state.holesDug = 0, 0, 0, 0, 0
	state.dayEvent, state.nightEvent = nil, nil
	table.clear(state.dayFlags)
	table.clear(state.nightFlags)
	state.startedAt, state.firstFoundAt = os.clock(), nil
	publish("restart")
	Run.Restarted:Fire()
end

function Run.elapsed(): number
	return os.clock() - state.startedAt
end

function Run.start()
	publish("start")
	Players.PlayerAdded:Connect(readMods)
	for _, player in Players:GetPlayers() do
		readMods(player)
	end
end

return Run
