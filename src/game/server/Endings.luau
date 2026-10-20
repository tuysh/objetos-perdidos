-- Finales (docs/diseno-loop.md, sección 10) y fin de partida.
--   Final 1 «Lo que tú perdiste»: entregar los 8 objetos. Después, voto: "El bucle sigue" (la
--     cuenta de noches sigue y vuelven 8 objetos) o volver al lobby.
--   Final 2 «Ahora te toca que te busquen»: los 8 + la Carta y el Ojo en la colección de alguien
--     presente + Verdad >= VERDAD_THRESHOLD. Al entregar el 8.º aparecen en la mesa y se vota si
--     ponerlos; si falta Verdad, la mesa los rechaza y deja una pista (Final 1).
--   Final 3 (secreto): lo dispara Npcs/Visitor la Noche Roja con el visitante presente.
--   Fin de partida: todos con sus grietas abiertas (Death.AllOut).
-- Todo final guarda récord, fragmentos y la última partida (para «El cuerpo con tu ropa»).
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local TeleportService = game:GetService("TeleportService")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local ServerScriptService = game:GetService("ServerScriptService")

local Remotes = require(ReplicatedStorage.Shared.Remotes)
local Copy = require(ReplicatedStorage.Shared.Story.Endings)
local Catalog = require(ReplicatedStorage.Common.Catalog)
local Fragments = require(ReplicatedStorage.Common.Fragments)
local Places = require(ReplicatedStorage.Common.Places)
local ItemsLook = require(ReplicatedStorage.Shared.Appearances.Items)
local Collection = require(ServerScriptService.Common.Collection)
local Run = require(script.Parent.Run)
local PlayerData = require(script.Parent.PlayerData)
local DayNight = require(script.Parent.DayNight)

local Endings = {}
Endings.Ended = Instance.new("BindableEvent") -- (kind) métricas

local ending = false -- hay una pantalla final en curso

local function server(name: string)
	return require(script.Parent[name])
end

-- Primera pista en silueta que le falta al jugador (la meta siguiente).
local function nextFragmentHint(player: Player): string?
	for _, f in Fragments.LIST do
		if not Collection.has(player, "fragments", f.id) then
			return f.hint
		end
	end
	return nil
end

-- El modificador más cercano a desbloquearse (el primero que le falta).
local function nextModifier(player: Player): { name: string, unlock: string }?
	for _, m in Catalog.MODIFIERS do
		if not Collection.has(player, "achievements", m.unlock) then
			local a = Catalog.achievementById[m.unlock]
			return { name = m.name, unlock = a and a.desc or m.unlock }
		end
	end
	return nil
end

-- Guarda lo de la partida para cada jugador y le manda su pantalla final.
local function finishFor(player: Player, kind: string, survived: number)
	local profile = PlayerData.get(player)
	local before = Collection.records(player).best
	Collection.record(player, survived, math.floor(survived * Run.modsMultiplier() * 100) / 100)
	Collection.addCounter(player, "runsFinished", 1)
	if profile then
		Collection.setLastRun(player, profile.Money)
		if (profile.Stats.deaths or 0) == 0 and kind ~= "gameover" then
			Collection.award(player, "sin_morir")
		end
	end
	local text = Copy[kind] or Copy.gameover
	Remotes.Final:FireClient(player, {
		kind = kind,
		title = text.title,
		lines = text.lines,
		continued = text.continued,
		night = survived,
		best = math.max(before, survived),
		newBest = survived > before,
		missing = math.max(0, before - survived),
		fragments = Collection.count(player, "fragments"),
		totalFragments = #Fragments.LIST,
		hint = nextFragmentHint(player),
		nextMod = nextModifier(player),
	})
end

local function survivedNights(): number
	return math.max(0, DayNight.getDay() - (if DayNight.getPhase() == "Night" then 1 else 0))
end

-- Volver a la sala de espera (o, en Studio / sin lobby publicado, empezar otra vez aquí).
function Endings.toLobby()
	if not RunService:IsStudio() and Places.LOBBY ~= 0 then
		local ok, err = pcall(function()
			TeleportService:TeleportAsync(Places.LOBBY, Players:GetPlayers())
		end)
		if ok then
			return
		end
		warn("[Endings] no se pudo volver al lobby:", err)
	end
	Endings.restart()
end

-- Partida nueva en este mismo servidor: todo desde la Noche 1.
function Endings.restart()
	ending = false
	Run.restart()
	PlayerData.resetAll()
	server("Death").reset()
	DayNight.restart()
end

local function afterFinal(kind: string)
	Endings.Ended:Fire(kind)
	task.delay(14, function()
		local vote = Copy.loopVote
		server("Vote").ask(vote.question, vote.options, nil, "loop", function(choice)
			ending = false
			if choice == "lobby" then
				Endings.toLobby()
			else
				Run.loop()
				Remotes.Notify:FireAllClients(Copy.loopStart)
			end
		end)
	end)
end

local function final(kind: string)
	local survived = survivedNights()
	for _, player in Players:GetPlayers() do
		Collection.award(player, "final_1")
		if kind == "final2" then
			Collection.award(player, "final_2")
		end
		Collection.award(player, "ocho")
		Collection.skin(player, "papel_verde")
		finishFor(player, kind, survived)
	end
	afterFinal(kind)
end

-- ¿Alguien presente tiene la Carta y el Ojo en su colección?
local function piecesHolder(): Player?
	for _, player in Players:GetPlayers() do
		if Collection.has(player, "fragments", "carta") and Collection.has(player, "fragments", "ojo") then
			return player
		end
	end
	return nil
end

local function onAllDelivered()
	if ending then
		return
	end
	ending = true
	if not piecesHolder() then
		final("final1")
		return
	end
	-- La Carta y el Ojo aparecen en la mesa
	local World = server("World")
	local tbl = World.solTable
	local shown = Instance.new("Folder")
	shown.Name = "CartaYOjo"
	shown.Parent = workspace
	if tbl then
		ItemsLook.build("Sobre", tbl.album * CFrame.new(-0.9, 0.05, -0.6), 1.4, shown)
		ItemsLook.build("Canica", tbl.album * CFrame.new(0.9, 0.05, -0.6), 1.6, shown)
	end
	local vote = Copy.placeVote
	server("Vote").ask(vote.question, vote.options, tbl and tbl.anchor.Position, "keep", function(choice)
		shown:Destroy()
		if choice == "place" and Run.isTruth() then
			final("final2")
		else
			if choice == "place" then
				Remotes.Notify:FireAllClients(Copy.rejected)
			end
			final("final1")
		end
	end)
end

-- Final 3: la Luna roja, el refugio se apaga y la manta te jala a lo oscuro. Termina la partida.
function Endings.final3(player: Player, visitor: Model)
	if ending then
		return
	end
	ending = true
	local World = server("World")
	World.setLights(false)
	workspace:SetAttribute("RedMoon", true)
	local survived = survivedNights()
	Collection.award(player, "final_3")
	Collection.skin(player, "manta")
	for _, p in Players:GetPlayers() do
		finishFor(p, "final3", survived)
	end
	-- La manta se acerca a quien le creyó
	task.spawn(function()
		local root = player.Character and player.Character:FindFirstChild("HumanoidRootPart")
		if root and visitor.PrimaryPart then
			for _ = 1, 30 do
				if not visitor.Parent then
					break
				end
				local from = visitor:GetPivot().Position
				local to = root.Position
				visitor:PivotTo(CFrame.lookAt(from:Lerp(to, 0.08), to))
				task.wait(0.1)
			end
		end
	end)
	Endings.Ended:Fire("final3")
	task.delay(25, Endings.toLobby)
end

local function onAllOut()
	if ending then
		return
	end
	ending = true
	local survived = survivedNights()
	for _, player in Players:GetPlayers() do
		finishFor(player, "gameover", survived)
	end
	Endings.Ended:Fire("gameover")
	task.delay(16, function()
		Endings.toLobby()
	end)
end

function Endings.start()
	Run.AllDelivered.Event:Connect(onAllDelivered)
	server("Death").AllOut.Event:Connect(onAllOut)
	Remotes.FinalChoice.OnServerEvent:Connect(function(_player, choice)
		-- Botón de la pantalla de fin de partida: cualquiera puede pedir volver al lobby
		if choice == "lobby" and ending then
			Endings.toLobby()
		end
	end)
end

return Endings
