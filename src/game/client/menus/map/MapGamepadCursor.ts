// La mira de tinta del mapa grande cuando juegas con mando: el stick la mueve y A pone o borra una
// marca. Si el jugador encendió el cursor virtual de Roblox (botón de Vista), A marca donde apunta.
import { ContextActionService, GuiService, UserInputService } from '@rbxts/services';
import { inputMode, isGamepadCursorOn } from 'common/client/Input';
import * as Ui from 'common/client/ui';
import { Colors } from 'common/shared/Theme';

const CURSOR_SPEED = 0.55; // fracción del mapa por segundo con el stick al fondo
const STICK_DEAD_ZONE = 0.15;
const ACTION_PRIORITY = 3000;

function isStickReleased(state: Enum.UserInputState): boolean {
  return state === Enum.UserInputState.End || state === Enum.UserInputState.Cancel;
}

export class MapGamepadCursor {
  private readonly frame: Frame;
  private leftStick = Vector2.zero;
  private rightStick = Vector2.zero;
  // Dónde está la mira, de 0 a 1 en cada eje del mapa
  private position = new Vector2(0.5, 0.5);

  constructor(
    private readonly mapFrame: Frame,
    private readonly onMark: (uv: Vector2) => void,
  ) {
    this.frame = Ui.make(
      'Frame',
      {
        Size: UDim2.fromOffset(26, 26),
        AnchorPoint: new Vector2(0.5, 0.5),
        BackgroundTransparency: 1,
        Interactable: false,
        ZIndex: 8,
        Visible: false,
      },
      mapFrame,
    );
    // Una cruz con un aro rosa en el centro
    for (const barSize of [UDim2.fromOffset(26, 3), UDim2.fromOffset(3, 26)]) {
      Ui.make(
        'Frame',
        {
          Size: barSize,
          AnchorPoint: new Vector2(0.5, 0.5),
          Position: UDim2.fromScale(0.5, 0.5),
          BackgroundColor3: Colors.ink,
          BorderSizePixel: 0,
          ZIndex: 8,
        },
        this.frame,
      );
    }
    const ring = Ui.make(
      'Frame',
      {
        Size: UDim2.fromOffset(14, 14),
        AnchorPoint: new Vector2(0.5, 0.5),
        Position: UDim2.fromScale(0.5, 0.5),
        BackgroundTransparency: 1,
        ZIndex: 8,
      },
      this.frame,
    );
    Ui.round(ring, 0, 0.5);
    Ui.make('UIStroke', { Color: Colors.rose, Thickness: 2.5 }, ring);
  }

  moveTo(uv: Vector2) {
    this.position = uv;
  }

  refreshVisibility() {
    this.frame.Visible = inputMode() === 'gamepad' && !isGamepadCursorOn();
  }

  setEnabled(enabled: boolean) {
    this.leftStick = Vector2.zero;
    this.rightStick = Vector2.zero;
    if (!enabled) {
      ContextActionService.UnbindAction('MapCursor');
      return;
    }
    ContextActionService.BindActionAtPriority(
      'MapCursor',
      (_action, state, input) => this.onInput(state, input),
      false,
      ACTION_PRIORITY,
      Enum.KeyCode.Thumbstick1,
      Enum.KeyCode.Thumbstick2,
      Enum.KeyCode.ButtonA,
    );
  }

  private onInput(state: Enum.UserInputState, input: InputObject): Enum.ContextActionResult {
    const pressedA = input.KeyCode === Enum.KeyCode.ButtonA && state === Enum.UserInputState.Begin;

    if (isGamepadCursorOn()) {
      this.leftStick = Vector2.zero;
      this.rightStick = Vector2.zero;
      if (pressedA && this.markUnderVirtualCursor()) {
        return Enum.ContextActionResult.Sink;
      }
      return Enum.ContextActionResult.Pass;
    }

    // El eje Y del stick va al revés que el de la pantalla
    const stick = isStickReleased(state) ? Vector2.zero : new Vector2(input.Position.X, -input.Position.Y);
    if (input.KeyCode === Enum.KeyCode.Thumbstick1) {
      this.leftStick = stick;
    } else if (input.KeyCode === Enum.KeyCode.Thumbstick2) {
      this.rightStick = stick;
    } else if (pressedA) {
      this.onMark(this.position);
    }
    return Enum.ContextActionResult.Sink;
  }

  // Devuelve true si el cursor virtual estaba sobre el mapa (y entonces marcó ahí).
  private markUnderVirtualCursor(): boolean {
    const mapSize = this.mapFrame.AbsoluteSize;
    if (mapSize.X <= 0 || mapSize.Y <= 0) {
      return false;
    }
    const [guiInset] = GuiService.GetGuiInset();
    const cursor = UserInputService.GetMouseLocation().sub(guiInset);
    const relative = cursor.sub(this.mapFrame.AbsolutePosition);
    const uv = new Vector2(relative.X / mapSize.X, relative.Y / mapSize.Y);
    const isOverMap = uv.X >= 0 && uv.X <= 1 && uv.Y >= 0 && uv.Y <= 1;
    if (isOverMap) {
      this.onMark(uv);
    }
    return isOverMap;
  }

  // Cada cuadro: mueve la mira con el stick que más se esté empujando.
  update(dt: number) {
    this.refreshVisibility();
    const stick = this.leftStick.Magnitude >= this.rightStick.Magnitude ? this.leftStick : this.rightStick;
    if (stick.Magnitude > STICK_DEAD_ZONE) {
      const moved = this.position.add(stick.mul(CURSOR_SPEED * dt));
      this.position = new Vector2(math.clamp(moved.X, 0, 1), math.clamp(moved.Y, 0, 1));
    }
    this.frame.Position = UDim2.fromScale(this.position.X, this.position.Y);
  }
}
