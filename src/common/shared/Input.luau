-- Entrada (docs/direccion-arte.md, sección 8): qué dispositivo se usó por última vez, el glifo
-- de una tecla o un botón del mando, qué botón del mando le toca a cada tecla de un prompt y la
-- vibración del mando (HapticService). Solo para el cliente.
local GamepadService = game:GetService("GamepadService")
local GuiService = game:GetService("GuiService")
local HapticService = game:GetService("HapticService")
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
	[Enum.KeyCode.ButtonSelect] = "Vista",
	[Enum.KeyCode.Thumbstick1] = "Stick",
	[Enum.KeyCode.Thumbstick2] = "Stick der.",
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
	or (if GuiService:IsTenFootInterface() or (UserInputService.GamepadEnabled and not UserInputService.KeyboardEnabled)
		then "gamepad"
		elseif UserInputService.TouchEnabled and not UserInputService.KeyboardEnabled then "touch"
		else "keyboard")

local rumbleToken = { [Enum.VibrationMotor.Small] = 0, [Enum.VibrationMotor.Large] = 0 }

local function stopRumble()
	for motor in rumbleToken do
		rumbleToken[motor] += 1
		pcall(HapticService.SetMotor, HapticService, Enum.UserInputType.Gamepad1, motor, 0)
	end
end

UserInputService.LastInputTypeChanged:Connect(function(t)
	local m = fromInputType(t)
	if m and m ~= mode then
		mode = m
		if m ~= "gamepad" then
			stopRumble()
		end
		Input.Changed:Fire(m)
	end
end)

function Input.mode(): Mode
	return mode
end

-- Xbox o una tele: letra más grande y márgenes de zona segura.
function Input.tenFoot(): boolean
	return GuiService:IsTenFootInterface()
end

-- true si el cursor virtual nativo de Roblox (botón de Vista) está encendido.
function Input.gamepadCursor(): boolean
	local ok, on = pcall(function()
		return GamepadService.GamepadCursorEnabled
	end)
	return ok and on == true
end

-- Vibración breve del mando (solo si se está jugando con mando). `large = true` usa el motor grave.
function Input.rumble(intensity: number, duration: number?, large: boolean?)
	if mode ~= "gamepad" then
		return
	end
	local motor = if large then Enum.VibrationMotor.Large else Enum.VibrationMotor.Small
	local power = math.clamp(intensity, 0, 1)
	rumbleToken[motor] += 1
	local my = rumbleToken[motor]
	pcall(HapticService.SetMotor, HapticService, Enum.UserInputType.Gamepad1, motor, power)
	if power > 0 then
		task.delay(duration or 0.08, function()
			if rumbleToken[motor] == my then
				pcall(HapticService.SetMotor, HapticService, Enum.UserInputType.Gamepad1, motor, 0)
			end
		end)
	end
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
