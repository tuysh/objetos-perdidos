import { Players, RunService, Workspace } from '@rbxts/services';
import { setStepPlayer } from 'common/client/animation/RigAnimation';
import * as Sfx from 'common/shared/Sfx';
import { Remotes } from 'game/shared/Remotes';
import { type Message } from 'game/shared/road/Journey';
import { stopAt, stopFrame } from 'game/shared/road/Stop';
import { playStep } from '../dream/Footsteps';
import { Audio } from './Audio';
import { Controls } from './Controls';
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
      if (previous) {
        for (const [id] of pairs(message.shared.restored)) {
          if (!previous.shared.restored[id]) {
            Sfx.play('item.pick', { volume: 0.23, speed: 0.65 });
            break;
          }
        }
      }
      if (message.effect) {
        this.controls.effect(message.effect);
        this.audio.effect(message.effect);
        this.scene.effect(message.effect);
      }
    });
    RunService.BindToRenderStep('Road', Enum.RenderPriority.Camera.Value + 1, () => {
      const root = player.Character?.FindFirstChild('HumanoidRootPart');
      const message = this.message;
      if (!message || !root?.IsA('BasePart')) return;
      const now = os.clock();
      // Compartir la muestra para que el primer cuadro visible sea el del golpe.
      const { phase, stopAt: start } = message.self;
      const crossing =
        phase === 'impact' && start !== undefined
          ? stopAt(stopFrame(start, Workspace.GetServerTimeNow()))
          : undefined;
      const stage = this.scene.update(message, root, now, crossing);
      this.audio.update(stage, message.self, root.Position, crossing?.frame);
      this.controls.update(message, root.Position, now, crossing?.frame);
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
