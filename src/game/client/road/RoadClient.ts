import { Players, RunService, Workspace } from '@rbxts/services';
import { setStepPlayer } from 'common/client/animation/RigAnimation';
import { Remotes } from 'game/shared/Remotes';
import { type Message } from 'game/shared/road/Journey';
import { stopAt, stopFrame } from 'game/shared/road/Stop';
import { Audio } from './Audio';
import { Controls } from './Controls';
import { playStep } from './Footsteps';
import { Scene } from './Scene';

class RoadClient {
  private readonly scene = new Scene();
  private readonly controls = new Controls(this.scene.lens);
  private readonly audio = new Audio();
  private message?: Message;

  start() {
    const player = Players.LocalPlayer;
    this.scene.start();
    this.controls.start();
    setStepPlayer(playStep);
    Remotes.RoadUpdate.onClient((message) => {
      const previous = this.message;
      this.message = message;
      if (previous) this.audio.changes(previous, message);
      if (message.effect) {
        this.controls.effect(message.effect);
        const source = this.scene.effect(message.effect);
        this.audio.effect(message.effect, source);
      }
    });
    RunService.BindToRenderStep('Road', Enum.RenderPriority.Camera.Value + 1, () => {
      const message = this.message;
      if (!message) return;
      const now = os.clock();
      // El regreso sigue disponible aunque falte el avatar durante los créditos.
      if (message.self.phase === 'done') {
        this.controls.update(message, Vector3.zero, now);
        this.audio.update('Hills', message.self, Vector3.zero, now, false);
        if (this.controls.covered()) this.scene.finish();
        return;
      }
      const root = player.Character?.FindFirstChild('HumanoidRootPart');
      if (!root?.IsA('BasePart')) return;
      // Compartir la muestra para que el primer cuadro visible sea el del golpe.
      const { phase, stopAt: start } = message.self;
      const crossing =
        phase === 'impact' && start !== undefined
          ? stopAt(stopFrame(start, Workspace.GetServerTimeNow()))
          : undefined;
      const stage = this.scene.update(message, root, now, crossing);
      this.controls.update(message, root.Position, now, crossing?.frame);
      this.audio.update(stage, message.self, root.Position, now, this.controls.eyesClosed(), crossing?.frame);
    });
    const gui = player.WaitForChild('PlayerGui');
    while (gui.FindFirstChild('Loading') || !Workspace.CurrentCamera) task.wait(0.1);
    while (!this.message) {
      Remotes.RoadIntent.fireServer('ready');
      task.wait(0.8);
    }
  }
}
export function startRoad() {
  new RoadClient().start();
}
