-- Métricas para playtests (docs/diseno-loop.md, sección 14) con AnalyticsService (eventos
-- personalizados, se ven en el Creator Dashboard). Nada aquí cambia el juego; si la API falla
-- (Studio, límites), se ignora en silencio.
--   tiempo a la primera venta · tiempo al primer objeto · noche de la primera muerte
--   duración de sesión y noches por sesión · evento robado / completado · entrada a la alcantarilla
--   racha seca de días · dinero sin gastar al anochecer · fracción de la noche afuera · fragmentos
local Players = game:GetService("Players")
local AnalyticsService = game:GetService("AnalyticsService")
local ServerScriptService = game:GetService("ServerScriptService")

local Collection = require(ServerScriptService.Common.Collection)

local Metrics = {}

local function server(name: string)
	return require(script.Parent[name])
end

local function log(player: Player, name: string, value: number?)
	pcall(function()
		AnalyticsService:LogCustomEvent(player, name, value or 1)
	end)
end

function Metrics.log(name: string, value: number?)
	for _, player in Players:GetPlayers() do
		log(player, name, value)
	end
end

function Metrics.start()
	local Run = server("Run")
	local DayNight = server("DayNight")
	local PlayerData = server("PlayerData")
	local firstSale, firstDeath = {}, {}

	server("Shop").Sold.Event:Connect(function(player: Player)
		if not firstSale[player] then
			firstSale[player] = true
			local profile = PlayerData.get(player)
			log(player, "primera_venta_s", profile and os.clock() - profile.Stats.joinedAt or 0)
		end
	end)
	server("Digging").LostFound.Event:Connect(function(player: Player, _id, source: string)
		log(player, "objeto_perdido_" .. source, Run.elapsed())
	end)
	server("Death").Died.Event:Connect(function(player: Player, cause: string)
		if not firstDeath[player] then
			firstDeath[player] = true
			log(player, "primera_muerte_noche", DayNight.getDay())
		end
		log(player, "muerte_" .. string.lower(cause), DayNight.getDay())
	end)
	server("Deck").Drawn.Event:Connect(function(id: string)
		Metrics.log("evento_" .. id, DayNight.getDay())
	end)
	server("Nights").Survived.Event:Connect(function(n: number)
		Metrics.log("noche_sobrevivida", n)
		Metrics.log("piedad_dias_secos", Run.pityDays())
		for _, player in Players:GetPlayers() do
			local profile = PlayerData.get(player)
			if profile then
				log(player, "fragmentos", Collection.count(player, "fragments"))
			end
		end
	end)
	server("Endings").Ended.Event:Connect(function(kind: string)
		Metrics.log("final_" .. kind, DayNight.getDay())
	end)
	-- Al anochecer: cuánto dinero quedó sin gastar
	DayNight.NightStarted.Event:Connect(function()
		for _, player in Players:GetPlayers() do
			local profile = PlayerData.get(player)
			if profile then
				log(player, "dinero_sin_gastar", profile.Money)
			end
		end
	end)
	Players.PlayerRemoving:Connect(function(player: Player)
		local profile = PlayerData.get(player)
		if profile then
			log(player, "sesion_minutos", (os.clock() - profile.Stats.joinedAt) / 60)
		end
		log(player, "sesion_noches", DayNight.getDay())
		firstSale[player], firstDeath[player] = nil, nil
	end)
end

return Metrics
