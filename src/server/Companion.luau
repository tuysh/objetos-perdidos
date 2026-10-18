-- Acompañante "Eco": te sigue de día, olfatea spots comunes y puede ir a buscar hasta la noche.
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage.Shared.Config)
local Remotes = require(ReplicatedStorage.Shared.Remotes)
local PlayerData = require(script.Parent.PlayerData)
local DayNight = require(script.Parent.DayNight)
local TerrainGen = require(script.Parent.TerrainGen)
local Digging = require(script.Parent.Digging)

local Companion = {}

local HIP = 1
local BODY = Vector3.new(1.5, 2.5, 1)
local TICK = 0.4

local LINES = {
	"¿Escuchas el zumbido de las luces?",
	"Este pasillo ya lo pasamos. Dos veces.",
	"Sol dice que aquí nunca cierran.",
	"Hoy es martes. Siempre es martes.",
	"No mires la puerta que no está.",
	"La alfombra está húmeda. No llovió.",
	"Contaba los pasos. Ahora me cuentan a mí.",
	"Alguien dejó la radio encendida en otra habitación.",
	"Aquí el eco llega antes que la voz.",
	"Si te pierdes, quédate quieto. El lugar te encuentra.",
	"Ese árbol estaba más lejos ayer.",
	"Huele a piscina cubierta. ¿Tú también?",
	"No hay nadie. Nunca hubo nadie. Hola.",
	"El cielo tiene el color de una sala de espera.",
	"Me acuerdo de este sitio. Nunca estuve aquí.",
	"Las 3:17. Otra vez las 3:17.",
	"Creo que el suelo nos escucha.",
	"Hay una habitación más de las que hay.",
	"Si oyes tu nombre, no contestes.",
	"Todo esto es temporal. Desde siempre.",
}
local SEND_LINES = { "Vuelvo antes de que oscurezca. Creo.", "Voy. No me sigas.", "Hay algo detrás de la pared. Lo traigo." }

-- [Player] = { model, humanoid, root, speech, away, mode = "follow"|"sniff"|"leaving", target, sniffUntil, lastSniff, nextTalk }
local states = {}

local function ownerRoot(player: Player): BasePart?
	local character = player.Character
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	local root = character and character:FindFirstChild("HumanoidRootPart")
	if humanoid and root and humanoid.Health > 0 then
		return root :: BasePart
	end
	return nil
end

local function standCFrame(pos: Vector3): CFrame
	local y = TerrainGen.groundAt(pos.X, pos.Z) or pos.Y
	return CFrame.new(pos.X, y + HIP + BODY.Y / 2, pos.Z)
end

function Companion.say(st, text: string)
	if not st.speech then
		return
	end
	local gui = st.speech
	gui.Text.Text = text
	gui.Enabled = true
	task.delay(5, function()
		if gui.Text.Text == text then
			gui.Enabled = false
		end
	end)
end
local say = Companion.say

local function makeBillboard(parent, name, offsetY, size, color)
	local gui = Instance.new("BillboardGui")
	gui.Name = name
	gui.Size = size
	gui.StudsOffset = Vector3.new(0, offsetY, 0)
	gui.MaxDistance = 80
	local label = Instance.new("TextLabel")
	label.Name = "Text"
	label.Size = UDim2.fromScale(1, 1)
	label.BackgroundTransparency = 1
	label.TextColor3 = color
	label.TextStrokeTransparency = 0.5
	label.TextScaled = true
	label.Font = Enum.Font.Gotham
	label.Parent = gui
	gui.Parent = parent
	return gui, label
end

local function despawn(st, delaySec)
	local model = st.model
	st.model, st.humanoid, st.root, st.speech = nil, nil, nil, nil
	if model then
		task.delay(delaySec or 0, function()
			model:Destroy()
		end)
	end
end

local function sendAway(player: Player, st)
	local root = ownerRoot(player)
	if DayNight.getPhase() ~= "Day" or st.away or not st.model or not root then
		return
	end
	st.away = true
	st.mode = "leaving"
	say(st, SEND_LINES[math.random(#SEND_LINES)])
	local dir = st.root.Position - root.Position
	dir = Vector3.new(dir.X, 0, dir.Z)
	dir = if dir.Magnitude > 0.1 then dir.Unit else Vector3.new(1, 0, 0)
	st.humanoid:MoveTo(root.Position + dir * 25)
	despawn(st, 4)
end

local function sniff(player: Player, st)
	local root = ownerRoot(player)
	if not st.model or not root or st.mode ~= "follow" then
		return
	end
	local left = Config.COMPANION_SNIFF_COOLDOWN - (os.clock() - (st.lastSniff or -math.huge))
	if left > 0 then
		Remotes.Notify:FireClient(player, "Eco necesita descansar la nariz (" .. math.ceil(left) .. "s)")
		return
	end
	st.lastSniff = os.clock()
	local spot = Digging.nearestCommon(root.Position, Config.COMPANION_SNIFF_RANGE)
	if not spot then
		say(st, "No huele a nada. Nada huele a nada.")
		return
	end
	-- Mover el modelo es la pista; la posición nunca viaja por remotes
	st.mode = "sniff"
	st.target = spot
	st.sniffUntil = nil
	st.sniffGiveUp = os.clock() + 40
	say(st, "*olfatea* ...por aquí.")
end

local function addPrompt(parent, player, st, action, key, fn)
	local prompt = Instance.new("ProximityPrompt")
	prompt.ActionText = action
	prompt.ObjectText = "Eco"
	prompt.KeyboardKeyCode = key
	prompt.HoldDuration = 0
	prompt.MaxActivationDistance = 10
	prompt.RequiresLineOfSight = false
	prompt.Parent = parent
	prompt.Triggered:Connect(function(who)
		if who == player then
			fn(player, st)
		end
	end)
end

local function spawnFor(player: Player)
	local st = states[player]
	local root = ownerRoot(player)
	if not st or st.away or not root or DayNight.getPhase() ~= "Day" then
		return
	end
	local cf = standCFrame((root.CFrame * CFrame.new(3, 0, 3)).Position)
	if st.model then
		st.model:PivotTo(cf)
		return
	end

	local model = Instance.new("Model")
	model.Name = "Eco_" .. player.Name
	local body = Instance.new("Part")
	body.Name = "HumanoidRootPart"
	body.Size = BODY
	body.Color = Color3.fromRGB(222, 210, 180)
	body.Material = Enum.Material.SmoothPlastic
	body.CFrame = cf
	body.Parent = model
	local head = Instance.new("Part")
	head.Name = "Head"
	head.Shape = Enum.PartType.Ball
	head.Size = Vector3.new(1.3, 1.3, 1.3)
	head.Color = body.Color
	head.Material = Enum.Material.SmoothPlastic
	head.CanCollide = false
	head.CFrame = cf * CFrame.new(0, BODY.Y / 2 + 0.6, 0)
	head.Parent = model
	local weld = Instance.new("WeldConstraint")
	weld.Part0 = body
	weld.Part1 = head
	weld.Parent = body
	local humanoid = Instance.new("Humanoid")
	humanoid.RigType = Enum.HumanoidRigType.R15
	humanoid.HipHeight = HIP
	humanoid.WalkSpeed = 18
	humanoid.DisplayDistanceType = Enum.HumanoidDisplayDistanceType.None
	humanoid.Parent = model
	model.PrimaryPart = body

	makeBillboard(head, "NameTag", 1.2, UDim2.fromOffset(80, 20), Color3.fromRGB(235, 230, 210))
	head.NameTag.Text.Text = "Eco"
	local speech = makeBillboard(head, "Speech", 3, UDim2.fromOffset(220, 50), Color3.fromRGB(255, 250, 225))
	speech.Enabled = false

	addPrompt(body, player, st, "Enviar a buscar", Enum.KeyCode.R, sendAway)
	addPrompt(body, player, st, "Olfatear", Enum.KeyCode.F, sniff)

	model.Parent = workspace
	body:SetNetworkOwner(nil)
	st.model, st.humanoid, st.root, st.speech = model, humanoid, body, speech
	st.mode = "follow"
	st.nextTalk = os.clock() + math.random(15, 30)
end

local function pickCommon()
	local total = 0
	for _, item in Config.COMMON_ITEMS do
		total += item.weight
	end
	local r = math.random() * total
	for _, item in Config.COMMON_ITEMS do
		r -= item.weight
		if r <= 0 then
			return item
		end
	end
	return Config.COMMON_ITEMS[1]
end

local function returnWithFinds(player: Player, st)
	st.away = false
	local profile = PlayerData.get(player)
	if not profile then
		return
	end
	local level = profile.Upgrades.Companion or 0
	local count = Config.COMPANION_FINDS[level + 1] or Config.COMPANION_FINDS[#Config.COMPANION_FINDS]
	local names, total = {}, 0
	for _ = 1, count do
		local item = pickCommon()
		table.insert(names, item.name)
		total += item.value
	end
	profile.Money += total
	PlayerData.sync(player)
	Remotes.Notify:FireClient(player, "Eco volvió con: " .. table.concat(names, ", ") .. " (+$" .. total .. ")")
end

local function update(player: Player, st)
	local root = ownerRoot(player)
	if not st.model or not root or st.mode == "leaving" then
		return
	end
	local now = os.clock()
	local pos = st.root.Position
	if st.mode == "sniff" then
		local flat = Vector3.new(st.target.X - pos.X, 0, st.target.Z - pos.Z).Magnitude
		if not st.sniffUntil and flat < 4 then
			st.sniffUntil = now + 10
			say(st, "Aquí. Huele a ayer.")
		end
		local ownerClose = (root.Position - pos).Magnitude < 6
		if (st.sniffUntil and (now > st.sniffUntil or ownerClose)) or now > st.sniffGiveUp then
			st.mode = "follow"
		else
			st.humanoid:MoveTo(st.target)
			return
		end
	end
	if (root.Position - pos).Magnitude > 70 then
		st.model:PivotTo(standCFrame((root.CFrame * CFrame.new(3, 0, 3)).Position))
	else
		st.humanoid:MoveTo((root.CFrame * CFrame.new(0, 0, 4)).Position)
	end
	if now > st.nextTalk then
		st.nextTalk = now + math.random(15, 30)
		say(st, LINES[math.random(#LINES)])
	end
end

local function onPlayerAdded(player: Player)
	states[player] = { away = false, mode = "follow" }
	player.CharacterAdded:Connect(function(character)
		character:WaitForChild("HumanoidRootPart", 10)
		task.wait(0.5)
		spawnFor(player)
	end)
	if player.Character then
		spawnFor(player)
	end
end

function Companion.start()
	Players.PlayerAdded:Connect(onPlayerAdded)
	for _, player in Players:GetPlayers() do
		onPlayerAdded(player)
	end
	Players.PlayerRemoving:Connect(function(player)
		local st = states[player]
		if st then
			despawn(st)
		end
		states[player] = nil
	end)

	DayNight.DayStarted.Event:Connect(function()
		for player in states do
			spawnFor(player)
		end
	end)
	DayNight.NightStarted.Event:Connect(function()
		for player, st in states do
			if st.model then
				st.mode = "leaving"
				say(st, "Voy a esperar en el pasillo.")
				despawn(st, 3)
			end
			if st.away then
				returnWithFinds(player, st)
			end
		end
	end)

	task.spawn(function()
		while true do
			task.wait(TICK)
			for player, st in states do
				update(player, st)
			end
		end
	end)
end

return Companion
