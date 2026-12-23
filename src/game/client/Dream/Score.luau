-- Una misma interpretación continúa al volver. Solo el aire de cada sala se
-- repite en bucle. Las grabaciones ya llevan su propio tratamiento de cinta.
local Storage = game:GetService("ReplicatedStorage")
local SoundService = game:GetService("SoundService")
local Tween = game:GetService("TweenService")
local Debris = game:GetService("Debris")
local Sfx = require(Storage.Common.Sfx)
local prepare = require(script.Parent.AudioCache)
local Mix = require(script.Parent.Mix)
local Score = {}

local R = Enum.ReverbType
-- Ganancias individuales. El zumbido sin atenuar mide 14 LU más que el vals.
local rooms = {
	Field   = {R.Plain,          "amb.wind",  0.111, "mus.campo",      0.22},
	Hall    = {R.CarpettedHallway,"amb.hum",  0.027, "mus.waltz",      0.30},
	Pool    = {R.StoneRoom,      "amb.sewer", 0.126},
	School  = {R.Room,           "amb.day",   0.075},
	Park    = {R.Forest,         "amb.night", 0.042, "mus.nocturne",   0.19},
	Gallery = {R.Hallway,        "amb.hum",   0.022, "mus.gnossienne", 0.20},
	Party   = {R.LivingRoom,     "amb.drone", 0.063, "mus.cradle",     0.30},
	Station = {R.Auditorium,     "amb.drone", 0.094},
	Beach   = {R.Hangar,         "amb.wind",  0.083},
	Bedroom = {R.LivingRoom,     "amb.day",   0.045, "mus.musicbox",   0.21},
}
local FADE = 1.65
local bed = Mix.bed
local air, current
local pieces = {}

local function fade(sound,volume,seconds)
	Tween:Create(sound,TweenInfo.new(seconds or FADE),{Volume=volume}):Play()
end

local function play(piece)
	if piece.resting then return end
	local sound = piece.sound
	if piece.paused then
		sound:Resume()
	elseif not piece.playing then
		sound.Volume = 0
		sound:Play()
	end
	piece.playing,piece.paused,piece.finishing = true,false,false
	fade(sound,piece.level)
end

local function pieceFor(name,level)
	if not name then return nil end
	if pieces[name] then return pieces[name] end
	local sound = Sfx.make(name,SoundService,{volume=0,looped=false,group=Mix.music})
	local piece = {sound=sound,level=level}
	pieces[name] = piece
	sound.Ended:Connect(function()
		piece.playing,piece.resting = false,true
		task.delay(48,function()
			piece.resting = false
			if current==piece and not Score.silent then play(piece) end
		end)
	end)
	return piece
end

local function pause(piece)
	if not piece or not piece.playing then return end
	fade(piece.sound,0)
	-- Si vuelve y se va otra vez antes de acabar el fundido, solo manda el último.
	local serial = (piece.serial or 0)+1
	piece.serial = serial
	task.delay(FADE,function()
		if current~=piece and piece.serial==serial and piece.playing then
			piece.sound:Pause()
			piece.playing,piece.paused = false,true
		end
	end)
end

-- Las pisadas y la pista se quedan en primer plano. Una pista nueva cancela
-- la recuperación de volumen de la anterior, incluso si se cruza de inmediato.
local focus = 0
function Score.focus(seconds)
	if Score.silent then return end
	focus += 1
	local serial = focus
	-- Con efectos silenciados, una pista visual deja la música intacta.
	local gain = Mix.level("effects")/100
	fade(bed,1-0.58*gain,0.18)
	task.delay(seconds,function()
		if focus==serial then fade(bed,1,0.96) end
	end)
end

function Score.quiet(on)
	if Score.silent==on then return end
	focus += 1
	Score.silent = on
	fade(bed,if on then 0 else 1)
	if not on and current and not current.playing then play(current) end
end

-- El vals y la caja de música se grabaron para enlazar los extremos. Mide
-- sobre la reproducción real, incluidas las esperas de red y las pausas.
function Score.update()
	if not current or not current.playing or current.finishing then return end
	local sound = current.sound
	local left = (sound.PlaybackRegion.Max-sound.TimePosition)/sound.PlaybackSpeed
	if left<2.6 then
		current.finishing = true
		fade(sound,0,math.max(0.05,left-0.08))
	end
end

function Score.prepare(name)
	local mix = rooms[name]
	prepare(mix[2])
	prepare(mix[4])
end

function Score.start()
	-- Una clave por atlas compartido. Aquí también están los pasos y las puertas.
	prepare("ui.page")
	prepare("step.wood.1")
	prepare("voice.eco.1")
	prepare("amb.hum")
	Score.prepare("Field")
end

function Score.enter(name)
	local mix = rooms[name]
	SoundService.AmbientReverb = mix[1]
	if not air or air.Name~=mix[2] then
		if air then
			fade(air,0)
			Debris:AddItem(air,FADE+0.2)
		end
		air = Sfx.loop(mix[2],SoundService,{volume=0,group=Mix.air})
	end
	fade(air,mix[3])
	local nextPiece = pieceFor(mix[4],mix[5])
	if current~=nextPiece then
		pause(current)
		current = nextPiece
		if current then play(current) end
	end
	if Score.silent then
		Score.quiet(false)
	else
		focus += 1
		fade(bed,1,0.85)
	end
end

return Score
