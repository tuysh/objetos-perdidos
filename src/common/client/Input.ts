// Entrada (docs/direccion-arte.md, sección 8): qué dispositivo se usó por última vez, el glifo de
// una tecla o un botón del mando, qué botón del mando le toca a cada tecla de un prompt y la
// vibración del mando. Solo para el cliente.
import {
  GamepadService,
  GuiService,
  HapticService,
  UserInputService,
} from '@rbxts/services';
import { Signal } from 'common/shared/Signal';

export type InputMode = 'keyboard' | 'gamepad' | 'touch';

// Cambió el dispositivo con el que se juega.
export const InputModeChanged = new Signal<
  [
    mode: InputMode,
  ]
>();

// Los prompts solo dicen su tecla; con mando cada tecla tiene su botón (dos prompts en la misma
// cosa, como los de Eco, ya no comparten la X).
export const GAMEPAD_BUTTON_FOR_KEY = new Map<Enum.KeyCode, Enum.KeyCode>([
  [
    Enum.KeyCode.E,
    Enum.KeyCode.ButtonX,
  ],
  [
    Enum.KeyCode.R,
    Enum.KeyCode.ButtonY,
  ],
  [
    Enum.KeyCode.F,
    Enum.KeyCode.ButtonB,
  ],
]);

// Nombres de respaldo, solo si Roblox no da la imagen del botón.
const GAMEPAD_NAMES = new Map<Enum.KeyCode, string>([
  [
    Enum.KeyCode.ButtonA,
    'A',
  ],
  [
    Enum.KeyCode.ButtonB,
    'B',
  ],
  [
    Enum.KeyCode.ButtonX,
    'X',
  ],
  [
    Enum.KeyCode.ButtonY,
    'Y',
  ],
  [
    Enum.KeyCode.ButtonL1,
    'LB',
  ],
  [
    Enum.KeyCode.ButtonR1,
    'RB',
  ],
  [
    Enum.KeyCode.ButtonL2,
    'LT',
  ],
  [
    Enum.KeyCode.ButtonR2,
    'RT',
  ],
  [
    Enum.KeyCode.DPadUp,
    'Arriba',
  ],
  [
    Enum.KeyCode.DPadDown,
    'Abajo',
  ],
  [
    Enum.KeyCode.DPadLeft,
    'Izq.',
  ],
  [
    Enum.KeyCode.DPadRight,
    'Der.',
  ],
]);
const KEY_NAMES = new Map<Enum.KeyCode, string>([
  [
    Enum.KeyCode.Return,
    'Enter',
  ],
  [
    Enum.KeyCode.Backspace,
    'Retroceso',
  ],
  [
    Enum.KeyCode.Space,
    'Espacio',
  ],
  [
    Enum.KeyCode.Escape,
    'Esc',
  ],
  [
    Enum.KeyCode.One,
    '1',
  ],
  [
    Enum.KeyCode.Two,
    '2',
  ],
  [
    Enum.KeyCode.Three,
    '3',
  ],
  [
    Enum.KeyCode.Four,
    '4',
  ],
]);

function modeOf(inputType: Enum.UserInputType): InputMode | undefined {
  if (inputType === Enum.UserInputType.Touch) {
    return 'touch';
  }
  if (inputType.Name.sub(1, 7) === 'Gamepad') {
    return 'gamepad';
  }
  if (
    inputType === Enum.UserInputType.Keyboard ||
    inputType.Name.sub(1, 5) === 'Mouse'
  ) {
    return 'keyboard';
  }
  return undefined;
}

function guessMode(): InputMode {
  if (
    GuiService.IsTenFootInterface() ||
    (UserInputService.GamepadEnabled && !UserInputService.KeyboardEnabled)
  ) {
    return 'gamepad';
  }
  if (UserInputService.TouchEnabled && !UserInputService.KeyboardEnabled) {
    return 'touch';
  }
  return 'keyboard';
}

let mode: InputMode =
  modeOf(UserInputService.GetLastInputType()) ?? guessMode();

UserInputService.LastInputTypeChanged.Connect((inputType) => {
  const newMode = modeOf(inputType);
  if (newMode === undefined || newMode === mode) {
    return;
  }
  mode = newMode;
  if (newMode !== 'gamepad') {
    stopRumble();
  }
  InputModeChanged.fire(newMode);
});

export function inputMode(): InputMode {
  return mode;
}

// Xbox o una tele: letra más grande y márgenes de zona segura.
export function isTenFoot(): boolean {
  return GuiService.IsTenFootInterface();
}

// true si está encendido el cursor virtual de Roblox (botón de Vista del mando).
export function isGamepadCursorOn(): boolean {
  return GamepadService.GamepadCursorEnabled;
}

// Vibración breve del mando (solo si se está jugando con mando). `large` usa el motor grave.
const rumbleTokens = new Map<Enum.VibrationMotor, number>([
  [
    Enum.VibrationMotor.Small,
    0,
  ],
  [
    Enum.VibrationMotor.Large,
    0,
  ],
]);

function setMotor(motor: Enum.VibrationMotor, power: number) {
  pcall(() => {
    return HapticService.SetMotor(Enum.UserInputType.Gamepad1, motor, power);
  });
}

function stopRumble() {
  for (const [motor, token] of rumbleTokens) {
    rumbleTokens.set(motor, token + 1);
    setMotor(motor, 0);
  }
}

export function rumble(intensity: number, duration = 0.08, large = false) {
  if (mode !== 'gamepad') {
    return;
  }
  const motor = large ? Enum.VibrationMotor.Large : Enum.VibrationMotor.Small;
  const power = math.clamp(intensity, 0, 1);
  const token = (rumbleTokens.get(motor) ?? 0) + 1;
  rumbleTokens.set(motor, token);
  setMotor(motor, power);
  if (power > 0) {
    task.delay(duration, () => {
      if (rumbleTokens.get(motor) === token) {
        setMotor(motor, 0);
      }
    });
  }
}

// El glifo para el dispositivo actual: con mando, la imagen oficial del botón (la de Xbox o la de
// PlayStation); con teclado, la letra; en táctil, nada.
export interface Glyph {
  text?: string;
  image?: string;
}

export function glyphFor(
  key?: Enum.KeyCode,
  gamepadButton?: Enum.KeyCode,
): Glyph {
  if (mode === 'gamepad' && gamepadButton) {
    const image = UserInputService.GetImageForKeyCode(gamepadButton);
    if (image !== '') {
      return {
        image,
      };
    }
    return {
      text: GAMEPAD_NAMES.get(gamepadButton) ?? gamepadButton.Name,
    };
  }
  if (mode === 'keyboard' && key) {
    const name = KEY_NAMES.get(key);
    if (name !== undefined) {
      return {
        text: name,
      };
    }
    const typed = UserInputService.GetStringForKeyCode(key);
    return {
      text: typed !== '' ? typed.upper() : key.Name,
    };
  }
  return {};
}
