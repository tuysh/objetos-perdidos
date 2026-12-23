-- Prepara los atlas cortos y luego la música de los vecinos a medida que
-- aparecen los pasos. La red de audio nunca forma parte del permiso de cruce.
local Storage = game:GetService("ReplicatedStorage")
local Content = game:GetService("ContentProvider")
local Sfx = require(Storage.Common.Sfx)
local requested = {}

return function(name)
	if not name or requested[name] then return end
	requested[name] = true
	local sound = Sfx.make(name,nil,{volume=0})
	local id = sound.SoundId
	if id=="" then
		warn("[Dream/Audio] "..name.." sin ID de audio")
		sound:Destroy()
		return
	end
	if requested[id] then
		sound:Destroy()
		return
	end
	requested[id] = true
	task.spawn(function()
		local function report(reason)
			warn("[Dream/Audio] "..name.." ("..id..") "..tostring(reason))
		end
		local ok,err = pcall(function()
			Content:PreloadAsync({sound},function(_,status)
				if status~=Enum.AssetFetchStatus.Success then report(status.Name) end
			end)
		end)
		if not ok then report(err) end
		sound:Destroy()
	end)
end
