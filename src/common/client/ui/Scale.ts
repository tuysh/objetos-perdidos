// Escala común. Las ventanas conservan el margen de la zona segura aunque su contenido
// crezca en consola o se reduzca para una pantalla pequeña.
import { GuiService, TweenService, VRService, Workspace } from '@rbxts/services';
import { InputModeChanged, isTenFoot } from '../Input';

// Límite de reducción de los controles de una ventana (no está en el anexo).
const MIN_PANEL_SCALE = 0.88;

interface Fit {
  frame: GuiObject;
  available?: Vector2;
  animation?: Tween;
}
const fitted = new Map<UIScale, Fit>();

export function screenScale(): number {
  const viewport = Workspace.CurrentCamera?.ViewportSize ?? new Vector2(1280, 720);
  const scale = math.clamp(math.min(viewport.X / 1280, viewport.Y / 720), 0.7, 1.3);
  return isTenFoot() ? math.max(scale, 1.25) : scale;
}

export function reducedMotion(): boolean {
  return GuiService.ReducedMotionEnabled || VRService.VREnabled;
}

// Medir el área útil de la capa, ya descontadas la barra del sistema y las esquinas del móvil.
export function watchArea(gui: ScreenGui, layout: (area: Vector2) => void) {
  const update = () => {
    if (!gui.Parent) return;
    const area = gui.AbsoluteSize;
    if (area.X > 0 && area.Y > 0) layout(area);
  };
  gui.GetPropertyChangedSignal('AbsoluteSize').Connect(update);
  const connection = InputModeChanged.connect(update);
  gui.Destroying.Connect(() => connection.disconnect());
  update();
}

function resize(scale: UIScale, fit: Fit, target: number) {
  fit.animation?.Cancel();
  fit.animation = undefined;
  if (fit.available) {
    // El porcentaje ya se mide en la ventana. Compensar el UIScale del contenido una sola vez.
    target = math.max(target, MIN_PANEL_SCALE);
    fit.frame.Size = UDim2.fromScale(fit.available.X / target, fit.available.Y / target);
  }
  scale.Scale = target;
}

// `available` solo para paneles de tamaño relativo con un máximo en unidades de diseño.
export function fitToScreen(frame: GuiObject, available?: Vector2): UIScale {
  const scale = new Instance('UIScale');
  scale.Name = 'Fit';
  const fit: Fit = { frame, available };
  resize(scale, fit, screenScale());
  scale.Parent = frame;
  fitted.set(scale, fit);
  scale.Destroying.Connect(() => {
    fit.animation?.Cancel();
    fitted.delete(scale);
  });
  return scale;
}

export function popIn(frame: GuiObject, startFraction = 0.9, seconds = 0.2) {
  const scale = frame.FindFirstChild('Fit');
  if (!scale?.IsA('UIScale')) return;
  const fit = fitted.get(scale);
  if (!fit) return;
  resize(scale, fit, screenScale());
  if (reducedMotion()) return;
  const target = scale.Scale;
  scale.Scale = target * startFraction;
  const bounce = new TweenInfo(seconds, Enum.EasingStyle.Back, Enum.EasingDirection.Out);
  fit.animation = TweenService.Create(scale, bounce, { Scale: target });
  fit.animation.Play();
}

function refit() {
  const target = screenScale();
  for (const [scale, fit] of fitted) {
    resize(scale, fit, target);
  }
}

let viewportConnection: RBXScriptConnection | undefined;
function watchViewport() {
  viewportConnection?.Disconnect();
  viewportConnection = Workspace.CurrentCamera?.GetPropertyChangedSignal('ViewportSize').Connect(refit);
  refit();
}
Workspace.GetPropertyChangedSignal('CurrentCamera').Connect(watchViewport);
task.defer(watchViewport);
