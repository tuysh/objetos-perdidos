// Ayudas que comparten varias cartas del mazo (events/*): el prompt de algo que la carta deja en el
// campo, el cuerpo de un jugador vivo (las cartas que hacen daño) y distancias en el plano.

export interface PromptSettings {
  action: string; // lo que dice el prompt ("Arrancar")
  object?: string; // de qué es ("SE BUSCA")
  hold?: number; // segundos manteniendo la tecla (sin esto, al instante)
  distance: number; // studs desde los que se puede usar
}

// Prompt con la tecla E (con mando, common/client/PromptUi pone el botón). Quien lo crea conecta
// su Triggered.
export function cardPrompt(
  parent: BasePart,
  settings: PromptSettings,
): ProximityPrompt {
  const prompt = new Instance('ProximityPrompt');
  prompt.ActionText = settings.action;
  prompt.ObjectText = settings.object ?? '';
  prompt.HoldDuration = settings.hold ?? 0;
  prompt.MaxActivationDistance = settings.distance;
  prompt.RequiresLineOfSight = false;
  prompt.KeyboardKeyCode = Enum.KeyCode.E;
  prompt.Parent = parent;
  return prompt;
}

export interface LivingBody {
  character: Model;
  root: BasePart;
  humanoid: Humanoid;
}

// El personaje del jugador, solo si está vivo.
export function livingBody(player: Player): LivingBody | undefined {
  const character = player.Character;
  const root = character?.FindFirstChild('HumanoidRootPart') as
    | BasePart
    | undefined;
  const humanoid = character?.FindFirstChildOfClass('Humanoid');
  if (!character || !root || !humanoid || humanoid.Health <= 0) {
    return undefined;
  }
  return {
    character,
    root,
    humanoid,
  };
}

// Distancia ignorando la altura.
export function flatDistance(a: Vector3, b: Vector3): number {
  return new Vector2(a.X - b.X, a.Z - b.Z).Magnitude;
}
