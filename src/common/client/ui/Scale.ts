// Escala de la interfaz: todo sube ×1.25 en consola y se achica en pantallas chicas.
import { Workspace } from '@rbxts/services';
import { isTenFoot } from '../Input';

const fitted = new Set<UIScale>();

export function screenScale(): number {
  const viewport =
    Workspace.CurrentCamera?.ViewportSize ?? new Vector2(1280, 720);
  const scale = math.clamp(
    math.min(viewport.X / 1280, viewport.Y / 720),
    0.7,
    1.3,
  );
  return isTenFoot() ? math.max(scale, 1.25) : scale;
}

// Escala `frame` (desde su AnchorPoint) con el tamaño de la pantalla. Devuelve su UIScale ("Fit").
export function fitToScreen(frame: GuiObject): UIScale {
  const scale = new Instance('UIScale');
  scale.Name = 'Fit';
  scale.Scale = screenScale();
  scale.Parent = frame;
  fitted.add(scale);
  scale.Destroying.Connect(() => {
    return fitted.delete(scale);
  });
  return scale;
}

function refit() {
  const scale = screenScale();
  for (const uiScale of fitted) {
    uiScale.Scale = scale;
  }
}

let viewportConnection: RBXScriptConnection | undefined;
function watchViewport() {
  viewportConnection?.Disconnect();
  viewportConnection =
    Workspace.CurrentCamera?.GetPropertyChangedSignal('ViewportSize').Connect(
      refit,
    );
  refit();
}
Workspace.GetPropertyChangedSignal('CurrentCamera').Connect(watchViewport);
task.defer(watchViewport);
