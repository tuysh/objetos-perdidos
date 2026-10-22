-- Lo que se siente a Roblox, fuera (docs/direccion-arte.md, sección 9), en los dos places:
-- apaga la tabla de jugadores, la mochila, la barra de vida y los emotes; quita "Reiniciar"
-- del menú (la muerte la decide el juego); pone el marco de selección del mando propio y viste
-- el chat y sus burbujas con el tema. Los nombres sobre las cabezas los dibuja NameTags.
local GuiService = game:GetService("GuiService")
local Players = game:GetService("Players")
local StarterGui = game:GetService("StarterGui")
local TextChatService = game:GetService("TextChatService")

local Theme = require(script.Parent.Theme)
local Ui = require(script.Parent.Ui)

local Shell = {}

local C = Theme.color

-- SetCore falla mientras los scripts de Roblox no terminan de cargar: se reintenta.
local function setCore(name: string, value: any)
	for _ = 1, 30 do
		if pcall(StarterGui.SetCore, StarterGui, name, value) then
			return
		end
		task.wait(0.5)
	end
end

local function set(inst: Instance?, props: { [string]: any })
	if not inst then
		return
	end
	for key, value in props do
		pcall(function()
			(inst :: any)[key] = value
		end)
	end
end

local function styleChat()
	local window = TextChatService:WaitForChild("ChatWindowConfiguration", 10)
	set(window, {
		BackgroundColor3 = C.plum,
		BackgroundTransparency = 0.35,
		TextColor3 = C.paper,
		TextStrokeTransparency = 1,
		FontFace = Theme.font.body,
		TextSize = 16,
	})
	local bar = TextChatService:WaitForChild("ChatInputBarConfiguration", 10)
	set(bar, {
		BackgroundColor3 = C.plum,
		BackgroundTransparency = 0.2,
		TextColor3 = C.paper,
		PlaceholderColor3 = C.pink,
		FontFace = Theme.font.body,
		TextSize = 16,
	})
	local bubbles = TextChatService:WaitForChild("BubbleChatConfiguration", 10)
	set(bubbles, {
		BackgroundColor3 = C.paper,
		BackgroundTransparency = 0.05,
		TextColor3 = C.ink,
		FontFace = Theme.font.hand,
		TextSize = 18,
		TailVisible = true,
	})
end

function Shell.start()
	for _, kind in { Enum.CoreGuiType.PlayerList, Enum.CoreGuiType.Backpack, Enum.CoreGuiType.Health, Enum.CoreGuiType.EmotesMenu } do
		pcall(StarterGui.SetCoreGuiEnabled, StarterGui, kind, false)
	end
	task.spawn(setCore, "ResetButtonCallback", false)
	local playerGui = Players.LocalPlayer:WaitForChild("PlayerGui")
	pcall(function()
		GuiService.SelectionImageObject = Ui.SELECTION
	end)
	pcall(function()
		(playerGui :: any).SelectionImageObject = Ui.SELECTION
	end)
	pcall(function()
		(StarterGui :: any).VirtualCursorMode = Enum.VirtualCursorMode.Enabled
	end)
	task.spawn(styleChat)
end

return Shell
