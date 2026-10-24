// Manejo de activación de herramientas arrojadizas en cliente (client/hard/):
// Cuando el jugador activa una LataTiro, Piedra o Bengala equipada,
// calcula la dirección de la cámara y la envía al servidor vía Remotes.UseTool.
import { Players, Workspace } from '@rbxts/services';
import { Remotes } from 'game/shared/Remotes';

const THROWABLE_KINDS = new Set<string>(['LataTiro', 'Piedra', 'Bengala']);
const TOOL_ATTRIBUTE = 'Consumable';

export function startToolInput() {
  const player = Players.LocalPlayer;

  const hookCharacter = (character: Model) => {
    let equippedConn: RBXScriptConnection | undefined;

    const checkChild = (child: Instance) => {
      if (!child.IsA('Tool')) {
        return;
      }
      const kind = child.GetAttribute(TOOL_ATTRIBUTE);
      if (!typeIs(kind, 'string') || !THROWABLE_KINDS.has(kind)) {
        return;
      }

      equippedConn?.Disconnect();
      equippedConn = child.Activated.Connect(() => {
        const camera = Workspace.CurrentCamera;
        const dir = camera ? camera.CFrame.LookVector : Vector3.zAxis;
        Remotes.UseTool.fireServer(kind, dir.X, dir.Y, dir.Z);
      });
    };

    character.ChildAdded.Connect(checkChild);
    for (const child of character.GetChildren()) {
      checkChild(child);
    }

    character.ChildRemoved.Connect((child) => {
      if (child.IsA('Tool')) {
        equippedConn?.Disconnect();
        equippedConn = undefined;
      }
    });
  };

  if (player.Character) {
    hookCharacter(player.Character);
  }
  player.CharacterAdded.Connect(hookCharacter);
}
