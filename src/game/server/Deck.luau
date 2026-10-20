-- Mazo de eventos (docs/diseno-loop.md, sección 6). Lo que hace que ninguna partida sea igual.
--   · Una carta de día al amanecer (desde el Día 2). Al atardecer, desde la Noche 3, 50 % de
--     robar además una carta de noche (se anuncia al atardecer y empieza al anochecer).
--   · Peso = lerp(early, late, clamp((N − 4) / 8, 0, 1)). Noche mínima y enfriamiento en días.
--   · Bolsa sin repetidos (por tipo): una carta sale hasta que se roben todas las elegibles.
--   · Si ayer salió una fuerte (min >= DECK_STRONG_MIN), hoy las fuertes pesan la mitad.
--   · Con DECK_PITY_DAYS+ días secos, las cartas que dan objetos pesan el doble.
--   · Azar con la semilla del día (Run.rng): todos los servidores roban lo mismo ese día.
-- Cada carta es un módulo en server/Events/<id>.luau con:
--   start(ctx) · stop(ctx)? · dusk(ctx)? · eligible(ctx)? -> boolean
--   ctx = { id, kind, night, rng }
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerScriptService = game:GetService("ServerScriptService")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Collection = require(ServerScriptService.Common.Collection)
local Run = require(script.Parent.Run)
local DayNight = require(script.Parent.DayNight)
local Events = require(script.Parent.Events)

local Deck = {}
-- (id, kind, night) se robó una carta (métricas)
Deck.Drawn = Instance.new("BindableEvent")

local CARD = {}
for _, c in Config.CARDS do
	CARD[c.id] = c
end

local bags = { day = {}, night = {} } -- [kind] = { [id] = true } cartas que quedan en la bolsa
local lastDay = {} -- [id] = día en que salió por última vez
local usedOnce = {} -- [id] = true (oncePerRun)
local yesterdayStrong = false
local active = { day = nil, night = nil } -- [kind] = ctx
local pendingNight = nil -- ctx robado al atardecer

local function lerp(a: number, b: number, t: number): number
	return a + (b - a) * t
end

local function weightOf(card, n: number): number
	local t = math.clamp((n - Config.DECK_LERP_FROM) / Config.DECK_LERP_SPAN, 0, 1)
	local w = lerp(card.early, card.late, t)
	if yesterdayStrong and card.min >= Config.DECK_STRONG_MIN then
		w *= 0.5
	end
	if card.objects and Run.pityDays() >= Config.DECK_PITY_DAYS then
		w *= 2
	end
	-- Final 3 cargado: el visitante aparece más (como la Noche Roja)
	if card.id == "Visitante" then
		for _, p in Players:GetPlayers() do
			if Collection.count(p, "requests") >= Config.VISITOR_REQUESTS_NEEDED then
				w *= Config.FINAL3_RED_WEIGHT
				break
			end
		end
	end
	return w
end

local function eligible(card, n: number, day: number): boolean
	if card.min > n then
		return false
	end
	if card.oncePerRun and usedOnce[card.id] then
		return false
	end
	if lastDay[card.id] and day - lastDay[card.id] <= card.cooldown then
		return false
	end
	local mod = Events[card.id]
	if mod and mod.eligible and not mod.eligible({ id = card.id, kind = card.kind, night = n }) then
		return false
	end
	return weightOf(card, n) > 0
end

local function refill(kind: string)
	table.clear(bags[kind])
	for _, c in Config.CARDS do
		if c.kind == kind then
			bags[kind][c.id] = true
		end
	end
end

-- Roba una carta del tipo dado para la noche n. nil si ninguna es elegible.
local function draw(kind: string, n: number): string?
	local day = DayNight.getDay()
	local candidates = {}
	for _, c in Config.CARDS do
		if c.kind == kind and eligible(c, n, day) then
			table.insert(candidates, c)
		end
	end
	if #candidates == 0 then
		return nil
	end
	local pool = {}
	for _, c in candidates do
		if bags[kind][c.id] then
			table.insert(pool, c)
		end
	end
	if #pool == 0 then
		refill(kind) -- se rebaraja (el enfriamiento se respeta igual)
		pool = candidates
	end
	local total = 0
	for _, c in pool do
		total += weightOf(c, n)
	end
	local rng = Run.rng("deck_" .. kind, n)
	local r = rng:NextNumber() * total
	local pick = pool[#pool]
	for _, c in pool do
		r -= weightOf(c, n)
		if r <= 0 then
			pick = c
			break
		end
	end
	bags[kind][pick.id] = nil
	lastDay[pick.id] = day
	if pick.oncePerRun then
		usedOnce[pick.id] = true
	end
	if kind == "day" then
		yesterdayStrong = pick.min >= Config.DECK_STRONG_MIN
	end
	Deck.Drawn:Fire(pick.id, kind, n)
	return pick.id
end

local function call(ctx, fn: string)
	local mod = Events[ctx.id]
	if mod and mod[fn] then
		local ok, err = pcall(mod[fn], ctx)
		if not ok then
			warn(string.format("[Deck] %s.%s falló: %s", ctx.id, fn, tostring(err)))
		end
	end
end

local function stop(kind: string)
	local ctx = active[kind]
	if ctx then
		active[kind] = nil
		call(ctx, "stop")
	end
	Run.setEvent(kind :: any, nil)
end

local function begin(ctx)
	active[ctx.kind] = ctx
	Run.setEvent(ctx.kind, ctx.id)
	call(ctx, "start")
end

local function makeCtx(id: string, kind: string, n: number)
	return { id = id, kind = kind, night = n, rng = Run.rng("event_" .. id, n) }
end

local function onDay()
	stop("night")
	stop("day")
	Run.clearDayFlags()
	Run.clearNightFlags()
	pendingNight = nil
	local n = DayNight.getDay()
	if n < Config.DECK_DAY_FROM then
		yesterdayStrong = false
		return
	end
	local id = draw("day", n)
	if id then
		Remotes.EventCard:FireAllClients({ id = id, kind = "day" })
		begin(makeCtx(id, "day", n))
	end
end

local function onDusk()
	local n = DayNight.getDay()
	if active.day then
		call(active.day, "dusk")
	end
	if n >= Config.DECK_NIGHT_CARD_FROM and Run.rng("nightcard", n):NextNumber() < Config.DECK_NIGHT_CARD_CHANCE then
		local id = draw("night", n)
		if id then
			pendingNight = makeCtx(id, "night", n)
			Remotes.EventCard:FireAllClients({ id = id, kind = "night" })
		end
	end
end

local function onNight()
	stop("day")
	if pendingNight then
		local ctx = pendingNight
		pendingNight = nil
		begin(ctx)
	end
end

function Deck.active(kind: string): string?
	return active[kind] and active[kind].id or nil
end

-- Para pruebas en Studio: fuerza una carta ahora (la de día reemplaza a la actual).
function Deck.force(id: string)
	local card = CARD[id]
	if not card then
		return
	end
	stop(card.kind)
	begin(makeCtx(id, card.kind, DayNight.getDay()))
end

function Deck.start()
	refill("day")
	refill("night")
	DayNight.DayStarted.Event:Connect(onDay)
	DayNight.DuskStarted.Event:Connect(onDusk)
	DayNight.NightStarted.Event:Connect(onNight)
	DayNight.EndlessDayEnded.Event:Connect(function()
		stop("day")
	end)
	Run.Restarted.Event:Connect(function()
		stop("night")
		stop("day")
		refill("day")
		refill("night")
		table.clear(lastDay)
		table.clear(usedOnce)
		yesterdayStrong = false
	end)
	-- Studio: el comando `_G.forceEvent("Nido")` en la consola del servidor fuerza una carta.
	if game:GetService("RunService"):IsStudio() then
		_G.forceEvent = Deck.force
	end
end

return Deck
