// Las herramientas arrojadizas usan la dirección de la cámara. Los demás consumibles se activan
// en el servidor. Al cambiar de herramienta pueden entrar la nueva y salir la antigua en ese orden.
import { Players, Workspace } from '@rbxts/services';
import * as Ui from 'common/client/ui';
import { Remotes } from 'game/shared/Remotes';

const THROWABLE_KINDS = new Set<string>(['LataTiro', 'Piedra', 'Bengala']);

export function startToolInput() {
  const player = Players.LocalPlayer;
  const links = new Map<Tool, RBXScriptConnection>();
  let added: RBXScriptConnection | undefined;
  let removed: RBXScriptConnection | undefined;

  const clear = () => {
    added?.Disconnect();
    removed?.Disconnect();
    for (const [, link] of links) link.Disconnect();
    links.clear();
  };

  const watch = (character: Model) => {
    clear();
    const attach = (child: Instance) => {
      if (!child.IsA('Tool') || links.has(child)) return;
      const kind = child.GetAttribute('Consumable');
      if (!typeIs(kind, 'string') || !THROWABLE_KINDS.has(kind)) return;
      links.set(
        child,
        child.Activated.Connect(() => {
          const camera = Workspace.CurrentCamera;
          if (!camera || child.Parent !== player.Character || Ui.isModalOpen()) return;
          const dir = camera.CFrame.LookVector;
          Remotes.UseTool.fireServer(kind, dir.X, dir.Y, dir.Z);
        }),
      );
    };
    added = character.ChildAdded.Connect(attach);
    removed = character.ChildRemoved.Connect((child) => {
      if (!child.IsA('Tool')) return;
      links.get(child)?.Disconnect();
      links.delete(child);
    });
    for (const child of character.GetChildren()) attach(child);
  };

  player.CharacterRemoving.Connect(clear);
  player.CharacterAdded.Connect(watch);
  if (player.Character) watch(player.Character);
}
