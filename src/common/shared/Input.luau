-- Entrada (docs/direccion-arte.md, sección 8): qué dispositivo se usó por última vez, el glifo
-- de una tecla o un botón del mando, y qué botón del mando le toca a cada tecla de un prompt.
-- Solo para el cliente.
local GuiService = game:GetService("GuiService")
local UserInputService = game:GetService("UserInputService")

local Input = {}

export type Mode = "keyboard" | "gamepad" | "touch"

-- (mode) cambió el dispositivo con el que se juega
Input.Changed = Instance.new("BindableEvent")

-- Los prompts solo dicen su tecla; con mando cada tecla tiene su botón (dos prompts en la misma
-- cosa, como los de Eco, ya no comparten la X).
Input.PAD_FOR_KEY = {
	[Enum.KeyCode.E] = Enum.KeyCode.ButtonX,
	[Enum.KeyCode.R] = Enum.KeyCode.ButtonY,
	[Enum.KeyCode.F] = Enum.KeyCode.ButtonB,
}

local PAD_NAMES = {
	[Enum.KeyCode.ButtonA] = "A",
	[Enum.KeyCode.ButtonB] = "B",
	[Enum.KeyCode.ButtonX] = "X",
	[Enum.KeyCode.ButtonY] = "Y",
	[Enum.KeyCode.ButtonL1] = "LB",
	[Enum.KeyCode.ButtonR1] = "RB",
	[Enum.KeyCode.ButtonL2] = "LT",
	[Enum.KeyCode.ButtonR2] = "RT",
	[Enum.KeyCode.DPadUp] = "Arriba", -- solo si Roblox no da la imagen del botón
	[Enum.KeyCode.DPadDown] = "Abajo",
	[Enum.KeyCode.DPadLeft] = "Izq.",
	[Enum.KeyCode.DPadRight] = "Der.",
	[Enum.KeyCode.ButtonSelect] = "View",
}
local KEY_NAMES = {
	[Enum.KeyCode.Return] = "Enter",
	[Enum.KeyCode.Backspace] = "Retroceso",
	[Enum.KeyCode.Space] = "Espacio",
	[Enum.KeyCode.One] = "1",
	[Enum.KeyCode.Two] = "2",
	[Enum.KeyCode.Three] = "3",
	[Enum.KeyCode.Four] = "4",
}

local function fromInputType(t: Enum.UserInputType): Mode?
	if t == Enum.UserInputType.Touch then
		return "touch"
	elseif string.sub(t.Name, 1, 7) == "Gamepad" then
		return "gamepad"
	elseif t == Enum.UserInputType.Keyboard or string.sub(t.Name, 1, 5) == "Mouse" then
		return "keyboard"
	end
	return nil
end

local mode: Mode = fromInputType(UserInputService:GetLastInputType())
	or (if UserInputService.GamepadEnabled and not UserInputService.KeyboardEnabled
		then "gamepad"
		elseif UserInputService.TouchEnabled and not UserInputService.KeyboardEnabled then "touch"
		else "keyboard")

UserInputService.LastInputTypeChanged:Connect(function(t)
	local m = fromInputType(t)
	if m and m ~= mode then
		mode = m
		Input.Changed:Fire(m)
	end
end)

function Input.mode(): Mode
	return mode
end

-- Xbox o una tele: letra más grande.
function Input.tenFoot(): boolean
	return GuiService:IsTenFootInterface()
end

-- Glifo para el dispositivo actual: (texto, imagen). Con mando, la imagen oficial del botón
-- (la de Xbox o la de PlayStation, según la consola); con teclado, la letra; táctil: nada.
function Input.glyph(key: Enum.KeyCode?, pad: Enum.KeyCode?): (string?, string?)
	if mode == "gamepad" and pad then
		local ok, image = pcall(UserInputService.GetImageForKeyCode, UserInputService, pad)
		if ok and type(image) == "string" and image ~= "" then
			return nil, image
		end
		return PAD_NAMES[pad] or pad.Name, nil
	elseif mode == "keyboard" and key then
		if KEY_NAMES[key] then
			return KEY_NAMES[key], nil
		end
		local ok, text = pcall(UserInputService.GetStringForKeyCode, UserInputService, key)
		return if ok and type(text) == "string" and text ~= "" then string.upper(text) else key.Name, nil
	end
	return nil, nil
end

return Input
