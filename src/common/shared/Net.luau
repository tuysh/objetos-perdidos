-- Carpetas de RemoteEvents en ReplicatedStorage.
-- El servidor crea la carpeta y sus remotes; el cliente espera a que existan.
-- Cada place (y cada sistema común, como la colección) define su propia carpeta con Net.define.
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local Net = {}

function Net.define(folderName: string, names: { string }): { [string]: RemoteEvent }
	local folder
	if RunService:IsServer() then
		folder = ReplicatedStorage:FindFirstChild(folderName)
		if not folder then
			folder = Instance.new("Folder")
			folder.Name = folderName
			for _, name in names do
				local remote = Instance.new("RemoteEvent")
				remote.Name = name
				remote.Parent = folder
			end
			folder.Parent = ReplicatedStorage
		end
	else
		folder = ReplicatedStorage:WaitForChild(folderName)
	end

	local remotes = {}
	for _, name in names do
		remotes[name] = folder:WaitForChild(name)
	end
	return remotes
end

return Net
