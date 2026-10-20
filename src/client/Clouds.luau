-- Pegamento de las nubes: arranca NubeConOjos con las entradas de Config.CLOUDS.
-- Las nubes miran a la cámara, parpadean y bambolean; la forma sale de la semilla.
local ReplicatedStorage = game:GetService("ReplicatedStorage")

local Config = require(ReplicatedStorage.Shared.Config)
local NubeConOjos = require(script.Parent.NubeConOjos)

local Clouds = {}

function Clouds.start()
	-- Copia la lista para no mutar Config; rellena Semilla si falta.
	local nubes = {}
	for i, def in Config.CLOUDS do
		nubes[i] = {
			Posicion = def.Posicion,
			Giro = def.Giro or 0,
			Escala = def.Escala or 1,
			Semilla = def.Semilla or (Config.CLOUD_SEED + (i - 1) * 1013),
		}
	end

	NubeConOjos.start({
		Semilla = Config.CLOUD_SEED,
		Nubes = nubes,
		MirarA = "camara",
		RangoMirada = Config.WORLD_RADIUS + Config.MAP_SIZE,
		Bamboleo = true,
		ProyectarSombra = true,
	})
end

return Clouds
